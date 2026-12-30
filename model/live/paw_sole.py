"""Retopologize the S18 contact patch in millimetres, keeping the sewn rim."""
from base64 import b64decode, b64encode
from io import BytesIO
import json
import sys

import numpy as np
from PIL import Image
from scipy.interpolate import LinearNDInterpolator
from scipy.spatial import Delaunay, cKDTree

# Local x points outwards, z towards the toes. The last lobe is the metatarsal pad.
# centre x/z, radii, rotation, three-lobed modulation
PADS = [
    (-48.2, 143, 12.9, 20.1, -.26, 0),
    (-17.8, 157.7, 15.2, 22.1, -.10, 0),
    (16.2, 156.4, 15.3, 22, .105, 0),
    (46.2, 139.7, 13.4, 20.1, .31, 0),
    (1, 84, 43, 37, -.015, .176),
]


def smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def distance(x, z):
    d = np.inf
    for cx, cz, rx, rz, angle, k in PADS:
        c, s = np.cos(angle), np.sin(angle)
        u = ((x-cx)*c+(z-cz)*s)/rx
        v = ((z-cz)*c-(x-cx)*s)/rz
        d = np.minimum(d, (np.hypot(u, v)-1-k*np.cos(3*np.arctan2(u, v)))*min(rx, rz))
    return d


def contours():
    # Concentrate triangles along the shoulder of each cushion.
    for cx, cz, rx, rz, angle, k in PADS:
        c, s = np.cos(angle), np.sin(angle)
        a = np.linspace(0, 2*np.pi, 80 if k else 36, endpoint=False)
        for offset in [1, 0, -1.3, -3, -5, -7.5]:
            r = 1+k*np.cos(3*a)+offset/min(rx, rz)
            u, v = rx*r*np.sin(a), rz*r*np.cos(a)
            yield np.c_[cx+u*c-v*s, cz+u*s+v*c]


def boundary(faces):
    e = np.sort(np.vstack([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]))
    edges, count = np.unique(e, axis=0, return_counts=True)
    if count.max() > 2:
        raise ValueError('Non-manifold sole')
    return edges[count == 1]


def foot(side, pos, normal, joints, weights, faces):
    # The first eight rings form the original sidewall and toe rocker.
    skin = faces[side*pos[faces[:, 0], 0] > 0]
    inner = np.ones(len(skin), dtype=bool)
    for _ in range(8):
        inner &= ~np.isin(skin, boundary(skin[inner])).any(axis=1)
    edge = boundary(skin[inner])
    rim = np.unique(edge)
    outer = np.unique(skin[~inner])
    patch = np.unique(skin[inner])
    x, y, z = pos.T
    plane = np.c_[side*x-149-.076*(z+8), z]
    # Interpolate the actual foot/toe weights and arch from the original skin.
    ankle, toe = np.setdiff1d(joints[patch], [0])
    amount = (weights*(joints == toe)).sum(axis=1)
    sample = LinearNDInterpolator(plane[patch], np.c_[y[patch], amount[patch]])
    bands = np.vstack(list(contours()))
    # Uniform infill between cushions and under the heel. Keep points away
    # from the rim so the concave webs between toes stay intact.
    grid = np.mgrid[-66:67:5, -67:184:5].reshape(2, -1).T
    grid = grid[cKDTree(bands).query(grid)[0] > 2.6]
    fill = np.vstack([bands, grid])
    # Empty diameter discs force Delaunay to retain every border segment.
    ends = plane[edge]
    radius = np.linalg.norm(ends[:, 0]-ends[:, 1], axis=1)/2
    gap = np.linalg.norm(fill[:, None]-ends.mean(axis=1), axis=2)-radius
    fill = fill[gap.min(axis=1) > .12]
    flat = np.vstack([plane[rim], fill])
    tri = Delaunay(flat).simplices
    # Remove exterior triangles by parity against the original ring.
    a, b = plane[edge].transpose(1, 2, 0)
    u, v = flat[tri].mean(axis=1).T[:, :, None]
    cross = (a[1] > v) != (b[1] > v)
    right = (b[0]-a[0])*(v-a[1]) > (u-a[0])*(b[1]-a[1])
    tri = tri[np.logical_xor.reduce(cross & (right == (b[1] > a[1])), axis=1)]
    if not np.array_equal(boundary(tri), np.searchsorted(rim, edge)):
        raise ValueError('Sole patch does not match the sidewall')
    used = np.unique(tri)
    fill = flat[used[len(rim):]]
    a, b = fill.T
    h, t = sample(fill).T
    # Recess the white field, leaving the padded contact surfaces at the
    # original floor. Blend back into the arch and preserve heel roll.
    d = distance(a, b)
    roll = cKDTree(plane[rim]).query(fill)[0]
    inset = smooth(1, 52, b)*smooth(0, 7, roll)
    base = h+inset*(5.2-.56*(h-2))
    h = base-(base-2)*(.76*smooth(1, -4.8, d)+.24*smooth(0, -11, d))
    points = np.vstack([pos[outer], np.c_[side*(a+149+.076*(b+8)), h, b]])
    index = np.r_[np.searchsorted(outer, rim), len(outer)+np.arange(len(fill))]
    cap = index[np.searchsorted(used, tri)]
    faces = np.vstack([np.searchsorted(outer, skin[~inner]), cap[:, ::side]])
    normals = np.zeros_like(points)
    a, b, c = points[faces].transpose(1, 0, 2)
    np.add.at(normals, faces.ravel(), np.repeat(np.cross(b-a, c-a), 3, axis=0))
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    keep = ~np.isin(outer, rim)
    normals[np.flatnonzero(keep)] = normal[outer[keep]]
    ids = np.tile([ankle, toe, 0, 0], (len(fill), 1))
    w = np.c_[1-t, t, np.zeros((len(t), 2))]
    if not np.isfinite(points).all() or not np.isfinite(normals).all():
        raise ValueError('Invalid sole geometry')
    return points, normals, np.vstack([joints[outer], ids]), np.vstack([weights[outer], w]), faces


def maps():
    v, u = np.mgrid[0:1024, 0:512]
    z = 205-(v+.5)*300/1024
    d = distance((u+.5)*150/512-75, z)
    pad = smooth(.35, -.55, d)
    white = (1-.11*smooth(34, -55, z))[:, :, None]*[222, 217, 209]
    pigment = white+pad[:, :, None]*([54, 50, 48]-white)
    rough = np.zeros_like(pigment)
    rough[:, :, 0] = 255*(1-.42*np.exp(-((d-.5)/1.65)**2)-.18*np.exp(-((d-1)/4.5)**2))
    rough[:, :, 1] = 255*(.61-.18*pad)
    for name, pixels in [('Sole paint', pigment), ('Sole finish', rough)]:
        buf = BytesIO()
        Image.fromarray(np.rint(pixels).astype('u1')).save(buf, 'PNG')
        yield name, buf.getvalue()


if __name__ == '__main__':
    data = json.load(sys.stdin)
    def read(name, fmt, width):
        return np.frombuffer(b64decode(data[name]), fmt).reshape(-1, width)
    parts = (read('POSITION', '<f4', 3).astype(float)*1000, read('NORMAL', '<f4', 3),
             read('JOINTS_0', 'u1', 4), read('WEIGHTS_0', '<f4', 4), read('indices', '<u2', 3))
    left, right = [foot(s, *parts) for s in [1, -1]]
    pos, normal, joints, weights = [np.vstack(pair) for pair in zip(left[:4], right[:4])]
    faces = np.vstack([left[4], right[4]+len(left[0])])
    # The export reuses the original POSITION accessor bounds.
    if not (np.allclose(pos.min(axis=0), parts[0].min(axis=0)) and
            np.allclose(pos.max(axis=0), parts[0].max(axis=0))):
        raise ValueError('Changed outsole bounds')
    x, _, z = pos.T
    uv = np.c_[(abs(x)-149-.076*(z+8)+75)/150, (205-z)/300]
    if len(pos) >= 65535 or weights.min() < 0 or not np.allclose(weights.sum(axis=1), 1):
        raise ValueError('Invalid sole skin')
    outputs = dict(maps(), POSITION=(pos/1000).astype('<f4'), NORMAL=normal.astype('<f4'),
                   TEXCOORD_0=uv.astype('<f4'), JOINTS_0=joints.astype('u1'),
                   WEIGHTS_0=weights.astype('<f4'), indices=faces.astype('<u2'))
    json.dump({k: b64encode(v).decode() for k, v in outputs.items()}, sys.stdout)
