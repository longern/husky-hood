"""Build the removable rear closure preview from the S18 shell. Units are mm."""
import hashlib
import json
from pathlib import Path
import struct

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import CubicSpline, RBFInterpolator
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import Delaunay, cKDTree

DOCS = Path(__file__).resolve().parents[1] / "docs"
SHELL_WITHOUT_PAINT = "08067b70b8ad347df6a352341a158246e1a6eed65046b053cadae0bf23c0016f"


def shell():
    # The replacement uses the original vertex numbers, including shared rim points.
    raw = (DOCS / "Husky-S18.glb").read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20:20 + size])
    part = doc["meshes"][0]["primitives"][0]
    # Only the shell's dedicated COLOR_0 view changes between spray patterns.
    # Keep the header, vertex order, geometry, normals and zipper under guard.
    attrs = part["attributes"]
    paint = doc["bufferViews"][doc["accessors"][attrs["COLOR_0"]]["bufferView"]]
    start = 28 + size + paint["byteOffset"]
    digest = hashlib.sha256(memoryview(raw)[:start])
    digest.update(memoryview(raw)[start + paint["byteLength"]:])
    if digest.hexdigest() != SHELL_WITHOUT_PAINT:
        raise ValueError("Recheck S18 topology and clearances before rebuilding the preview")

    def read(index, dtype, columns):
        a = doc["accessors"][index]
        start = 28 + size + doc["bufferViews"][a["bufferView"]]["byteOffset"]
        return np.frombuffer(raw, dtype, a["count"] * columns, start).reshape(-1, columns)

    return (read(attrs["POSITION"], "<f4", 3).astype(float) * 1000,
            read(attrs["NORMAL"], "<f4", 3), read(attrs["COLOR_0"], "u1", 4),
            read(part["indices"], "<u4", 1).reshape(-1, 3))


def ramp(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def width(h):
    # Widen across the recess under the slider, taper to the narrow neck slot.
    return 6 + 13 * ramp((h - 174) / 63) + (5 + 7 * ramp((h - 47) / 10)) * ramp((116 - h) / 40)


def edges(f):
    return np.stack([f, np.roll(f, -1, axis=1)], axis=-1).reshape(-1, 2)


def perimeter(f):
    e = edges(f)
    _, i, count = np.unique(np.sort(e, axis=1), axis=0, return_index=True, return_counts=True)
    border = e[i[count == 1]]
    follow = dict(border.tolist())
    assert len(follow) == len(border)
    loop = [border[0, 0]]
    while follow:
        loop.append(follow.pop(loop[-1]))
    assert loop[0] == loop[-1]
    return np.array(loop[:-1])


def triangulate(uv, samples):
    # Keep only the connected region bounded by the original rim. Reject a
    # triangulation if any boundary edge is missing or the disk is incomplete.
    tri = Delaunay(np.vstack([uv, samples]))
    f = tri.simplices
    e = edges(f)
    n = len(uv)
    rim = (e[:, 0] < n) & (e[:, 1] == (e[:, 0] + 1) % n)
    assert rim.sum() == n
    source = np.repeat(np.arange(len(f)), 3)
    dest = tri.neighbors[:, [2, 0, 1]].ravel()
    keep = (dest >= 0) & ~rim
    graph = coo_matrix((np.ones(keep.sum()), (source[keep], dest[keep])), shape=(len(f), len(f)))
    _, region = connected_components(graph, connection="strong")
    assert np.ptp(region[source[rim]]) == 0
    disk = f[region == region[source[rim][0]]]
    assert len(disk) == 2 * len(samples) + n - 2
    assert set(map(tuple, edges(disk))) >= set(map(tuple, e[rim]))
    return disk


def build():
    v, normals, colors, faces = shell()
    x, y, z = v.T
    # Unroll the outside, cut neck edge and inside into a single strip.
    # At the crown a polar coordinate keeps the surface single-valued.
    h = np.where(y > 204, 204 + 84 * np.arctan2(y - 204, -22 - z), y)
    origin = 47.5 - np.pi * 1.85 / 2
    s = np.where(y < 47.5, 1.85 * np.arctan2(z + 74.8, 47.5 - y),
                 np.sign(normals[:, 2]) * (h - origin))
    cut = (np.abs(x) < width(h)) & (z < -60) & (h < 280)
    removed = cut[faces].any(axis=1)
    ring = perimeter(faces[removed])
    uv = np.c_[x[ring], s[ring]]
    # Stay clear of the ear preview. Both options can be active at once.
    assert z[faces[removed]].max() < -62
    # Sample the cut edge at the same heights as its boundary, with
    # intermediate rows to keep the silhouette smooth under magnification.
    turn = np.sort(s[ring][(x[ring] > 0) & (abs(s[ring]) < 3.1)])
    middle = (turn[1:] + turn[:-1]) / 2
    t = np.arange(0, 280 - origin - .62, .67)[5:]
    rows = np.r_[-t[::-1], np.sort(np.r_[turn, middle]), t]
    u, w = np.meshgrid(np.arange(-28, 29) * .67, rows)
    grid = np.abs(u) < width(np.abs(w) + origin) - .65
    q = np.c_[u[grid], w[grid]]
    q = q[cKDTree(uv).query(q)[0] > .44]
    triangles = triangulate(uv, q)

    # Match position and slope using the existing boundary and the next row
    # of untouched vertices. Mirrored tangent guides preserve the rounded hem.
    outside = np.unique(faces[(~removed) & np.isin(faces, ring).any(axis=1)])
    # Use a constant span for the hem guide, independent of the wider
    # footprint of the lower zipper reinforcement.
    guide = perimeter(faces[((abs(x) < 11) & (z < -60) & (h < 280))[faces].any(axis=1)])
    side = np.r_[guide[(x[guide] > 0) & (abs(s[guide]) < 85)],
                 ring[(x[ring] > 0) & (abs(s[ring]) >= 85) & (abs(s[ring]) < 219)]]
    side = side[np.argsort(s[side])]
    side = side[np.r_[True, np.diff(s[side]) > .3]]
    a = x[side, None]
    n = normals[side]
    slope = n[:, 0:1] * n[:, 1:] / (1 - n[:, 0:1] ** 2)
    center = v[side, 1:] + a * slope / 2
    anchors = np.vstack([np.c_[x[outside], s[outside]], np.c_[np.zeros(len(side)), s[side]]])
    targets = np.vstack([v[outside, 1:], center])
    distance = abs(s[side])
    # Let the existing skull curvature dominate above the neck.
    weight = 65 * (1 - ramp((distance - 16) / 16)) + .15 + 7.85 * ramp((distance - 27) / 25) + 1600 * ramp((distance - 152) / 56)
    reg = np.r_[np.full(len(outside), .003), weight]
    sheet = RBFInterpolator(anchors, targets, smoothing=reg)

    # A thin plate rounds off the tight turn at the hem. Instead sweep the
    # actual side profile across the slit with a symmetric quadratic bow.
    # Transport the cut edge in Y and Z together to preserve its cross-section.
    t = s[side]
    # Average small row-to-row changes in the guide above the cut. Without
    # this, the staggered boundary propagates a crease across the centre.
    samples = np.arange(-26., 26.01, .1)
    edge0 = CubicSpline(t, v[side])(samples)
    soft = gaussian_filter1d(edge0, 18., axis=0)
    strength = ramp((abs(samples)-3.1)/2.9)*ramp((21-abs(samples))/4)
    edge = CubicSpline(samples, edge0 + strength[:,None]*(soft-edge0))
    edge_paint = CubicSpline(t, colors[side])
    bow = np.c_[-.006 * np.exp(-(t / 2.2)**2), np.full(len(t), -.0135)]
    blend = ramp((abs(t) - 12) / 8)[:, None]
    bend = CubicSpline(t, (1 - blend) * bow + blend * slope / a)

    def surface(uv):
        u, t = uv.T
        w = 1 - (1 - ramp((abs(t) - 4.0) / 10)) * (1 - ramp((abs(u) - 7.5) / 5))
        yz = np.zeros_like(uv)
        i = w < 1
        curve = edge(t[i])
        yz[i] = curve[:, 1:] + .5 * bend(t[i]) * (curve[:, :1]**2 - u[i, None]**2)
        i = w > 0
        yz[i] += (sheet(uv[i]) - yz[i]) * w[i, None]
        return yz

    points = np.c_[q[:, 0], surface(q)]
    # Differentiate the continuous surface so highlights don't follow triangle diagonals.
    du = surface(q + [.05, 0]) - surface(q - [.05, 0])
    ds = surface(q + [0, .05]) - surface(q - [0, .05])
    new_normals = np.cross(np.c_[np.full(len(q), .1), du], np.c_[np.zeros(len(q)), ds])
    new_normals /= np.linalg.norm(new_normals, axis=1, keepdims=True)
    # Continue the neck gradient first. Interpolating only the residual
    # prevents a dark or pale stripe where the slot widens at the neck.
    def neck(t):
        return edge_paint(t) * ramp((100 - abs(t)) / 20)[:, None]

    palette = RBFInterpolator(uv, colors[ring] - neck(uv[:, 1]), smoothing=.5)
    tint = neck(q[:, 1]) + palette(q)
    rgba = np.clip(np.rint(tint), 0, 255).astype(np.uint8)
    rgba[:, 3] = 255

    # Only write the affected vertex IDs and new geometry. At runtime the
    # perimeter comes from the source shell, including paint and normals.
    slots = np.flatnonzero(cut)
    assert not cut[ring].any()
    assert set(perimeter(triangles)) == set(range(len(ring)))
    assert np.array_equal(np.unique(faces[removed]), np.sort(np.r_[slots, ring]))
    assert len(ring) + len(q) < 65536
    with (DOCS / "Back-S18.bin").open("wb") as f:
        f.write(struct.pack("<5I", len(v), len(slots), len(ring), len(q), len(triangles)))
        slots.astype("<u4").tofile(f)
        ring.astype("<u4").tofile(f)
        (points / 1000).astype("<f4").tofile(f)
        new_normals.astype("<f4").tofile(f)
        rgba.tofile(f)
        triangles.astype("<u2").tofile(f)
    print(f"Rear surface: {len(points)} vertices, {len(triangles)} triangles, {len(ring)} shared rim vertices")


if __name__ == "__main__":
    build()
