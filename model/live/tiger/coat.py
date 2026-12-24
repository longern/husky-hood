"""Groom a short undercoat and combed, alpha-tested guard hairs from the same field.

The guide field is in bind-space millimetres. Each root inherits barycentric
skin weights, so the fur moves without rebuilding geometry during a live take.
"""
from types import SimpleNamespace
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter

from mesh import unit, xyz, ease, mix, srgb, colors

WHITE, INK, GOLD = map(colors, ("fff9ee", "16151c", "ffab07"))


def plush_tile(rng, tile):
    """Crimped guard hairs gathered into small, overlapping locks."""
    y, x = np.mgrid[:256, :144]
    y = (y-5)/246
    cover = np.zeros_like(y)
    value = np.ones_like(y)
    sweep = rng.uniform(-12, 12)
    # Each lock has a common bend but loose filaments of different
    # lengths and colour. Split ends soften the alpha-tested VRM too.
    for centre in np.linspace(-42, 42, 5):
        end = .61*centre+rng.uniform(-12, 12)
        peak = rng.uniform(.74, 1.04)
        kink, phase = rng.uniform(2, 6), rng.uniform(0, 2*np.pi)
        for i in range(5):
            height = min(.993, peak*rng.uniform(.78, 1.08))
            t = np.clip(y/height, 0, 1)
            root, tip = centre+rng.uniform(-9, 9), end+rng.normal(0, 6)
            line = 72+root*(1-t)+tip*t+sweep*np.sin(4*y)
            line += kink*np.sin(8*y+phase)+1.4*np.sin(14*y+rng.uniform(0,6))
            width = rng.uniform(1.04, 2.21)*(1-.81*t**1.54)
            alpha = np.exp(-((line-x)/width)**2)*ease(height, height-.18, y)
            value = np.where(alpha > cover, rng.uniform(.83, 1.), value)
            cover += (1-cover)*alpha
    tile[:, :, :3] = np.rint(255*value[:, :, None])
    tile[:, :, 3] = np.rint(255*cover*ease(-.01, .13, y))


def fiber_atlas():
    """Body and face share a single sampler, each using two rows."""
    rng = np.random.default_rng(538)
    atlas = np.zeros((4*256, 4*144, 4), dtype='u1')
    for i in range(16):
        tile = atlas[i//4*256:i//4*256+256, i%4*144:i%4*144+144]
        if i >= 8:
            plush_tile(rng, tile)
            continue
        y, x = np.mgrid[0:256, 0:144]
        y = (y-5)/246
        alpha = np.zeros_like(y)
        value = np.ones_like(y)*.97
        curl = rng.uniform(-1, 1)*12
        for _ in range(19):
            anchor = rng.uniform(-50, 50)
            height = min(.995, rng.uniform(.60, 1.05)-.07*abs(anchor)/55)
            t = np.clip(y/height, 0, 1)
            tip = .64*anchor+rng.normal(0, 11)
            phase = rng.uniform(0, 6)
            line = 72+anchor*(1-t)+tip*t+curl*np.sin(4*y)+3*np.sin(6*t+phase)
            width = rng.uniform(1.22, 2.47)*(1-.83*t**1.73)
            cover = np.exp(-((line-x)/width)**2)*ease(height, height-.21, y)
            value = np.where(cover > alpha, rng.uniform(.93, 1), value)
            alpha = 1-(1-alpha)*(1-cover)
        tile[:, :, :3] = (255*value[:, :, None]).astype('u1')
        tile[:, :, 3] = np.rint(255*alpha*ease(-.01, .16, y)).astype('u1')
    return atlas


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
        self.fibers = model.material("Tiger • Guard hair", image=fiber_atlas(), cutout=True)
        self.count = 0

    def patch(self, grid, bone, paint, groom, size, density, group="Pelt", *, plush=False):
        """Size in texels. Density is clusters per square centimetre."""
        rng = self.rng
        w, h = size
        # Project the comb into texture space to keep the undercoat grain,
        # markings and protruding hairs aligned, including around the ears.
        u, v = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h))
        p = grid.surface(u.ravel(), v.ravel()).reshape(h, w, 3)
        dv, du = np.gradient(p, axis=(0, 1))
        direction, length, *_ = groom(p.reshape(-1, 3), u.ravel(), v.ravel())
        direction = np.broadcast_to(direction, (w*h, 3))
        d = direction.reshape(h, w, 3)
        axis = unit(xyz((unit(du)*d).sum(-1), (unit(dv)*d).sum(-1), 0))
        grain = grain_field(rng, h, w, axis[..., 0], axis[..., 1])
        if plush:
            # Short nap on the rounded mitts. Avoid streaks where the
            # UVs converge behind a bent fingertip.
            grain *= .33+.51*ease(.05, .53, v)
        jitter = np.minimum(np.asarray(length).reshape(-1, 1)*.48, 18)
        points = p.reshape(-1, 3)-unit(direction)*jitter*np.clip(.45-2*grain.reshape(-1, 1), -.25, 1.25)
        c = paint(points, u.ravel(), v.ravel())
        rgb = np.broadcast_to(c, p.reshape(-1, 3).shape).reshape(h, w, 3)
        image = srgb(rgb*(.91+grain[..., None]))
        skin = self.model.weights(bone, len(grid.p))
        self.patches.append((group, grid, skin, image))
        if self.scale > 0:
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
        indices = np.argpartition(-binding, 3, axis=1)[:, :4][keep]
        weights = np.take_along_axis(binding[keep], indices, axis=1)
        weights /= weights.sum(axis=1, keepdims=True)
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
        n = unit(normal+.05*tangent+.048*rng.normal(size=normal.shape))
        norm = unit(n[:, None]+across[:, None]*np.array([-.13, .13, -.09, .09])[None, :, None])
        tint = paint(p, *uv.T)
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
        # The short nap on the brows and muzzle follows its moving base,
        # including when the mouth and smile shapes overlap.
        offsets = {key: interp(delta)[keep].repeat(4, axis=0)
                   for key, delta in (targets or {}).items()}
        self.model.add(group+" fringe", self.fibers, strand,
                       (indices.repeat(4, axis=0), weights.repeat(4, axis=0)), tint.reshape(-1, 3), offsets)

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
        for _, grid, _, image, x, y in entries:
            h, w = image.shape[:2]
            atlas[y:y+h+8, x:x+w+8] = np.pad(image, ((4,4),(4,4),(0,0)), mode="edge")
            grid.uv /= [width, height]
        mat = self.model.material("Tiger • Undercoat", image=atlas)
        for group, grid, skin, *_ in entries:
            self.model.add(group, mat, grid, skin)
            if hasattr(grid,"collar"):
                collar=grid.collar
                collar.uv/=[width,height]
                self.model.add("Cheeks",mat,collar,targets=collar.targets)
        print(f"Groom · {self.count:,} clusters · {width} × {height} undercoat")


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
