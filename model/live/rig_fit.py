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


def sleeve_weights(weights, v, names):
    x, y, z = v.T
    for side, _ in SIDES:
        u = x if side == 'left' else -x
        upper, helper, lower = [names.index(side+key) for key in
                                ('UpperArm','ElbowSupport','LowerArm')]
        # Wrap the olecranon over the half-angle support. Keep the
        # independently bound flexor surface clear of the inner fold.
        mask = smooth(u,333,396)*smooth(u,562,495)*smooth(z,29,-35)
        mask *= smooth(abs(y-1407),62,6)
        rise = .5+.5*np.tanh((u-410)/25)
        fall = .5+.5*np.tanh((u-483)/24)
        for index, value in [(upper,1-rise),(helper,rise-fall),(lower,fall)]:
            weights[:,index] += mask*(value-weights[:,index])
        # Keep the arm and its helper on both sides of the axilla.
        # Otherwise 4-weight truncation alternately drops the support
        # or a trunk group at adjacent vertices, creasing the sleeve.
        trunk = names.index('upperChest')
        clav = names.index(side+'Shoulder')
        support = names.index(side+'ShoulderSupport')
        area = smooth(u,83,145)*smooth(y,1140,1235)*smooth(u,372,305)
        for key in ('spine','chest'):
            idx = names.index(key)
            transfer = weights[:,idx]*area
            weights[:,trunk] += transfer
            weights[:,idx] -= transfer
        # Smooth approximation to min, avoiding a crease where the two
        # source weights meet. Preserve the first-order swing angle.
        a = weights[:,upper]
        b = weights[:,support]
        c = weights[:,clav]
        t = weights[:,trunk]
        amount = SUPPORT['ShoulderSupport'][1]
        prox, distal = (c+t)/(1-amount), a/amount
        share = area*.86*prox*distal/np.cbrt(prox**3+distal**3+1e-9)
        a -= amount*share
        b += share
        ratio = (1-amount)*share/np.maximum(1e-6,c+t)
        c *= 1.-ratio
        t *= 1.-ratio


def fit_elbows(rig, suit, names, groups, weights, cage):
    """Bake Blender's pose corrections to portable skin weights on the cage."""
    from scipy.optimize import nnls
    from mathutils import Quaternion
    sub = next(m for m in suit.modifiers if m.type=='SUBSURF')
    sub.show_viewport = False
    arm = suit.modifiers.new('Elbow samples', 'ARMATURE')
    arm.object = rig
    corr = suit.modifiers.new('Sleeve correction', 'CORRECTIVE_SMOOTH')
    corr.smooth_type = 'LENGTH_WEIGHTED'
    corr.iterations = 6
    corr.factor = .55
    points = np.empty((len(cage), 3), dtype='f')
    # Use Blender axes and millimetres throughout the least-squares fit.
    rest = cage[:, [0, 2, 1]] * [1, -1, 1]
    # Use a firmer target only at the bony landmark. A full DQ bend
    # on the flexor side balloons the sleeve and closes the crease.
    tip = np.hypot(abs(cage[:,0])-452, cage[:,1]-1407)
    volume_mix = (.18+.82*smooth(tip,48,6))[:,None]
    targets, frames = [], []
    for angle in np.deg2rad([45, 80, 105, 124]):
        for side, _ in SIDES:
            bone = rig.pose.bones[side+'LowerArm']
            bone.rotation_quaternion = Quaternion((0, 0, 1), -angle if side == 'left' else angle)
        samples = []
        for volume in (False, True):
            arm.use_deform_preserve_volume = volume
            graph = bpy.context.evaluated_depsgraph_get()
            suit.evaluated_get(graph).data.vertices.foreach_get('co', points.ravel())
            samples.append(points.copy()*1000)
        targets.append(samples[0]+volume_mix*(samples[1]-samples[0]))
        frames.append({b.name: np.array(b.matrix @ b.bone.matrix_local.inverted())
                       for b in rig.pose.bones if 'Arm' in b.name or 'Elbow' in b.name})
    targets = np.asarray(targets)
    suit.modifiers.remove(corr)
    suit.modifiers.remove(arm)
    sub.show_viewport = True
    for side, _ in SIDES:
        bone = rig.pose.bones[side+'LowerArm']
        bone.rotation_quaternion.identity()
        keys = [side+k for k in ('UpperArm','ElbowSupport','LowerArm')]
        cols = [names.index(k) for k in keys]
        transforms = np.array([[f[k][:3] for k in keys] for f in frames])
        dist = abs(cage[:,0]-bone.head.x*1000)
        for i in np.flatnonzero(dist<116):
            # Solve on the same three bones in every pose. A weak prior keeps
            # ambiguous points near the hinge from changing groups abruptly.
            basis = transforms @ np.r_[rest[i], 1000]
            basis -= rest[i]
            rhs = targets[:, i]-rest[i]
            prior = weights[i,cols]
            matrix = np.vstack([basis.transpose(0,2,1).reshape(-1,3), np.eye(3)*18, [500]*3])
            w, _ = nnls(matrix, np.r_[rhs.ravel(), prior*18, 500])
            blend = smooth(dist[i],116,68)*smooth(cage[i,2],50,-16)
            solved = prior+blend*(w/w.sum()-prior)
            for k, value in zip(cols, solved):
                groups[k].add([int(i)], float(value), 'REPLACE')


def merge(j, w, source, fade, mesh, cage, names):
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
    # Spread compression into the side of the chest and the deltoid.
    x, y, _ = cage.T
    shoulder = smooth(abs(x),95,158)*smooth(abs(x),335,255)*smooth(y,1180,1250)*smooth(y,1470,1380)
    for _ in range(3):
        weights += (.54*shoulder[:,None])*((graph@weights)/count-weights)
    sleeve_weights(weights, cage, names)
    return weights


def top_four(weights):
    rows = np.arange(len(weights))[:,None]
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
        x, y, z = body['v'].T
        for side_id, (side, _) in enumerate(SIDES):
            u = x if side=='left' else -x
            upper, lower = index[side+'UpperArm'], index[side+'LowerArm']
            # Widen the swing transition across the axilla. Without the
            # shoulder helper, the inside of the sleeve clips the chest.
            bias = (.36*smooth(u,285,164)*smooth(y,1450,1340)-.16)*smooth(u,395,310)
            shift = folded[:,upper]*bias
            folded *= (1-shift[:,None])
            folded[:,upper] += shift
            # The legacy player only has a two-bone hinge. Distribute the
            # inside fold over more loops, keeping the tip with the ulna.
            mix = smooth(abs(u-452),146,75)
            back = smooth(z,26,-34)
            front = smooth(z,12,47)
            fore = folded[:,lower]
            target = smooth(u,297,607)
            helper = 59+side_id*len(SUPPORT)+list(SUPPORT).index('ElbowSupport')
            tip = np.sum(weights*(joints==helper),axis=1)
            shift = mix*(front*(target-fore)+back*.28*tip)
            shift = np.clip(shift,-fore,folded[:,upper])
            folded[:,upper] -= shift
            folded[:,lower] += shift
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
    weights = merge(cage['joints'],cage['weights'],src,fade,suit.data,cage['v'],names)
    ids, w = top_four(weights)
    groups = [suit.vertex_groups.new(name=str(n)) for n in names]
    assert all(g.name in rig.data.bones for g in groups)
    for i, (js, ws) in enumerate(zip(ids,w)):
        for j, val in zip(js,ws):
            if val: groups[j].add([i],float(val),'REPLACE')
    fit_elbows(rig, suit, names, groups, weights, cage['v'])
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
    for name in ('S17b-Live-1.0.vrm','S17b-Live.vrm'):
        write_vrm(Path(name),top,val)
    suit['source'] = 'HM08 • MPFB Rigify joint weights • S16 garment'
