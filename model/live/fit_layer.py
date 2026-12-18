"""Optional Blender sculpt layer for the S17b live rig, stored as sparse offsets."""
import hashlib
import json
from pathlib import Path
import struct
import sys

import bpy
import numpy as np

KEY = 'S16 Fit'
OBJECTS = ('Hood', 'Suit')


def vectors(items, field='co'):
    data = np.empty((len(items), 3), dtype='f')
    items.foreach_get(field, data.ravel())
    return data


def layer(obj):
    blocks = obj.data.shape_keys
    if not blocks:
        obj.shape_key_add(name='Basis', from_mix=False)
        blocks = obj.data.shape_keys
    key = blocks.key_blocks.get(KEY)
    if key is None:
        key = obj.shape_key_add(name=KEY, from_mix=False)
    return blocks.reference_key, key


def signature(obj, base):
    # Reject remeshing, reordering, or a different rest shape. Revisions
    # that only change weights, poses or expressions can reuse the offsets.
    loops = np.empty(len(obj.data.loops), 'i')
    obj.data.loops.foreach_get('vertex_index', loops)
    h = hashlib.sha256(loops.tobytes())
    h.update(vectors(base.data).tobytes())
    return h.hexdigest()


def prepare():
    for name in OBJECTS:
        obj = bpy.data.objects[name]
        base, key = layer(obj)
        obj['fit_basis'] = signature(obj, base)
        obj.active_shape_key_index = obj.data.shape_keys.key_blocks.find(KEY)
        key.value = 1


def save(path):
    data = {}
    for name in OBJECTS:
        obj = bpy.data.objects[name]
        base, key = layer(obj)
        digest = signature(obj, base)
        if digest != obj.get('fit_basis') or key.relative_key != base:
            raise ValueError(f'{name}: edit only {KEY} on the original topology')
        delta = vectors(key.data) - vectors(base.data)
        ids = np.flatnonzero(np.any(delta, axis=1))
        if len(ids):
            data[name] = delta[ids]
            data[name+'_ids'] = ids
            data[name+'_basis'] = digest
    if not data:
        raise ValueError(f'No edits on {KEY}')
    np.savez_compressed(path, **data)


def evaluated(obj, key, value):
    # Sample the subdivision surface in rest space, before skinning.
    key.value = value
    graph = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(graph)
    mesh = ev.to_mesh()
    try:
        return np.stack([vectors(mesh.vertices), vectors(mesh.vertices, 'normal')])
    finally:
        ev.to_mesh_clear()


def corrections(path):
    prepare()
    changes = {}
    with np.load(path, allow_pickle=False) as data:
        for name in OBJECTS:
            if name not in data:
                continue
            obj = bpy.data.objects[name]
            base, key = layer(obj)
            if data[name+'_basis'].item() != obj['fit_basis']:
                raise ValueError(f'{name}: fit belongs to another mesh or rest shape')
            coords = vectors(base.data)
            coords[data[name+'_ids']] += data[name]
            key.data.foreach_set('co', coords.ravel())
            arm = next(m for m in obj.modifiers if m.type == 'ARMATURE')
            arm.show_viewport = False
            try:
                start = evaluated(obj, key, 0)
                change = evaluated(obj, key, 1) - start
            finally:
                arm.show_viewport = True
            changes[name] = change[:, :, [0, 2, 1]] * np.array([1, 1, -1], 'f')
    if 'Suit' in changes:
        from rig_fit import suit_indices
        with np.load('body.npz') as body:
            delta = changes['Suit']
            if delta.shape[1] != len(body['v']):
                raise ValueError('Unexpected subdivision level')
            changes['Suit'] = delta[:, suit_indices(body)]
            changes['Outsole'] = delta[:, np.unique(body['f'][body['sole']])]
    return changes


def patch(raw, changes, edit_rig=None):
    # Preserve skin weights, expression deltas, animation bindings and UVs.
    size = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20+size])
    buf = bytearray(raw[28+size:])
    axes = [1, 1, 1] if 'VRMC_vrm' in doc['extensions'] else [-1, 1, -1]

    def attr(index, width=3):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        return np.frombuffer(buf, '<f4', width*a['count'],
                             view['byteOffset']+a.get('byteOffset',0)).reshape(-1,width)

    def unit(v):
        return v / np.maximum(1e-8, np.linalg.norm(v, axis=1, keepdims=True))

    for mesh in doc['meshes']:
        if mesh['name'] not in changes:
            continue
        shift, tilt = changes[mesh['name']] * axes
        ids = mesh['primitives'][0]['attributes']
        pos = attr(ids['POSITION'])
        pos += shift
        doc['accessors'][ids['POSITION']].update(min=pos.min(0).tolist(), max=pos.max(0).tolist())
        # Keep the baked smoothing on both sides of UV seams.
        mask = np.any(tilt, axis=1)
        n = attr(ids['NORMAL'])
        n[mask] = unit(n[mask]+tilt[mask])
        if 'TANGENT' in ids:
            t = attr(ids['TANGENT'], 4)[:, :3]
            t[mask] = unit((t-n*(t*n).sum(1,keepdims=True))[mask])
    if edit_rig is not None:
        # Keep the original buffer size fixed while NumPy views exist.
        extra = edit_rig(doc,attr,axes)
        if extra:
            buf = buf + extra
    js = json.dumps(doc, ensure_ascii=False, separators=(',',':'), allow_nan=False).encode()
    js += b' ' * (-len(js)%4)
    return (struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(buf),len(js),b'JSON') +
            js + struct.pack('<I4s',len(buf),b'BIN\0') + buf)


def apply(path):
    changes = corrections(path)
    for filename in ('S17b-Live-1.0.vrm', 'S17b-Live.vrm'):
        target = Path(filename)
        target.write_bytes(patch(target.read_bytes(), changes))


if __name__ == '__main__':
    action, output = sys.argv[sys.argv.index('--')+1:]
    path = Path(output).resolve()
    if action == 'prepare' and path.suffix == '.blend' and not path.exists():
        prepare()
        bpy.ops.wm.save_as_mainfile(filepath=str(path))
    elif action == 'save' and path.suffix == '.npz':
        save(path)
    else:
        raise ValueError('Expected prepare <new.blend> or save <changes.npz>')
