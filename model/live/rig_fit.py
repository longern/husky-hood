"""Transfer MPFB's HM08 Rigify groups to the S16 suit in Blender and VRM 1.0.

Each support is a sibling of its source. Their local rest axes match, so
slerp(identity, source, influence) works in either rig's coordinate system.
"""
import json
from pathlib import Path
import struct

import bpy
import numpy as np

from hm_fit import load_human, smooth

SIDES = [('left', 'L'), ('right', 'R')]
# VRM has no general transform / scale drivers. Retain two distinct
# influences at the front and back of the hip under the same pivot.
SUPPORT = {
    'ShoulderSupport': ('UpperArm', .47),
    'ElbowSupport': ('LowerArm', .5),
    'HipSupport': ('UpperLeg', .48),
    'HipFrontSupport': ('UpperLeg', .69),
    'KneeSupport': ('LowerLeg', .5),
}
# mm in glTF space. The thicker sleeve needs extra room on the flexor side.
PIVOT = {'UpperArm': (19,-25,0), 'LowerArm': (0,0,23),
         'UpperLeg': (0,-17,22), 'LowerLeg': (0,0,-27)}


def shifts(side):
    for key, (dx, dy, dz) in PIVOT.items():
        yield key, np.array([dx if side=='left' else -dx,dy,dz])*.001


def template(cage, names):
    # HM08 vertices keep their source order up to the wrist / neck / ankle
    # extensions. Never assign a nearest neighbour across a web or seam.
    ids = load_human(indices_only=True)
    src = np.load(Path(__file__).with_name('mpfb-hm08.npz'))
    columns = {name: i for i, name in enumerate(names)}
    weights = np.zeros((len(cage), len(names)), dtype='f')
    mapping = dict(zip(['spine', 'spine.001', 'spine.002', 'spine.003'],
                       ['hips', 'spine', 'chest', 'upperChest']))
    for side, suffix in SIDES:
        local = {'shoulder':'Shoulder', 'upper_arm':'UpperArm', 'forearm':'LowerArm',
                 'thigh':'UpperLeg', 'shin':'LowerLeg',
                 'DEF-shoulder-helper':'ShoulderSupport', 'DEF-elbow-helper':'ElbowSupport',
                 'DEF-pelvis-helper':'HipSupport', 'DEF-pelvis-helper.front':'HipFrontSupport',
                 'DEF-knee-helper':'KneeSupport'}
        for key, dest in local.items():
            mapping[key+'.'+suffix] = side+dest
            if key in ('upper_arm','forearm','thigh','shin'):
                mapping['DEF-'+key+'.'+suffix+'.001'] = side+dest
        mapping['pelvis.'+suffix] = 'hips'
        mapping['breast.'+suffix] = 'upperChest'
    for key, dest in mapping.items():
        data = src[key]
        values = np.zeros(20000, dtype='f')
        values[data[:, 0].astype(int)] = data[:, 1]
        weights[:len(ids), columns[dest]] += values[ids]
    x, y, z = cage.T
    # Blend back to the authored collar, trunk, boots and glove weights.
    arm = smooth(abs(x), 74, 180)*smooth(y,1160,1330)*smooth(abs(x),645,540)
    arm *= 1 - smooth(y,1440,1500)*smooth(abs(x),175,78)
    leg = smooth(y,225,367)*smooth(y,1070,962)
    arm *= .43+.51*smooth(abs(x),242,382)
    leg *= .35+.22*smooth(y,772,589)
    total = weights.sum(1)
    fade = np.maximum(arm, leg) * smooth(total, .40, .96)
    weights /= np.maximum(total[:, None], 1e-7)
    return weights, fade


def merge(j, w, source, fade, mesh):
    rows = np.arange(len(j))[:, None]
    weights = source * fade[:, None]
    np.add.at(weights, (rows, j), w*(1-fade[:, None]))
    # Diffuse on connected garment loops. A Euclidean blur here would
    # transfer influence between opposed surfaces in the groin and armpit.
    from scipy.sparse import csr_matrix
    edges = np.empty(len(mesh.edges)*2, dtype='i')
    mesh.edges.foreach_get('vertices',edges)
    first, second = edges.reshape(-1,2).T
    graph = csr_matrix((np.ones(len(first),'f'), (first, second)), shape=(len(j),len(j)))
    graph = graph+graph.T
    count = np.maximum(1,np.asarray(graph.sum(axis=1)))
    alpha = .62*smooth(fade,.0,.3)[:,None]
    for _ in range(4):
        weights += alpha*((graph@weights)/count-weights)
    ids = np.argsort(-weights, axis=1, kind='stable')[:, :4]
    val = weights[rows, ids]
    val[val < 1e-6] = 0
    ids[val == 0] = 0
    assert val.sum(1).min() > .6
    return ids, val/val.sum(1, keepdims=True)


def add_supports(rig):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    edit = rig.data.edit_bones
    for side, _ in SIDES:
        for key, offset in shifts(side):
            joint = edit[side+key]
            joint.use_connect = False
            joint.head.x += offset[0]
            joint.head.z += offset[1]
            joint.head.y -= offset[2]
            if key != 'UpperLeg':
                joint.parent.tail = joint.head
        for key, (source, _) in SUPPORT.items():
            base = edit[side+source]
            helper = edit.new(side+key)
            helper.head = base.head
            helper.tail = base.head + .24*(base.tail-base.head)
            helper.roll = base.roll
            helper.parent = base.parent
    bpy.ops.object.mode_set(mode='OBJECT')
    for side, _ in SIDES:
        for key, (source, influence) in SUPPORT.items():
            helper = rig.pose.bones[side+key]
            c = helper.constraints.new('COPY_ROTATION')
            c.target, c.subtarget = rig, side+source
            c.target_space = c.owner_space = 'LOCAL'
            c.influence = influence
            c.name = 'Joint support'


def suit_indices(body):
    faces = body['f'][~body['sole']]
    ids, order = np.unique(faces, return_inverse=True)
    uv = body['uv'][~body['sole']].reshape(-1,2)
    # Mirror grain.unwrap's UV seam split, including copies at islands.
    keys = np.unique(np.c_[order.ravel(), uv.round(7)],axis=0)
    return ids[keys[:,0].astype(int)]


def write_vrm(path, joints, weights):
    raw = path.with_suffix('.base').read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    d = json.loads(raw[20:20+size])
    data = bytearray(raw[28+size:])
    nodes, skin = d['nodes'], d['skins'][0]
    assert len(skin['joints']) == 59
    index = {n['name']: i for i,n in enumerate(nodes)}
    parent = {c:i for i,n in enumerate(nodes) for c in n.get('children', [])}
    def array(i, dtype, width):
        a = d['accessors'][i]
        b = d['bufferViews'][a['bufferView']]
        return np.frombuffer(data, dtype, a['count']*width,
                             b['byteOffset']+a.get('byteOffset',0)).reshape(-1,width)
    attrs = next(m for m in d['meshes'] if m['name']=='Suit')['primitives'][0]['attributes']
    skin_j = array(attrs['JOINTS_0'], 'u1', 4)
    skin_w = array(attrs['WEIGHTS_0'], '<f4', 4)
    body = np.load('body.npz')
    vid = suit_indices(body)
    assert len(vid)==len(skin_j)
    mask = weights[vid].sum(1) > 0
    modern = 'VRMC_vrm' in d['extensions']
    if not modern:
        # VRM 0.x players do not support node constraints. Project each
        # helper back onto its two source bones before limiting influences.
        projection = np.eye(59+2*len(SUPPORT),59,dtype='f')
        row = 59
        for side, _ in SIDES:
            for source, amount in SUPPORT.values():
                i = index[side+source]
                projection[row,i] = amount
                projection[row,parent[i]] = 1-amount
                row += 1
        folded = np.einsum('ijk,ij->ik', projection[joints], weights)
        joints = np.argsort(-folded,axis=1,kind='stable')[:,:4]
        weights = np.take_along_axis(folded,joints,axis=1)
        weights /= np.maximum(weights.sum(1,keepdims=True),1e-7)
        joints[weights==0] = 0
    skin_j[mask] = joints[vid[mask]]
    skin_w[mask] = weights[vid[mask]]
    ib = skin['inverseBindMatrices']
    mats = list(array(ib, '<f4', 16).copy())
    for side, _ in SIDES:
        for key, offset in shifts(side):
            if not modern:
                offset *= [-1,1,-1]
            i = index[side+key]
            nodes[i]['translation'] = (nodes[i]['translation']+offset).tolist()
            for child in nodes[i]['children']:
                nodes[child]['translation'] = (nodes[child]['translation']-offset).tolist()
            mats[i][12:15] -= offset
        if not modern:
            continue
        for key, (source, amount) in SUPPORT.items():
            i = index[side+source]
            nodes[parent[i]]['children'].append(len(nodes))
            skin['joints'].append(len(nodes))
            nodes.append(dict(name=side+key, translation=nodes[i]['translation'],
                extensions={'VRMC_node_constraint':{'specVersion':'1.0',
                    'constraint':{'rotation':{'source':i,'weight':amount}}}}))
            mats.append(mats[i])
    a = d['accessors'][ib]
    view = d['bufferViews'][a['bufferView']]
    mat = np.asarray(mats,dtype='<f4').tobytes()
    a['count'] = len(mats)
    view.update(byteOffset=len(data),byteLength=len(mat))
    if modern:
        d['extensionsUsed'].append('VRMC_node_constraint')
    buf = bytes(data)+mat
    d['buffers'][0]['byteLength'] = len(buf)
    js = json.dumps(d,ensure_ascii=False,separators=(',',':')).encode()
    js += b' '*(-len(js)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(buf),len(js),b'JSON')
                     + js + struct.pack('<I4s',len(buf),b'BIN\0') + buf)


def bind(rig, suit, cage):
    names = list(cage['names'])+[side+k for side,_ in SIDES for k in SUPPORT]
    add_supports(rig)
    bpy.context.view_layer.objects.active = suit
    src, fade = template(cage['v'], names)
    ids, w = merge(cage['joints'],cage['weights'],src,fade,suit.data)
    groups = [suit.vertex_groups.new(name=str(n)) for n in names]
    assert all(g.name in rig.data.bones for g in groups)
    for i, (js, ws) in enumerate(zip(ids,w)):
        for j, val in zip(js,ws):
            if val: groups[j].add([i],float(val),'REPLACE')
    # Blender interpolates groups through the same subdivision as the suit.
    # Retain the original dense weights outside the transferred regions.
    mask = suit.vertex_groups.new(name='MPFB coverage')
    mask.add(np.flatnonzero(fade>0).tolist(),1.,'REPLACE')
    bpy.context.view_layer.update()
    ev = suit.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = ev.to_mesh()
    full = np.zeros((len(mesh.vertices),len(names)), dtype='f')
    for v in mesh.vertices:
        if any(item.group==mask.index and item.weight>0 for item in v.groups):
            for item in v.groups:
                if groups[0].index <= item.group < mask.index:
                    full[v.index,item.group-groups[0].index] = item.weight
    ev.to_mesh_clear()
    suit.vertex_groups.remove(mask)
    top = np.argsort(-full,axis=1,kind='stable')[:,:4]
    val = np.take_along_axis(full,top,axis=1)
    val[val<1e-6] = 0
    top[val==0] = 0
    val /= np.maximum(val.sum(1,keepdims=True),1e-7)
    for name in ('S16-Live-1.0.vrm','S16-Live.vrm'):
        write_vrm(Path(name),top,val)
    suit['source'] = 'HM08 • MPFB Rigify joint weights • S16 garment'
