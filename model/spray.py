"""Repaint the S10 hood on its native triangles, keeping geometry and accessories.

python model/spray.py --out build/S11
Requires NumPy and SciPy. The paired npz holds the original S10 ambient occlusion
per vertex, stored as normalized uint16. It contains no geometry. Coordinates are in mm, Y up, Z forward.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import subprocess

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial import cKDTree
from scipy.special import ndtr
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import factorized

BASE = "d174d56717a4384c9c80e4121799363cc43bbae3d991ebe06965a9b28fcf1eb2"
# Azimuth in degrees from front, height in mm. The curve progresses from
# the white blaze down the inner brow, over the brow and along the cheek.
EDGE = [
    (0, 204), (1, 199), (2.7, 185), (5.8, 172), (8.4, 165.7),
    (9.5, 168.5), (8.25, 177), (6.55, 189.5), (7.3, 200),
    (9.8, 209.9), (13.7, 214.4), (17.7, 211.5), (21.0, 204.5),
    (24.6, 198.7), (29.6, 192.4), (34.8, 183.4), (39.6, 176.3),
    (46.5, 171.4), (55, 166.8), (64, 160.8), (74, 153.3),
    (82, 144.5), (88.5, 133), (94, 118), (98.0, 103), (100.2, 88),
    (104, 71), (111, 34)
]
# Gaussian brush sigma in mm along the actual shell, independent of projection.
BRUSH = [(0, 3.6), (7, 3.65), (14, 3.85), (27, 4.6), (42, 5.05),
         (60, 5.85), (85, 7.5), (103, 6.8), (150, 6.8)]
IVORY = np.array([.899, .831, .766])
GRAPHITE = np.array([.067, .062, .065])


def ramp(t, lo, hi):
    k = np.clip((t - lo) / (hi - lo), 0, 1)
    return k*k*(3 - 2*k)


def shell(src):
    if src is None:
        # Keep the original paint in Git history instead of a second published GLB.
        original = "002180284e925b6cd578ddc560d203325266cea2:docs/Husky-S10.glb"
        try:
            data = subprocess.check_output(["git", "show", original],
                                           cwd=Path(__file__).resolve().parents[1])
        except (OSError, subprocess.CalledProcessError) as exc:
            raise SystemExit("S10 history unavailable. Pass --source /path/to/Husky-S10.glb") from exc
    else:
        data = src.read_bytes()
    buf = bytearray(data)
    if hashlib.sha256(buf).hexdigest() != BASE:
        raise ValueError("Expected the original S10 GLB, including its vertex order")
    size = struct.unpack_from("<I", buf, 12)[0]
    doc = json.loads(buf[20:20+size])
    part = next(m for m in doc["meshes"] if m["name"] == "Latex")["primitives"][0]

    def read(idx, dtype, width):
        acc = doc["accessors"][idx]
        view = doc["bufferViews"][acc["bufferView"]]
        offset = 28 + size + view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        return np.frombuffer(buf, dtype, acc["count"]*width, offset).reshape(-1, width)

    attr = part["attributes"]
    return (buf, read(attr["POSITION"], "<f4", 3).astype(float)*1000,
            read(attr["NORMAL"], "<f4", 3), read(part["indices"], "<u4", 1).reshape(-1, 3),
            read(attr["COLOR_0"], "u1", 4))


def stencil(angle, height):
    # The cylindrical chart only places the stencil. No images or lights
    # are projected into the material. Mirror it before feathering the centre.
    chart = np.array(EDGE)*[np.pi/1.8, 1.]
    curve = np.vstack((chart[:0:-1]*[-1, 1], chart))
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(curve, axis=0), axis=1))]
    spline = CubicSpline(arc, curve)
    t = np.linspace(0, arc[-1], int(arc[-1]/.08)+1)
    edge = spline(t)
    query = np.column_stack((angle*np.pi/1.8, height))
    _, i = cKDTree(edge).query(query)
    dx, dy = (query-edge[i]).T
    tx, ty = spline(t[i], 1).T
    return ndtr((dy*tx-dx*ty)/np.hypot(tx, ty)/.62)


def diffuse(v, f, load, sigma):
    # Linear finite elements for surface heat flow. Use the 3D edge lengths,
    # lumped triangle areas and a single factorization for six small steps.
    a, b, c = v[f].transpose(1, 0, 2)
    area2 = np.linalg.norm(np.cross(b-a, c-a), axis=1)
    mass = np.bincount(f.ravel(), np.repeat(area2/6, 3), minlength=len(v))
    pairs = np.roll(f, -1, axis=1)
    e = v[pairs] - v[f]
    cot = -(e*np.roll(e, 1, axis=1)).sum(axis=2)/area2[:, None]
    w = coo_matrix((.5*cot.ravel(), (pairs.ravel(), np.roll(f, 1, axis=1).ravel())),
                   shape=(len(v), len(v))).tocsr()
    w = w+w.T
    steps = 6
    m = mass*(2*steps)/sigma**2
    solve = factorized((diags(m+w.sum(axis=1).A1)-w).tocsc())
    u = load
    for _ in range(steps):
        u = solve(m*u)
    return u.clip(0, 1)


def repaint(v, f, colors, ao):
    x, h, z = v.T
    angle = np.degrees(np.arctan2(abs(x), z))
    # Keep the existing ears, collar, muzzle and hardware. Only feather
    # into the unchanged paint around the perimeter of the working area.
    lower = 146 - 55*ramp(angle, 42, 72)
    weight = (ramp(h, lower, lower+23)*ramp(h, 241, 223)*ramp(angle, 131, 112))
    area = (angle < 146) & (h > lower-24) & (h < 260)
    ids, local = np.unique(f[area[f].all(axis=1)], return_inverse=True)
    local = local.reshape(-1, 3)
    a = angle[ids]
    x, h, z = abs(x[ids]), h[ids], z[ids]
    sigma = PchipInterpolator(*np.transpose(BRUSH))(a)
    sigma += .75*ramp(h, 189, 164)*ramp(a, 15, 8)
    dark = diffuse(v[ids], local, stencil(a, h), sigma)
    # Lighten the ends of the two forks beside the inner canthi.
    dark *= 1-.28*ramp(h, 199, 176)*ramp(a, 15, 9)
    # A fine charcoal accent tracks only the upper eyelid. Leave the lower
    # lid and the opening untouched by the accent.
    lid = PchipInterpolator([16,19,23,29,35,40,44,48],
                            [171,177.4,181.2,183.65,184.1,183.1,181.5,179.1])
    stroke = np.exp(-((h-lid(x.clip(16, 48)))/1.55)**2)
    stroke *= ramp(x, 16, 22)*ramp(x, 48, 41)*ramp(z, 69, 88)
    dark += (1-dark)*.26*stroke
    # Convert the one coverage field to linear glTF colours once.
    tone = np.sqrt(IVORY) + (np.sqrt(GRAPHITE)-np.sqrt(IVORY))*dark[:,None]
    oc = ao[ids]
    relief = 1 - (.46*oc+.46*ramp(oc,.63,1))*(1-.55*ramp(z,77,95)*
        np.exp(-((h-175)/11)**2-((x-32)/18)**2))
    raw = colors[ids, :3].astype(float)
    rgb = 255*tone**2*relief[:, None]
    colors[ids, :3] = np.rint(raw + weight[ids,None]*(rgb-raw)).clip(0,255)
    return ids, weight[ids], dark


def check_gradients(v, normals, faces, ids, weight, dark):
    """Check temple contours on the outside of both halves before exporting."""
    if not np.isfinite(dark).all():
        raise ValueError("Non-finite pigment values")
    x, y, z = v.T
    coverage = np.full(len(v), np.nan)
    # Only sample fully replaced paint. In this area no blend with S10 is used.
    coverage[ids[weight == 1]] = dark[weight == 1]
    outside = (x*normals[:, 0] + z*normals[:, 2] > 10)
    az = np.degrees(np.arctan2(abs(x), z))
    angles = np.arange(30, 82.01, .25)
    for side in (1, -1):
        region = (outside & (x*side > 36) & (az < 94) & (y > 120) & (y < 215)
                  & np.isfinite(coverage))
        patch = faces[region[faces].all(axis=1)]
        i = patch.ravel()
        j = np.roll(patch, -1, axis=1).ravel()
        for tone in (.20, .35, .50, .65, .80, .90):
            cross = (coverage[i] < tone) & (coverage[j] >= tone)
            a, b = i[cross], j[cross]
            frac = (tone-coverage[a])/(coverage[b]-coverage[a])
            px, py, pz = (v[a] + (v[b]-v[a])*frac[:, None]).T
            u = np.degrees(np.arctan2(abs(px), pz))
            order = np.argsort(u)
            if not len(u) or u.min() > angles[0] or u.max() < angles[-1]:
                raise ValueError(f"Incomplete contour at {tone:.0%}")
            heights = np.interp(angles, u[order], py[order])
            rise = np.max(heights - np.minimum.accumulate(heights))
            if rise > .1:
                raise ValueError(f"Temple {side}, {tone:.0%} turns back by {rise:.2f} mm")
        # Check for a light island above the old hook on the original scan line.
        stripe = region & (abs(y-191) < .55)
        samples = [coverage[stripe & (abs(abs(x)-w) < .57)].mean()
                   for w in [55, 58, 60, 62, 64, 66, 68]]
        if not np.isfinite(samples).all() or np.min(np.diff(samples)) < -.01:
            raise ValueError(f"Temple {side} has a dip in graphite coverage")
        print(f"Side {side:+d}: six contours checked. Pigment at y=191 mm:",
              np.round(samples, 3))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Original S10 GLB (defaults to Git history)")
    parser.add_argument("--out", type=Path, default=Path("build/S11"))
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    buf, v, normals, f, colors = shell(args.source)
    ao = np.load(Path(__file__).with_name("spray-ao.npz"))["ao"].astype(float)/65535
    orig = colors.copy()
    ids, weight, dark = repaint(v, f, colors, ao)
    check_gradients(v, normals, f, ids, weight, dark)
    assert np.array_equal(orig[:, 3], colors[:, 3])
    print("Repainted vertices:", np.any(orig != colors, axis=1).sum())
    np.savez_compressed(args.out/"coverage.npz", ids=ids, weight=weight, dark=dark)
    np.save(args.out/"rgb.npy", colors[:, :3])
    (args.out/"Husky-S11.glb").write_bytes(buf)


if __name__ == "__main__":
    main()
