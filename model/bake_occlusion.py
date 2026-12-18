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


def mesh(file):
    data = (docs / file).read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20+size])
    first = doc["meshes"][0]["primitives"][0]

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


def bake():
    hood, _, faces = mesh("Husky-S17b.glb")
    tree = BVHTree.FromPolygons(hood.tolist(), faces.tolist(), all_triangles=True)
    head, normals, triangles = mesh("AM-056-tinted.glb")
    blocked, total = np.zeros((2, len(head)))
    # Near-field cosine-weighted visibility, sampled on a Fibonacci sphere.
    samples = 96
    for i in range(samples):
        y = 1 - (2*i+1) / samples
        r, angle = np.sqrt(1-y*y), i*np.pi*(3-np.sqrt(5))
        ray = (r*np.sin(angle), y, r*np.cos(angle))
        weight = (normals @ ray).clip(min=0) * (1 + .45*y)
        total += weight
        ids = np.flatnonzero(weight > 0)
        dist = np.fromiter((tree.ray_cast(p, ray, .08)[3] or .08 for p in head[ids].tolist()), float)
        blocked[ids] += weight[ids] * (1 - (dist/.08)**2)
    shadow = blocked / np.maximum(total, 1e-6)
    # Filter residual angular steps on each connected surface separately.
    i, j = triangles.ravel(), np.roll(triangles, 1, axis=1).ravel()
    count = np.bincount(i, minlength=len(head))
    for _ in range(3):
        shadow = (shadow + np.bincount(i, weights=shadow[j], minlength=len(head))/np.maximum(count, 1))*.5
    np.rint(shadow*255).astype("u1").tofile(docs / "Hood-shadow.bin")


if __name__ == "__main__":
    bake()
