"""Bake persistent, short-range visibility across head poses and expressions.

Run with Blender. No camera positions or studio lighting enter the maps.
"""
import base64
import json
import math
import subprocess
from pathlib import Path

import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree


HERE = Path(__file__).resolve().parent
RAW = (HERE.parents[1] / 'live/S18-Live-1.0.vrm').read_bytes()
OFFSET = int.from_bytes(RAW[12:16], 'little') + 28
DOC = json.loads(RAW[20:OFFSET-8])


SKIN = DOC['skins'][0]
PARTS = {m['name']: m for m in DOC['meshes']}
DTYPE = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}


def attribute(index):
    a = DOC['accessors'][index]
    columns = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]

    def read(entry, count, stride, kind):
        view = DOC['bufferViews'][entry['bufferView']]
        assert 'byteStride' not in view
        start = OFFSET + view.get('byteOffset', 0) + entry.get('byteOffset', 0)
        return np.frombuffer(RAW, DTYPE[kind], count*stride, start).reshape(count, stride)

    data = (read(a, a['count'], columns, a['componentType']) if 'bufferView' in a else
            np.zeros((a['count'], columns), dtype=DTYPE[a['componentType']]))
    if 'sparse' in a:
        s = a['sparse']
        idx = read(s['indices'], s['count'], 1, s['indices']['componentType'])
        data = data.copy()
        data[idx.ravel()] = read(s['values'], s['count'], columns, a['componentType'])
    return data


HEAD = SKIN['joints'].index(DOC['extensions']['VRMC_vrm']['humanoid']['humanBones']['head']['node'])
PIVOT = np.linalg.inv(attribute(SKIN['inverseBindMatrices'])[HEAD].reshape(4, 4).T)[:3, 3]


def triangles(name):
    return attribute(PARTS[name]['primitives'][0]['indices']).astype('i4').reshape(-1, 3)


def pose(name, channels=(), rotation=None, *, palette=None):
    m = PARTS[name]
    sub = m['primitives'][0]
    attrs = sub['attributes']
    p, n = [attribute(attrs[k]).copy() for k in ['POSITION', 'NORMAL']]
    for key, target in zip(m.get('extras', {}).get('targetNames', []), sub.get('targets', [])):
        if key in channels:
            weight = channels[key] if isinstance(channels, dict) else 1.
            p += attribute(target['POSITION'])*weight
            # A gaze target moves the print within the same PVC sheet.
            # Its derived normals may not yet exist on a fresh export.
            if name != 'Eyes' and 'NORMAL' in target:
                n += attribute(target['NORMAL'])*weight
    if palette is not None:
        # Skin the posed surfaces with the same joint palette as the player.
        weights = attribute(attrs['WEIGHTS_0'])
        matrices = palette[attribute(attrs['JOINTS_0'])]
        rows = np.sum(matrices*weights[:, :, None, None], axis=1)
        p = (rows[:, :3, :3] @ p[:, :, None]).squeeze(2) + rows[:, :3, 3]
        n = (rows[:, :3, :3] @ n[:, :, None]).squeeze(2)
    elif rotation is not None:
        # Rotate the head relative to the neck, including blended vertices.
        weight = np.sum(attribute(attrs['WEIGHTS_0']) * (attribute(attrs['JOINTS_0']) == HEAD),
                        axis=1, keepdims=True)
        p += ((p-PIVOT) @ rotation.T + PIVOT-p) * weight
        n += (n @ rotation.T-n) * weight
    return p, n


def tree(parts):
    points, faces = [], []
    for name, (pos, _) in parts.items():
        faces.extend((triangles(name) + len(points)).tolist())
        points.extend(pos.tolist())
    return BVHTree.FromPolygons(points, faces, all_triangles=True)


def directions(samples):
    # Cosine-weighted hemisphere, sunflower sequence.
    phi = np.arange(samples) * (math.pi * (3 - math.sqrt(5)))
    r = np.sqrt((np.arange(samples)+.5) / samples)
    return np.stack((np.cos(phi)*r, np.sin(phi)*r, np.sqrt(1-r*r)), -1).astype('f')


def occlusion(bvh, surface, radius, kernel, receivers=None):
    pos, norm = surface
    values = np.zeros(len(pos), 'f')
    for i in range(len(pos)) if receivers is None else receivers:
        axis = Vector(norm[i]).normalized()
        up = Vector((0, 1, 0)) if abs(axis.y) < .91 else Vector((1, 0, 0))
        tangent = axis.cross(up).normalized()
        origin = Vector(pos[i]) + axis*.00018
        rays = kernel @ np.array([tangent, axis.cross(tangent), axis], dtype='f')
        total = 0.
        for ray in rays.tolist():
            d = bvh.ray_cast(origin, ray, radius)[3]
            if d is not None:
                t = d/radius
                total += 1-t*t*(3-2*t)
        values[i] = total/len(rays)
    return values


def filtered(name, field):
    # Average duplicate UV seam samples. Denoise only along face edges.
    sub = PARTS[name]['primitives'][0]
    pos = attribute(sub['attributes']['POSITION'])
    _, ids = np.unique(pos.round(6), axis=0, return_inverse=True)
    ids = ids.flatten()
    faces = ids[triangles(name)]
    src, dst = faces.ravel(), faces[:, [1, 2, 0]].ravel()
    values = np.bincount(ids, field) / np.bincount(ids)
    adjacent = np.bincount(src, values[dst])+np.bincount(dst, values[src])
    count = np.bincount(src)+np.bincount(dst)
    return (.74*values + .26*adjacent/np.maximum(1, count))[ids]


MOUTH = ['Mouth', 'Upper gums', 'Lower gums', 'Upper teeth', 'Lower teeth', 'Tongue']
EYE = ['Eyes', 'Eyelids']


def persistent(values, mean_weight):
    # The VRM has one accessibility map. Prefer the least obstructed pose,
    # retaining a little shared form where cleanly separated poses are rare.
    return (1-mean_weight)*np.min(values, axis=0) + mean_weight*np.mean(values, axis=0)


def garment():
    # Include all nearby walls in a single visibility query. In particular,
    # do not multiply a prepainted collar line by a second contact shadow.
    frames = json.loads(subprocess.check_output(['node', HERE/'s18-contact-poses.mjs']))
    fields = []
    kernel = directions(192)
    for frame in [None] + frames:
        palette, shapes = None, ()
        if frame:
            palette = np.array(frame['pose'], 'f').reshape(-1, 4, 4).transpose(0, 2, 1)
            if len(palette) != len(SKIN['joints']):
                raise ValueError('Unexpected joint palette in the S18 contact bake')
            shapes = frame['shapes']
        model = {name: pose(name, shapes, palette=palette)
                 for name in ['Suit', 'Hood', 'Outsole', 'Paw pads']}
        fields.append(occlusion(tree(model), model['Suit'], .125, kernel))
        print('sampled garment', frame['label'] if frame else 'rest', flush=True)
    return encode(filtered('Suit', persistent(fields, .43)))


def outer():
    # A single tree for all nearby walls keeps one ray from darkening
    # both the rim and the surface behind it. Sample in metres.
    kernel = directions(160)
    hood = []
    for channels, angle in [((), None), (('jaw50',), None), (('open',), None),
                            (('blinkLeft', 'blinkRight'), None)] + [
            ((), (axis, degrees)) for axis, degrees in [('Y', 26), ('Y', -26), ('X', 15), ('X', -15)]]:
        rotation = None if angle is None else np.array(Matrix.Rotation(math.radians(angle[1]), 3, angle[0]), 'f')
        model = {name: pose(name, channels, rotation) for name in ['Hood', 'Suit'] + MOUTH + EYE}
        hood.append(occlusion(tree(model), model['Hood'], .077, kernel))
        print('sampled shell', channels, angle, flush=True)
    return encode(filtered('Hood', persistent(hood, .17))*.83)


def expressions():
    kernel = directions(80)
    results = {}
    for parts, frames, radius in [
        (MOUTH, [('jaw50',), ('open',), ('open', 'tongueOut')], .075),
        (EYE, [(), ('lookUp',), ('lookLeft',), ('lookRight',), ('lookDown',), ('blinkLeft', 'blinkRight')], .015)
    ]:
        for channels in frames:
            model = {name: pose(name, channels) for name in ['Hood'] + parts}
            bvh = tree(model)
            for name in parts:
                field = occlusion(bvh, model[name], radius, kernel)
                results[name] = np.minimum(results.get(name, field), field)
            print('sampled inset', channels, flush=True)
    return {name: encode(filtered(name, field)) for name, field in results.items()}


def encode(values):
    """Skip zeroes. A (255, 0) pair continues a long run."""
    encoded, cursor = bytearray(), 0
    for i in np.flatnonzero(values > .014):
        skip = int(i-cursor)
        while skip >= 255:
            encoded.extend((255, 0))
            skip -= 255
        encoded.extend((skip, round(255*min(1, values[i]-.009))))
        cursor = i+1
    return dict(count=len(values), data=base64.b64encode(encoded).decode('ascii'))


result = dict(Hood=outer(), Suit=garment())
result.update(expressions())
(HERE/'s18-contact.json').write_text(json.dumps(result, separators=(',', ':'))+'\n')
