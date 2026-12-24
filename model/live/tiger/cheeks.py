"""Connect the orbital rim, muzzle, cheek and underside of the moving chin.

Build a new annulus between the retained portions of the three panels. The
outer boundary belongs to the face. The inner boundary follows the moving
upper lip and chin, with one shared sample at each corner of the mouth.
The VRM uses distinct materials but coincident geometry and shading at seams.
"""

from types import SimpleNamespace

import numpy as np
from head import EYE_R, EYE_X, H, aperture
from inset import COUNT as NOSE_RIM
from inset import topology_normals
from mesh import ease, xyz
from scipy.interpolate import RBFInterpolator
from scipy.spatial import Delaunay, cKDTree

AXIS_Y, AXIS_Z, R = H - 68, 42, 153.0


def chart(p):
    """Unwrap about a horizontal axis so the underside of the chin stays single-valued."""
    x, y, z = p.T
    return np.column_stack([x, R * np.arctan2(y - AXIS_Y, z - AXIS_Z)])


def radius(p):
    return np.hypot(p[:, 1] - AXIS_Y, p[:, 2] - AXIS_Z)


def world(q, r):
    x, t = q.T
    return xyz(x, AXIS_Y + r * np.sin(t / R), AXIS_Z + r * np.cos(t / R))


def directed(tri):
    return np.vstack([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])


def rim(tri):
    e = directed(tri)
    _, ij, count = np.unique(np.sort(e, axis=1), return_index=True, return_counts=True, axis=0)
    assert count.max() == 2
    return e[ij[count == 1]]


def chain(links):
    successor = dict(links)
    assert len(links) == len(successor), (len(links), len(successor))
    ids = [links[0, 0]]
    while len(successor) > 1:
        ids.append(successor.pop(ids[-1]))
    assert successor[ids[-1]] == ids[0]
    return np.asarray(ids)


def inside(q, hull):
    x, y = q.T
    flag = np.zeros(len(x), dtype=bool)
    for (x0, y0), (x1, y1) in zip(hull, np.roll(hull, -1, axis=0)):
        if abs(y0 - y1) > 1.0e-9:
            flag ^= ((y >= y0) != (y >= y1)) & (x < x0 + (x1 - x0) / (y1 - y0) * (y - y0))
    return flag


def trim(skull, pad, jaw):
    x, y, z = skull.p.T
    y = y - H
    a = abs(x)
    t = np.clip((a - EYE_X) / EYE_R, -1, 1)
    low = aperture(t, np.sqrt(1 - t**2))[0]
    top = 7 - 38 * ease(9, 47, a) - 22 * ease(43, 81, a)
    top = np.where(a > 43, np.minimum(top, low - 6.4), top)
    width = 107 - 11 * ease(-81, -54, y)
    q = chart(skull.p)
    bottom = -154 * np.sqrt(np.clip(1 - (x / 134) ** 2, 0, 1))
    remove = (y < top) & (a < width) & (q[:, 1] > bottom) & (z > 61)
    # Protect the original aperture and the immediate ring around it.
    openings = rim(skull.tri).ravel()
    remove[band(skull.tri, openings)] = False
    remove &= cKDTree(skull.p[openings]).query(skull.p)[0] > 3.8
    deleted = skull.tri[np.any(remove[skull.tri], axis=1)]
    border = chain(rim(deleted))
    assert not np.intersect1d(border, openings).size
    face = skull.tri[~np.any(remove[skull.tri], axis=1)]

    # The two lip contours coincide exactly from their outer corners on.
    outer = 29.0 / 88.0
    A = abs(pad.u - 0.5)
    top = 0.812 - 0.225 * ease(32, 58, abs(pad.p[:, 0]))
    pu = (A <= outer - 0.062 * ease(0.03, 0.64, pad.v) + 1e-8) & (pad.v < top)
    ju = (abs(jaw.u - 0.5) <= outer + 1.0e-8) & (jaw.v >= 16 / 42.0 - 1e-8)
    up = pad.tri[np.all(pu[pad.tri], axis=1)]
    down = jaw.tri[np.all(ju[jaw.tri], axis=1)]
    ur = rim(up)
    jr = rim(down)
    nose = np.all(ur >= len(pad.p) - NOSE_RIM, axis=1)
    assert nose.sum() == NOSE_RIM
    ur = ur[(~nose) & ~np.all(pad.v[ur] < 1.0e-8, axis=1)]
    jr = jr[~np.all(jaw.v[jr] > 1 - 1.0e-8, axis=1)]
    a, b = map(np.unique, (ur, jr))
    # Build one directed inner ring from the two open outlines.
    closeA = a[pad.v[a] < 1.0e-9]
    closeB = b[jaw.v[b] > 1 - 1.0e-9]
    assert len(closeA) == len(closeB) == 2
    assert np.allclose(pad.p[closeA], jaw.p[closeB])
    m = len(pad.p)
    e = np.vstack([ur, jr + m])
    for i, j in zip(closeA, closeB + m):
        e[e == j] = i
    inside = chain(e)
    return face, up, down, border, inside, closeA, closeB


def fit_mesh(outline, core, spacing=2.7):
    """Triangulate the transition with denser samples between the nose and eyes."""
    n, m = len(outline), len(core)
    contour = np.vstack([outline, core])
    X, Y = np.meshgrid(np.arange(-120, 121, spacing), np.arange(-174, 96, spacing * 0.866))
    X[1::2] += spacing * 0.5
    cells = np.column_stack([X.ravel(), Y.ravel()])
    field = cells[inside(cells, outline) & ~inside(cells, core)]
    ok = cKDTree(contour).query(field)[0] > spacing * 0.75
    extra = 0.62 * spacing
    X, Y = np.meshgrid(np.arange(-80, 80, extra), np.arange(-12, 105, extra * 0.866))
    X[1::2] += extra * 0.5

    def region(v):
        return np.hypot(v[:, 0] / 74, (v[:, 1] - 32) / 40) < 1

    finer = np.column_stack([X.ravel(), Y.ravel()])
    finer = finer[inside(finer, outline) & ~inside(finer, core) & region(finer)]
    field = field[ok & ~region(field)]
    finer = finer[
        (cKDTree(contour).query(finer)[0] > extra * 0.66)
        & (cKDTree(field).query(finer)[0] > extra * 0.84)
    ]
    field = np.r_[field, finer]
    ok = np.ones(len(field), bool)
    edges = np.vstack([np.column_stack([i, np.roll(i, -1)]) for i in [np.arange(n), n + np.arange(m)]])
    # Keep the diameter disk of each required boundary edge empty. Verify
    # the resulting triangulation has exactly the two requested loops.
    for i, j in edges:
        mid = (contour[i] + contour[j]) / 2
        r2 = np.sum((contour[i] - mid) ** 2)
        ok &= np.sum((field - mid) ** 2, axis=1) > r2 + 0.0001
    q = np.vstack([contour, field[ok]])
    tri = Delaunay(q).simplices.copy()
    constraints = {tuple(sorted(e)) for e in edges}
    centre = q[tri].mean(axis=1)
    tri = tri[inside(centre, outline) & ~inside(centre, core)]
    b = rim(tri)
    actual = {tuple(sorted(e)) for e in b}
    assert actual == constraints
    return q, tri


def make(skull, pad, jaw):
    face, up, down, border, inner, A, B = trim(skull, pad, jaw)
    p = np.vstack([pad.p, jaw.p])
    q, t = fit_mesh(chart(skull.p[border]), chart(p[inner]))
    return SimpleNamespace(q=q, tri=t, frame=border, inner=inner, face=face, up=up, down=down, A=A, B=B)


def band(tri, nodes):
    return np.unique(tri[np.any(np.isin(tri, nodes), axis=1)])


def join(skull, pad, jaw, pt, jt):
    g = make(skull, pad, jaw)
    out, inner = g.frame, g.inner
    n, m, k = len(out), len(inner), len(pad.p)
    ia = inner[inner < k]
    ib = np.r_[inner[inner >= k] - k, g.B]
    p = np.vstack([pad.p, jaw.p])
    around = band(g.face, out)
    base = np.r_[band(g.up, ia), band(g.down, ib) + k]
    # Compute the fairing in an angular chart, including the underside
    # of the chin (which overhangs when projected from the front).
    values = np.column_stack([np.vstack([pt[key], jt[key]]) for key in pt])
    height = radius(p)
    coords = np.r_[chart(skull.p[around]), chart(p[base])]
    sample = np.column_stack(
        [
            np.r_[radius(skull.p[around]), height[base]],
            np.r_[np.zeros((len(around), values.shape[1])), values[base]],
        ]
    )
    # When the two halves of the lip are pressed together, almost coincident
    # samples should not compete to define an edge tangent.
    keep = ~np.isin(base, k + g.B)
    keep &= ~(
        (np.abs(p[base, 0]) < 57.95)
        & (p[base, 1] < H - 94)
        & (p[base, 2] > 185)
        & (np.r_[pad.v, 1 - jaw.v][base] < 0.005)
    )
    use = np.r_[np.ones(len(around), bool), keep]
    interp = RBFInterpolator(coords[use], sample[use], kernel="thin_plate_spline", smoothing=0.15)
    smooth = interp(g.q)
    new = world(g.q, smooth[:, 0])
    new[:n] = skull.p[out]
    new[n : n + m] = p[inner]
    g.p = new
    smooth[:n, 1:] = 0
    smooth[n : n + m, 1:] = values[inner]
    g.targets = {key: delta for key, delta in zip(pt, np.split(smooth[:, 1:], len(pt), axis=1))}
    fair(skull, pad, jaw, g, outer=1.6, strength=0.006)
    return g


def stitch(skull, pad, jaw, g, pt, jt):
    # The yoke is a separate primitive for the shared undercoat atlas.
    # Weld the shading normals of moving contours in every morph target.
    n, m, k = len(g.frame), len(g.inner), len(pad.p)
    high, low = pad.normals_at, jaw.normals_at
    pad.tri = g.up
    jaw.tri = g.down
    index = np.arange(len(g.p)) + k + len(jaw.p)
    index[n : n + m] = g.inner
    wall = g.down + k
    for i, j in zip(g.A, g.B + k):
        wall[wall == j] = i
    triangles = np.vstack([g.up, wall, index[g.tri]])
    ia = g.inner[g.inner < k]
    ib = np.r_[g.inner[g.inner >= k] - k, g.B]

    def shade(a, b, c):
        full = topology_normals(np.vstack([a, b, c]), triangles)
        full[k + g.B] = full[g.A]
        top, base, new = high(a), low(b), full[index]
        top[ia] = full[ia]
        base[ib] = full[ib + k]
        new[:n] = skull.n[g.frame]
        return top, base, new

    grids = (pad, jaw, g)
    for mesh, base in zip(grids, shade(pad.p, jaw.p, g.p)):
        mesh.n = base
        mesh.fitted = {}
    for key, d in g.targets.items():
        at_pose = shade(pad.p + pt[key], jaw.p + jt[key], g.p + d)
        for mesh, normals in zip(grids, at_pose):
            mesh.fitted[key] = normals - mesh.n


def dye(coat, skull, g):
    from coat import WHITE
    from mesh import mix, srgb
    from scipy.interpolate import LinearNDInterpolator

    # Reuse the uncut head's UV chart and atlas on the new face. The two
    # materials thus agree at the outer loop down to individual texels.
    n = len(g.frame)
    lost = np.setdiff1d(np.unique(skull.tri), np.unique(g.face))
    ids = np.r_[g.frame, lost]
    project = LinearNDInterpolator(chart(skull.p[ids]), skull.uv[ids])
    g.uv = project(g.q)
    g.uv[:n] = skull.uv[g.frame]
    assert np.isfinite(g.uv).all()
    g.u, g.v = g.uv.T
    skull.tri = g.face
    pixels = coat.patches[0][3]
    h, w = pixels.shape[:2]
    lo = np.floor(g.uv.min(axis=0) * [w - 1, h - 1]).astype(int).clip(min=0)
    hi = np.ceil(g.uv.max(axis=0) * [w - 1, h - 1]).astype(int)
    u, v = np.meshgrid(np.arange(lo[0], hi[0] + 1) / (w - 1), np.arange(lo[1], hi[1] + 1) / (h - 1))
    surface = skull.surface(u.ravel(), v.ravel())
    q = chart(surface)
    outer = cKDTree(g.q[:n])
    inner = cKDTree(g.q[n : n + len(g.inner)])

    def factor(chart_points):
        a = outer.query(chart_points)[0]
        b = inner.query(chart_points)[0]
        return ease(1.0, 6.0, a) * ease(23, 3, b)

    region = pixels[lo[1] : hi[1] + 1, lo[0] : hi[0] + 1]
    weight = factor(q) * inside(q, g.q[:n])
    flat = region.reshape(-1, 3)
    # Keep the sweep of the black cheek marks. Only blend the white fabric
    # as it crosses from atlas grain to the velvet on the moving pads.
    weight *= ease(82, 167, flat[:, 0].astype(float))
    lit = srgb(WHITE * (0.914 - 0.024 * ease(-98, -146, surface[:, 1] - H))[:, None])
    region[:] = np.rint(mix(flat.astype(float), lit.astype(float), weight)).reshape(region.shape)
    skull.collar = g
    return factor


def comb_cheek(p):
    """Sweep a single comb from the bridge to the white fan below each eye."""
    x, y, _ = p.T
    a = abs(x)
    y = y - H
    # Keep the centre nap short and vertical. Tips turn outwards below
    # the two eyes, and arc down along the chin before meeting the ruff.
    crest = ease(-90, -53, y)
    side = ease(30, 95, a)
    under = ease(-122, -71, y)
    flow = np.maximum(crest * ease(29, 79, a), side * (0.80 + 0.20 * under))
    ripple = 0.072 * np.sin(0.16 * x + 0.13 * y) + 0.06 * np.cos(0.087 * y - 0.17 * a)
    theta = -1.35 + flow * (1.02 + 0.55 * crest + ripple)
    lower = ease(-108, -127, y) * (1 - side)
    theta += 0.28 * lower
    return xyz(np.tanh(x / 15) * np.cos(theta), np.sin(theta), -0.21 - 0.53 * side + 0.085 * lower)


def groom(model, coat, skull, g, factor):
    from coat import WHITE
    from head import head_paint
    from mesh import mix

    # Remove only the old tufts anchored inside the cut. Leave every
    # unrelated lock, stripe, brow and tuft on its original random stream.
    group = model.groups.get(("Crown fringe", coat.fibers), [])
    for part_index, part in enumerate(group):
        coords = part[0].reshape(-1, 4, 3)
        root = coords[:, :2].mean(1)
        sel = (root[:, 2] > 58) & (abs(root[:, 0]) < 119) & (root[:, 1] < H + 14)
        if not sel.any():
            continue
        sel[sel] = inside(chart(root[sel]), g.q[: len(g.frame)])
        if not np.any(sel):
            continue
        remain = (~sel).repeat(4)
        tri = 4 * np.arange(np.count_nonzero(~sel))[:, None] + [0, 1, 2, 1, 3, 2]
        group[part_index] = tuple(a[remain] for a in part[:6]) + (tri.reshape(-1, 3), *part[7:])

    def colour(p, u, v):
        anchor = skull.surface(u, v)
        c = head_paint(anchor, u, v)
        w = factor(chart(p)) * ease(0.08, 0.58, c[:, 0])
        return mix(c, WHITE, w)

    def flow(p, u, v):
        x, y, z = p.T
        a = abs(x)
        y = y - H
        reach = ease(45, 98, a) * ease(-43, -72, y)
        eye = ease(25, 82, a) * ease(-82, -55, y) * ease(-34, -52, y)
        length = (7.1 + 8.3 * reach + 3.1 * eye + 3.2 * ease(-98, -137, y)) * (
            0.98 + 0.05 * np.sin(0.17 * x - 0.12 * y)
        )
        length *= ease(-28, -54, y) + 0.46 * ease(-54, -28, y)
        length *= ease(75, 124, z)
        return comb_cheek(p), length, 0.54, 5.7 + 3 * reach + 1.4 * eye

    old = coat.rng
    coat.rng = np.random.default_rng(42115)
    coat.grow(g, model.weights("head", len(g.p)), colour, flow, 14.3, "Whisker", g.targets, plush=True)
    coat.rng = old


def sew(model, coat, pad, jaw, pt, jt):
    """Build the shared cheek, morph normals, undercoat and attached fur."""
    skull = coat.patches[0][1]
    g = join(skull, pad, jaw, pt, jt)
    stitch(skull, pad, jaw, g, pt, jt)
    weight = dye(coat, skull, g)
    groom(model, coat, skull, g, weight)


def fair(skull, pad, jaw, g, outer, strength):
    # Minimise jumps in the slope of the radial profile across neighbouring
    # faces. All three sewn loops and the original eye apertures stay fixed.
    from scipy.sparse import coo_matrix, eye
    from scipy.sparse.linalg import splu

    n, m, k = len(g.frame), len(g.inner), len(pad.p)
    locked = n + m
    block = np.vstack([g.p, skull.p, pad.p, jaw.p])
    off = len(g.q)
    ids = np.arange(len(skull.p)) + off
    ids[g.frame] = np.arange(n)
    old = g.face[np.any(np.isin(g.face, g.frame), axis=1)]
    other = np.arange(len(pad.p) + len(jaw.p)) + off + len(skull.p)
    other[g.inner] = n + np.arange(m)
    other[g.B + k] = other[g.A]
    both = np.vstack([g.up, g.down + k])
    prior = both[np.any(np.isin(both, np.r_[g.inner, g.B + k]), axis=1)]
    tri = np.vstack([g.tri, ids[old], other[prior]])
    pairs = directed(tri)
    tags = np.sort(pairs, axis=1)
    order = np.lexsort((tags[:, 0], tags[:, 1]))
    twins = np.flatnonzero(np.all(np.diff(tags[order], axis=0) == 0, axis=1))
    adjacent = order[twins[:, None] + [0, 1]] % len(tri)
    adjacent = adjacent[np.min(adjacent, axis=1) < len(g.tri)]
    i, j = adjacent.T
    cells = np.hstack([tri[i], tri[j]])
    a, b, c = chart(block)[tri].swapaxes(0, 1)
    A = b - a
    B = c - a
    det = A[:, 0] * B[:, 1] - B[:, 0] * A[:, 1]
    uv = np.stack([b - c, c - a, a - b], axis=1) / np.maximum(det[:, None, None], 1e-6)
    w = np.where(np.maximum(i, j) >= len(g.tri), outer, 1.0)
    slope = np.concatenate([uv[i], -uv[j]], axis=1) * w[:, None, None]
    r = np.broadcast_to(np.arange(len(i) * 2).reshape(-1, 1, 2), slope.shape)
    indices = np.broadcast_to(cells[:, :, None], slope.shape)
    D = coo_matrix(
        (slope.ravel(), (r.ravel(), indices.ravel())), shape=(len(i) * 2, len(block))
    ).tocsr()
    A = D[:, locked:off]
    smooth = splu((A.T @ A + strength * eye(A.shape[1])).tocsc())
    distances = radius(block)
    offsets = smooth.solve(-A.T @ (D @ distances))
    corrected = distances[locked:off] + offsets
    g.p[locked:] = world(g.q[locked:], corrected)
