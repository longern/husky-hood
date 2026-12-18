"""Fair an earless S18 inspection surface. The production shell is never edited."""
import numpy as np
import trimesh
from scipy.ndimage import gaussian_filter, gaussian_filter1d
from scipy.sparse import diags, eye, kron
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

from fairing import envelope, fade
from zipper_preview import DOCS, shell

# The cut in dome.js is ±62 mm in Z, ±75.5 degrees about (0, 186).
# Extend the patch a few mm under those edges to keep overlaps invisible.
Z = np.arange(-65, 66.1, .75)
ANGLE = np.arange(0, 78.01, .5)
angle, z = np.meshgrid(ANGLE, Z)


def radius(vertices, faces):
    x, y, depth = vertices.T
    y = y - 186
    region = (x > -10) & (y > -12) & (abs(depth) < 90)
    r = envelope(np.degrees(np.arctan2(x, y)), depth, np.hypot(x, y),
                 faces, region, ANGLE, Z)
    assert np.isfinite(r).all()
    return r


def derivative(n):
    return diags([-1., 1.], [0, 1], shape=(n-1, n))


def bending():
    # Minimize thin-plate bending energy in radial coordinates. The centre
    # tangent should be horizontal when the positive-X half is mirrored.
    u, v = angle.shape
    dzz = kron(derivative(u-1) @ derivative(u), eye(v)) / .75**2
    daa = kron(eye(u), derivative(v-1) @ derivative(v)) / .824**2
    dza = kron(derivative(u), derivative(v)) / (.75*.824)
    centre = kron(eye(u), diags([-1., 1.], [0, 1], shape=(1, v)))
    return dzz.T@dzz + daa.T@daa + 2*(dza.T@dza) + 2.5*(centre.T@centre)


def xyz(r):
    t = np.radians(angle)
    return np.stack([r*np.sin(t), 186+r*np.cos(t), z], axis=-1)


def build():
    verts, _, color, faces = shell()
    outer = np.load(DOCS.parent / 'model/layers-S18.npz')['outer']
    head = trimesh.load(DOCS / 'AM-056-tinted.glb', force='mesh', process=False)
    h = radius(head.vertices * 1000, head.faces)
    r = radius(verts, faces[outer[faces].all(1)])
    rise = gaussian_filter1d((r-h)[:, 0], 4)[:, None]
    side = gaussian_filter1d((r-h)[:, 144], 6)[:, None]
    frac = np.minimum(np.sin(np.radians(angle))/np.sin(np.radians(72)), 1)
    target = gaussian_filter(h + rise + (side-rise)*frac**2.9, [6, 8.5])
    target += (r[:, 0] - target[:, 0])[:, None] * np.exp(-(angle / 16)**2)
    anchor = (1/13.8)**4 + .016*fade(angle, 5, 0)
    weight = .24*(1-fade(z, -59, -42)*fade(z, 60, 41)*fade(angle, 73.5, 68))**3
    system = (bending() + diags((anchor + weight).ravel())).tocsc()
    solved = spsolve(system, (target*anchor + r*weight).ravel()).reshape(r.shape)
    keep = fade(z, -61, -53)*fade(z, 62, 54)*fade(angle, 74, 71)
    aim = r + keep*(solved-r)
    edge = np.minimum(np.minimum(z-Z[0], Z[-1]-z), 1.65*(78-angle))
    points = xyz(aim-.07*fade(edge, 4.3, 1.4))
    indexes = cKDTree(verts[outer]).query(xyz(r).reshape(-1, 3), k=4)[1]
    ink = color[outer][indexes, :3].mean(1).reshape(*r.shape, 3)
    w = (fade(z, -55, -26)*fade(z, 59, 44)*fade(angle, 74, 64))[..., None]
    ink = gaussian_filter(ink*(1-w) + [17, 16, 16]*w, [1.35, 1.35, 0])
    patch = np.concatenate([points*.001, ink/255, xyz(aim)], axis=2)
    mirror = patch[:, :0:-1] * [-1, 1, 1, 1, 1, 1, -1, 1, 1]
    patch = np.concatenate([mirror, patch], axis=1)
    coords = patch[:, :, 6:]
    n = np.cross(np.gradient(coords, axis=0), np.gradient(coords, axis=1))
    coords[:] = n / np.linalg.norm(n, axis=-1, keepdims=True)
    if not np.isfinite(patch).all() or (aim-h).min() <= 0:
        raise ValueError('Check the crown surface against the AM-056 reference')
    with (DOCS / 'Dome-S18.bin').open('wb') as f:
        np.array(patch.shape[:2], '<u4').tofile(f)
        patch.astype('<f4').tofile(f)
    print(f'Crown clearance (radial) {(aim-h).min():.2f} mm. Peak {points[...,1].max():.2f} mm.')


if __name__ == '__main__':
    build()
