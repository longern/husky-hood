"""Groom a short undercoat and combed, alpha-tested guard hairs from the same field.

The guide field is in bind-space millimetres. Each root inherits barycentric
skin weights, so the fur moves without rebuilding geometry during a live take.
"""
from types import SimpleNamespace
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree

from mesh import unit, ease, srgb, colors

WHITE, INK, GOLD = map(colors, ("fff9ee", "16151c", "ffab07"))


def four_weights(binding):
    indices = np.argpartition(-binding, 3, axis=1)[:, :4]
    weights = np.take_along_axis(binding, indices, axis=1)
    return indices, weights/weights.sum(axis=1, keepdims=True)


def follow_surface(grid, skin, binding, footprint, normal, guard):
    """Let low pile follow the cloth across a crease. Longer tips slide more."""
    distance, near = cKDTree(grid.p).query(footprint, k=4)
    align = np.maximum(0., (normal[:, None]*grid.n[near]).sum(axis=-1))
    kernel = align**4/(4+distance**2)
    influence = kernel/np.maximum(1e-8, kernel.sum(axis=1, keepdims=True))
    # Rigid patches move as one. At the exact centre of a hinge the
    # blended rotation already shortens the lock, so let its tip slide.
    dominant = binding.max(axis=1, keepdims=True)
    overlap = (1-dominant)*np.maximum(0., dominant-.5)
    influence *= overlap*(2.2-.75*guard)
    tips = binding*(1-influence.sum(axis=1, keepdims=True))
    indices, weights = skin
    np.add.at(tips, (np.arange(len(tips))[:, None, None], indices[near]),
              weights[near]*influence[..., None])
    return four_weights(tips)


def fiber_atlas():
    """Neutral white fibres. Store only coverage in the atlas, pigment in COLOR_0."""
    state = 14123

    def rand(a, b):
        nonlocal state
        state = (1664525*state+1013904223) % 2**32
        return a+(b-a)*(state/2**32)

    def jitter():
        return sum(rand(-.5, .5) for _ in range(4))*1.732

    atlas = np.full((1024, 576, 4), 255, dtype="u1")
    bounds = []
    y = (np.arange(256)-3.5)/247
    x = np.arange(3, 141)[None, :]+.5
    for tile in range(16):
        face = tile >= 8
        groups = 6 if face else 4
        alpha = np.zeros((256, 144))
        wind = (-1 if tile % 2 == 0 else 1)*rand(.052, .122)
        wavelength, angle, centre = rand(4.6, 6.3), rand(-.75, .75), .5+rand(-.022, .022)
        drag = np.sin(np.pi*y)
        arc = wind*(np.sin(wavelength*y+angle)*.81+drag*.5)
        for group in range(groups):
            s = (group+.5)/groups-.5
            start, end = rand(-.025, .025)+s*.77, s*.48+rand(-.05, .05)
            height = rand(.82, .997)-abs(s)*.11
            kink, phase, chord = rand(-.037, .037), rand(0, 6.28), rand(-.012, .012)
            curl = rand(-1, 1)
            if not face:
                # Loose guide tufts in the outer coat. Stagger their tips
                # instead of ending four similar locks at the same height.
                end = .84*end+.036*curl
                height -= max(0, .11*curl)
            for i in range(8 if face else 10):
                loose = i == 0
                length = np.clip(height+jitter()*.072-(0 if loose else .025), .5, 1)
                root = start+jitter()*.037*(1.6 if loose else 1)
                tip = end+jitter()*(.052 if loose else .021)
                thickness = rand(.70, 1.89)*(.65 if loose else 1)
                fuzz, bend = rand(0, 6.28), rand(-.026, .026)
                fan, lift = rand(-1, 1), jitter()
                if not face:
                    flyaway = i%5 == 0
                    length = np.clip(length+.050*lift+(.094 if flyaway else 0), .42, 1)
                    tip += fan*(.077 if flyaway else .022)
                    bend += lift*.024
                    thickness *= .77 if flyaway else 1.06
                t = y/length
                offset = arc+kink*np.sin(8*y+phase)+chord*np.cos(15*y+phase)+bend*np.sin(np.pi*t)
                pos = centre+root*(1-t)+tip*t+offset*drag+(.011 if face else .006)*np.sin(13*y+fuzz)
                if not face:
                    pos += (.023*np.sin(5*t+phase)+.007*np.sin(10*t+fuzz))*t
                width = thickness*np.maximum(.01, .93-.78*t*t)
                a = np.exp(-((x-144*pos[:, None])/width[:, None])**2)
                a *= (.86*np.clip(y/.18, 0, 1)*np.clip((length-y)/.19, 0, 1))[:, None]
                a[a < .004] = 0
                alpha[:, 3:141] += a*(1-alpha[:, 3:141])
        row, col = tile//4*256, tile%4*144
        atlas[row:row+256, col:col+144, 3] = np.rint(255*alpha)
        # Narrow the geometry and its UVs to the occupied trapezoid. Two
        # spare texels keep filtering intact when the camera pulls back.
        yy, xx = np.nonzero(alpha > .011)
        slopes = np.arange(-55, 55.5, .5)
        def edge(sign):
            coord = sign*(xx+(sign > 0))
            outside = np.full(256, -np.inf)
            np.maximum.at(outside, yy, coord)
            base = (outside[:, None]-np.arange(256)[:, None]*slopes/256).max(0)
            best = np.argmin(base+.5*slopes)
            ends = (base[best]+np.array([0, slopes[best]])+2)*sign/144
            return np.clip(ends, .006, .994)
        bounds.append(np.column_stack((edge(-1), edge(1))).ravel())
    return atlas, np.array(bounds)


def pile_grain(rng, p, flow, length):
    """Convert pile lengths in millimetres to UV footprints via the surface metric."""
    dv, du = np.gradient(p, axis=(0, 1))
    def dot(a, b):
        return (a*b).sum(-1)
    a, b, c = dot(du, du), dot(du, dv), dot(dv, dv)
    det = np.maximum(a*c-b*b, .0001)
    pu, pv = dot(du, flow), dot(dv, flow)
    sx, sy = (c*pu-b*pv)/det, (a*pv-b*pu)/det
    window = (length*.52+2).clip(2.5, 19)/np.maximum(1, np.hypot(sx, sy))
    gain = np.sqrt((length/16).clip(.02, 1))*np.minimum(np.maximum(.0001, a*c)**(-.125), 1)
    h, w = length.shape
    y, x = np.mgrid[:h, :w]
    grain = 0
    for scale, fraction, weight in ((.36, .36, .048), (.78, .72, .030), (1.85, 1, .020)):
        noise = gaussian_filter(rng.standard_normal((h, w)), scale)
        q = sum(map_coordinates(noise, [y+t*window*sy, x+t*window*sx], order=1, mode="reflect")
                for t in np.linspace(-fraction/2, fraction/2, 11))
        grain += weight*(q-q.mean())/max(q.std(), .0001)
    return grain*gain


def grain_field(rng, h, w, du, dv):
    """Line integral convolution of fine and broad noise along the comb."""
    y, x = np.mgrid[0:h, 0:w]
    out = 0
    for scale, length, power in ((.36, 7, .057), (1.25, 14, .049), (3., 25, .034)):
        noise = gaussian_filter(rng.standard_normal((h, w)), scale)
        q = sum(map_coordinates(noise, [y+t*dv, x+t*du], order=1, mode="reflect")
                for t in np.linspace(-length/2, length/2, 9))
        out += power * q / max(.0001, q.std())
    return out


class Coat:
    def __init__(self, model, scale=1.):
        self.model, self.scale = model, scale
        self.rng = np.random.default_rng(891)
        self.patches = []
        atlas, model.fiber_bounds = fiber_atlas()
        self.fibers = model.material("Tiger • Guard hair", image=atlas, cutout=True)
        self.count = 0

    def patch(self, grid, bone, paint, groom, size, density, group="Pelt", *, plush=False, padding=None):
        """Size in texels. Density is clusters per square centimetre."""
        rng = self.rng
        w, h = size
        # Project the comb into texture space to keep the undercoat grain,
        # markings and protruding hairs aligned, including around the ears.
        u, v = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h))
        p = grid.surface(u.ravel(), v.ravel()).reshape(h, w, 3)
        direction, length, *_ = groom(p.reshape(-1, 3), u.ravel(), v.ravel())
        direction = np.broadcast_to(direction, (w*h, 3))
        grain = pile_grain(rng, p, unit(direction).reshape(h, w, 3),
                           np.broadcast_to(length, (w*h,)).reshape(h, w))
        if plush:
            # Short nap on the rounded mitts. Avoid streaks where the
            # UVs converge behind a bent fingertip.
            grain *= .33+.51*ease(.05, .53, v)
        elif group == "Pelt":
            grain *= 1+.46*ease(17, 45, np.broadcast_to(length, (w*h,)).reshape(h, w))
        jitter = np.minimum(np.asarray(length).reshape(-1, 1)*.48, 18)
        points = p.reshape(-1, 3)-unit(direction)*jitter*np.clip(.45-2*grain.reshape(-1, 1), -.25, 1.25)
        c = paint(points, u.ravel(), v.ravel())
        rgb = np.broadcast_to(c, p.reshape(-1, 3).shape).reshape(h, w, 3)
        image = srgb(rgb*(.91+grain[..., None]))
        skin = self.model.weights(bone, len(grid.p))
        self.patches.append((group, grid, skin, image))
        if self.scale > 0:
            if padding:
                assert grid.wrap and group == "Pelt"
                pile, travel, bottom, top = padding
                # A closed cap can omit vertices at its first pole. Only
                # bind complete cross sections, leaving the seam pinned.
                count, grid.skip = divmod(len(grid.p), grid.cols+1)
                assert np.allclose(grid.u[grid.skip:].reshape(count, -1), np.linspace(0, 1, grid.cols+1))
                # Keep axial resolution at bending joints, with fewer
                # masses around narrow panels and along short mitts.
                sections = grid.p[grid.skip:].reshape(count, grid.cols+1, 3)
                circumference = np.linalg.norm(np.diff(sections, axis=1), axis=2).sum(1).max()
                length = np.linalg.norm(np.diff(sections, axis=0), axis=2).sum(0).mean()
                samples = [min(16, max(8, 4*round(circumference/225))),
                           min(18, max(8, int(np.ceil(length/42))))]
                grid.panel = dict(cols=grid.cols, rows=count-1, samples=samples, pile=pile,
                                  travel=travel, margins=[bottom, top])
                self.model.panels.append(grid.panel)
                grid.slot = len(self.model.panels)
                grid.pile = panel_coords(grid, grid.u, grid.v)
            self.grow(grid, skin, paint, groom, density, group, plush=plush)

    def grow(self, grid, skin, paint, groom, density, group, targets=None, guide=None, *, plush=False):
        rng = self.rng
        # Scatter in the original surface area, then attach the same barycentric
        # samples to the sculpted surface. This leaves the ears and crown alone
        # when the fullness between the eyes is adjusted.
        rest = getattr(grid, "groom_rest", grid.p)
        a, b, c = rest[grid.tri].swapaxes(0, 1)
        area = .5*np.linalg.norm(np.cross(b-a, c-a), axis=1)
        count = round(area.sum()*.01*density*self.scale)
        if count <= 0:
            return
        face = grid.tri[rng.choice(len(area), count, p=area/area.sum())]
        t = rng.random((count, 2))
        t[t.sum(-1) > 1] = 1-t[t.sum(-1) > 1]
        blend = np.column_stack((t, 1-t.sum(-1)))
        def interp(array):
            return np.einsum("ij,ijk->ik", blend, array[face])
        # Keep guide coordinates independent of the packed texture layout.
        # In particular the brush must stop at the moving lower lip.
        p, normal = interp(grid.p), unit(interp(grid.n))
        uv = interp(np.column_stack((grid.u, grid.v)))
        flow, length, loft, width = groom(p, *uv.T)
        length, loft, width = (np.broadcast_to(a, count) for a in [length, loft, width])
        flow = np.broadcast_to(flow, p.shape)
        keep = (length > 1) & (width > 1)
        if not keep.any():
            return
        joints, weights = skin
        # Fold duplicate joint influences before keeping the strongest four.
        binding = np.zeros((count, len(self.model.origin)))
        np.add.at(binding, (np.arange(count)[:, None, None], joints[face]),
                  weights[face]*blend[..., None])
        binding = binding[keep]
        roots = four_weights(binding)
        p, normal, uv, flow, length, loft, width = (
            item[keep] for item in (p, normal, uv, flow, length, loft, width))
        count = len(p)
        self.count += count
        flow = unit(flow + rng.normal(0, .055, p.shape))
        across = unit(np.cross(flow, normal))
        tangent = np.cross(normal, across)
        # A little lateral variation breaks up the outline. Avoid downward
        # facing planes at the roots by anchoring just below the base coat.
        drift = rng.normal(0, .15, (count, 1))
        lean = rng.normal(0, .13, (count, 1))
        layered = group == "Pelt" and not plush
        if layered:
            # Short bottom fibres lie together, long guard hairs emerge
            # at a steeper angle and occupy narrower ribbons. Stratify the
            # existing samples so both layers survive the mobile draw range.
            pile = ease(18, 38, length)[:, None]
            guard = ease(.01, .125, lean)
            drift *= 1-pile*(.43-.24*guard)
            lean = lean*(1-.55*pile)+pile*(.21*guard-.084)
            width = width*(1+pile[:, 0]*(.09-.29*guard[:, 0]))
            length = length*(1+pile[:, 0]*(.29*guard[:, 0]-.065))
        tangent = unit(tangent + drift*across)
        radial = np.maximum(.16, loft[:, None]+lean)
        direction = unit(tangent+normal*radial)
        across = unit(np.cross(direction, normal)+normal*rng.normal(0, .18, (count, 1)))
        half = .5*width[:, None]*rng.uniform(.71, 1.14, (count, 1))
        root = p-normal*np.minimum(1.7, .15*length[:, None])
        reach = length[:, None]*np.clip(rng.normal(1, .17, (count, 1)), .57, 1.4)
        tip = root+direction*reach
        end = half*across
        if guide is not None:
            # Long tufts share a curved parting. Follow the next section
            # of the guide and gather the fibres as the section narrows.
            # The occasional loose hair softens the outline. Retain four
            # vertices so the same skinning and density ranges still work.
            v = uv[:, 1]
            speed = np.linalg.norm(guide(v, 1), axis=1).clip(min=1)
            next_v = v+reach[:, 0]/speed
            centre = guide(np.minimum(next_v, 1))
            centre += np.maximum(next_v-1, 0)[:, None]*guide(1, 1)
            gather = (.22+.54*ease(.28, 1.25, next_v))[:, None]
            lock = centre+(p-guide(v))*(1-gather)
            # Neighbouring fibres form smaller locks with loose hairs
            # between them. Avoid pulling every tip into a single point.
            curl = np.cos(10*np.pi*uv[:, 0]+1.3*v)[:, None]
            weight = .22+.29*ease(-.15,.11,lean)+.13*curl
            tip = tip*(1-weight)+lock*weight
            end = end*(1-.39*gather)
        pos = np.stack([root-half*across, root+half*across, tip-end, tip+end], axis=1)
        # Use comb normals, not the normals of individual card triangles.
        if hasattr(grid, "pile_normal"):
            normal = unit(.34*normal+.66*interp(grid.pile_normal)[keep])
        n = unit(normal+.05*tangent+.048*rng.normal(size=normal.shape))
        norm = unit(n[:, None]+across[:, None]*np.array([-.13, .13, -.09, .09])[None, :, None])
        dye = interp(rest)[keep] if group == "Pelt" and rest is not grid.p else p
        tint = paint(dye, *uv.T)
        tint = np.broadcast_to(tint, p.shape) * rng.uniform(.92, 1.05, (count, 1))
        root_tone = .88 if group in ("Crown", "Chin", "Whisker") else .76
        if plush:
            root_tone = .96
        tint = tint[:, None]*np.array([root_tone, root_tone, 1.09, 1.09])[None, :, None]
        tex = np.array([[.006, .004], [.994, .004], [.006, .996], [.994, .996]])
        tile = rng.integers([0, 0], [4, 2], (count, 1, 2))
        if plush or group != "Pelt":
            tile[..., 1] += 2
        tex = (tile+tex)/4
        tri = 4*np.arange(count)[:, None]+[0, 1, 2, 1, 3, 2]
        strand = SimpleNamespace(p=pos.reshape(-1, 3), n=norm.reshape(-1, 3),
                                 uv=tex.reshape(-1, 2), tri=tri.reshape(-1, 3))
        if hasattr(grid, "slot"):
            # Material coordinates are independent of the fibre texture atlas.
            # The root and tip stay attached to the same patch of backing.
            strand.pile = panel_coords(grid, *uv.T).repeat(4, axis=0)
        # The short nap on the brows and muzzle follows its moving base,
        # including when the mouth and smile shapes overlap.
        offsets = {key: interp(delta)[keep].repeat(4, axis=0)
                   for key, delta in (targets or {}).items()}
        ribbon = tuple(a.repeat(4, axis=0) for a in roots)
        if layered:
            footprint = p+tangent*np.minimum(reach*.82, 36)
            ends = follow_surface(grid, skin, binding, footprint, normal, guard)
            for data, tail in zip(ribbon, ends):
                data.reshape(-1, 4, 4)[:, 2:] = tail[:, None]
        self.model.add(group+" fringe", self.fibers, strand, ribbon, tint.reshape(-1, 3), offsets)

    def finish(self):
        # Pack patches by shelf. Four-texel gutters protect the first mips.
        width = 2048
        shelves, entries = [], []
        height = 0
        for group, grid, skin, image in sorted(self.patches, key=lambda p: -p[3].shape[0]):
            h, w = image.shape[:2]
            shelf = next((s for s in shelves if s[0]+w+8 <= width and h+8 <= s[2]), None)
            if shelf is None:
                shelf = [0, height, h+8]
                height += h+8
                shelves.append(shelf)
            x, y = shelf[:2]
            shelf[0] += w+8
            grid.uv = (grid.uv*[w-1, h-1]+[x+4.5, y+4.5])
            entries.append((group, grid, skin, image, x, y))
            if hasattr(grid,"collar"):
                collar=grid.collar
                collar.uv=collar.uv*[w-1,h-1]+[x+4.5,y+4.5]
        atlas = np.zeros((height, width, 3), dtype="u1")
        start = 0
        for _, grid, _, image, x, y in entries:
            h, w = image.shape[:2]
            atlas[y:y+h+8, x:x+w+8] = np.pad(image, ((4,4),(4,4),(0,0)), mode="edge")
            grid.uv /= [width, height]
        mat = self.model.material("Tiger • Undercoat", image=atlas)
        for group, grid, skin, *_ in entries:
            if group == "Pelt":
                if hasattr(grid, "panel"):
                    grid.panel["start"] = start+grid.skip
                start += len(grid.p)
            self.model.add(group, mat, grid, skin)
            if hasattr(grid,"collar"):
                collar=grid.collar
                collar.uv/=[width,height]
                self.model.add("Cheeks",mat,collar,targets=collar.targets)
        print(f"Groom · {self.count:,} clusters · {width} × {height} undercoat")


def panel_coords(grid, u, v):
    """Panel UV and one-based slot. Slide and lift are added after grooming."""
    first = grid.v[grid.skip]
    t = np.clip((v-first)/(1-first), 0, 1)
    return np.stack(np.broadcast_arrays(u*255, t*255, grid.slot, 0), axis=1).round().astype("u1")


def velvet_map():
    """Short, brushed nap for mobile surfaces such as the lids and chin."""
    h, w = 256, 512
    rng = np.random.default_rng(92762)
    y, x = np.mgrid[0:h, 0:w]
    angle = .4*np.sin(y*.032)+.15*np.cos(x*.08)
    val = grain_field(rng, h, w, np.cos(angle), np.sin(angle))
    speckle = gaussian_filter(rng.standard_normal((h,w)), .27)
    field = np.clip(.93+.8*val+.012*speckle, .54, 1)
    return srgb(np.repeat(field[:, :, None], 3, axis=-1))


def velvet_uv(grid, surface=None):
    x, y, z = (grid.p if surface is None else surface).T
    grid.uv = np.stack([np.clip(.5+x/372, .01, .99),
                        np.clip((y-1420)/328, .01, .99)], axis=-1)
    return grid
