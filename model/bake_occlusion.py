"""blender -b -t 4 --factory-startup -P model/bake_occlusion.py

Sample light blocked by the hood at each AM-056 vertex. This is a separate
preview layer so taking off the hood restores the unshadowed skin and eyes.
"""
import json
import struct
from pathlib import Path

import numpy as np
from mathutils.bvhtree import BVHTree

docs = Path(__file__).resolve().parents[1] / "docs"


def mesh(file, index=0):
    data = (docs / file).read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20+size])
    first = doc["meshes"][index]["primitives"][0]

    def read(index, dtype):
        acc = doc["accessors"][index]
        view = doc["bufferViews"][acc["bufferView"]]
        off = 28 + size + view["byteOffset"] + acc.get("byteOffset", 0)
        assert "byteStride" not in view
        assert acc["componentType"] == (5125 if dtype == "<u4" else 5126)
        count = acc["count"] * (3 if acc["type"] == "VEC3" else 1)
        return np.frombuffer(data, dtype, count, off).reshape(-1, 3)

    attr = first["attributes"]
    return read(attr["POSITION"], "<f4"), read(attr["NORMAL"], "<f4"), read(first["indices"], "<u4")


def visibility(parts, head, normals, samples):
    vertices, faces = [], []
    for pos, _, indices in parts:
        faces.extend((indices + len(vertices)).tolist())
        vertices.extend(pos.tolist())
    tree = BVHTree.FromPolygons(vertices, faces, all_triangles=True)
    del vertices, faces
    blocked, total = np.zeros((2, len(head)))
    # Near-field cosine-weighted visibility, sampled on a Fibonacci sphere.
    for i in range(samples):
        y = 1 - (2*i+1) / samples
        r, angle = np.sqrt(1-y*y), i*np.pi*(3-np.sqrt(5))
        ray = (r*np.sin(angle), y, r*np.cos(angle))
        weight = (normals @ ray).clip(min=0) * (1 + .45*y)
        total += weight
        ids = np.flatnonzero(weight > 0)
        dist = np.fromiter((tree.ray_cast(p, ray, .08)[3] or .08 for p in head[ids].tolist()), float)
        blocked[ids] += weight[ids] * (1 - (dist/.08)**2)
    return blocked / np.maximum(total, 1e-6)


def smooth(shadow, triangles, passes):
    # Filter residual angular steps on each connected surface separately.
    i, j = triangles.ravel(), np.roll(triangles, 1, axis=1).ravel()
    count = np.bincount(i, minlength=len(shadow))
    for _ in range(passes):
        shadow = (shadow + np.bincount(i, weights=shadow[j], minlength=len(shadow))/np.maximum(count, 1))*.5
    return shadow


def bake(output=docs / "Hood-shadow.bin"):
    head, normals, triangles = mesh("AM-056-tinted.glb")
    hood = mesh("Husky-S18.glb")
    bare = smooth(visibility([hood], head, normals, 240), triangles, 3)
    # The additional occluders affect only the front of the face.
    region = (head[:, 2] > .036) & (head[:, 1] > .118) & (head[:, 1] < .230)
    fitted = bare.copy()
    inserts = [mesh("Husky-EyeMesh-S18.glb", i) for i in (1, 0)]
    fitted[region] = visibility([hood, *inserts], head[region], normals[region], 272)
    fitted = np.maximum(bare, smooth(fitted, triangles, 4))
    # Two contiguous arrays, both in AM-056 vertex order.
    np.rint(np.stack([bare, fitted])*255).astype("u1").tofile(output)


if __name__ == "__main__":
    bake()
