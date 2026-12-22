"""Bake local garment correctives in mm on the evaluated S18 VRM 1.0 surface."""
import json
import struct
from pathlib import Path
import arm_psd
import glove
import elbow_psd
import hinge_fit
from portable import prepare as prepare_vrm

import numpy as np
from scipy.optimize import minimize
from scipy.sparse import csr_matrix, diags, eye
from scipy.spatial.transform import Rotation

AVATAR = Path(__file__).resolve().parents[2] / 'live/S18-Live-1.0.vrm'


def smooth(lo, hi, x):
    u = np.clip((x - lo) / (hi - lo), 0., 1.)
    return u * u * (3 - 2 * u)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-10)


def normals(v, faces):
    a, b, c = v[faces].transpose(1, 0, 2)
    out = np.zeros_like(v)
    np.add.at(out, faces.ravel(), np.repeat(np.cross(b-a, c-a), 3, 0))
    return unit(out)


class Rig:
    def __init__(self, path=AVATAR, *, rebake=False):
        raw = path.read_bytes()
        end = 20 + struct.unpack_from('<I', raw, 12)[0]
        self.doc = d = json.loads(raw[20:end])
        self.body = raw[end+8:]
        self.mesh = next(m for m in d['meshes'] if m['name']=='Suit')
        self.part = p = self.mesh['primitives'][0]

        # WEIGHTS_0 stores the fitted overlay as a standard sparse accessor.
        # Rebuild from the unchanged dense skin to avoid accumulating a fit.
        if rebake and self.mesh['extras'].get('shoulderFit'):
            raise ValueError('Re-export the base VRM before the full softbody bake.')
        if rebake:
            d['accessors'][p['attributes']['WEIGHTS_0']].pop('sparse', None)

        def read(i, n):
            acc = d['accessors'][i]

            def block(view, kind, count, size):
                offset = d['bufferViews'][view]['byteOffset']
                dtype = {5121:'u1', 5123:'<u2', 5125:'<u4', 5126:'<f4'}[kind]
                return np.frombuffer(self.body, dtype, count*size, offset).reshape(count, size)

            if 'sparse' in acc:
                sp = acc['sparse']
                a = (block(acc['bufferView'], acc['componentType'], acc['count'], n).copy()
                     if 'bufferView' in acc else np.zeros((acc['count'], n)))
                k = sp['indices']
                ids = block(k['bufferView'], k['componentType'], sp['count'], 1)
                a[ids.ravel()] = block(sp['values']['bufferView'], 5126, sp['count'], n)
                return a
            return block(acc['bufferView'], acc['componentType'], acc['count'], n)

        attrs = p['attributes']
        xyz = read(attrs['POSITION'], 3)
        # The same vertex can occur more than once at a UV/material boundary.
        pos, self.ids, back = np.unique(xyz, axis=0, return_index=True, return_inverse=True)
        self.back = back.ravel()
        self.rest = pos.astype(float)*1000
        self.base_normals = read(attrs['NORMAL'],3)[self.ids].astype(float)
        self.tri = self.back[read(p['indices'], 1).reshape(-1, 3)]
        self.j = read(attrs['JOINTS_0'], 4)[self.ids]
        self.w = read(attrs['WEIGHTS_0'], 4)[self.ids].astype(float)
        self.nodes = [d['nodes'][i] for i in d['skins'][0]['joints']]
        self.names = [n['name'] for n in self.nodes]
        self.parent = {child:i for i,n in enumerate(self.nodes) for child in n.get('children',[])}
        self.parent = {i:self.parent[k] for i,k in enumerate(d['skins'][0]['joints']) if k in self.parent}
        self.ib = read(d['skins'][0]['inverseBindMatrices'],16).astype(float).reshape(-1,4,4).transpose(0,2,1)
        self.ib[:,:3,3] *= 1000
        # The trunk sculpt also samples this skin before the first corrective.
        self.keys = {name:read(t['POSITION'],3)[self.ids]*1000
                     for name,t in zip(self.mesh['extras']['targetNames'],p['targets'])} if p.get('targets') else {}

    def joint_matrices(self, pose):
        world = []
        zero = np.zeros(3)
        for i, node in enumerate(self.nodes):
            angle = pose.get(node['name'], zero)
            c = node.get('extensions',{}).get('VRMC_node_constraint')
            if c:
                constraint = c['constraint']
                rot = constraint.get('rotation') or constraint['roll']
                source = pose.get(self.doc['nodes'][rot['source']]['name'],zero)
                angle = (arm_psd.roll_rotation(source,rot['weight']) if 'roll' in constraint
                         else np.asarray(source)*rot['weight'])
            m = np.eye(4)
            m[:3,:3] = Rotation.from_rotvec(angle).as_matrix()
            m[:3,3] = np.asarray(node['translation'])*1000
            world.append(world[self.parent[i]]@m if i else m)
        return (np.array(world)@self.ib)[:,:3,:]

    def skin(self, pose):
        return np.einsum('ij,ijkl->ikl',self.w,self.joint_matrices(pose)[self.j])

    def pose(self, pose, weights=None):
        m = self.skin(pose)
        xyz = self.rest.copy()
        for name, w in (weights or {}).items():
            xyz += self.keys[name]*w
        return np.einsum('ijk,ik->ij',m[:,:,:3],xyz)+m[:,:,3], m[:,:,:3]


def arm_pose(sign, down=1.303, forward=-.093, flex=.245, roll=0., rest=1., turn_offset=0.):
    side = 'left' if sign==1 else 'right'
    tilt = down+.075
    elevation = np.arccos(np.sin(tilt)*np.cos(forward))
    lift = .55*smooth(.5,2.8,elevation)
    limit = 1.415-.75*smooth(.7,1.4,tilt)-.72*smooth(.10,1.05,-tilt)
    turn = (limit-.53*smooth(.38,1.15,forward)*smooth(.05,1.1,tilt))*roll*smooth(.1,.68,flex)+turn_offset
    settle = .185*(1-smooth(.28,1.12,elevation))*(1-smooth(.035,.44,abs(turn)))
    shoulder = Rotation.from_euler('xyz',[0,-sign*.32*forward,sign*(lift-settle-.075)])
    upper = shoulder.inv()*Rotation.from_euler('xyz',[-turn,-sign*forward,-sign*tilt])
    fore = Rotation.from_euler('xyz',[0,-sign*flex,sign*.2*rest])
    return {side+'Shoulder':shoulder.as_rotvec(),side+'UpperArm':upper.as_rotvec(),
            side+'LowerArm':fore.as_rotvec()}


def pad_region(rig, mask, pose, depth, compliance, *, midplane=0):
    """One tetrahedron per surface triangle attached to its moving deep anchor.

    The outer face shares garment vertices with its neighbours. The fourth
    vertex follows the skeleton, rotated without the skinning shear. This
    reduced layer approximates compression, not full internal anatomy.
    """
    idx, f = np.unique(rig.tri[(mask[rig.tri]>0).all(1)],return_inverse=True)
    f = f.reshape(-1,3)
    full, matrix = rig.pose(pose)
    base, posed, skin = rig.rest[idx], full[idx], matrix[idx]
    a,b,c = base[f].transpose(1,0,2)
    nn = np.cross(b-a, c-a)
    area = np.linalg.norm(nn, axis=1)*.5
    normal = unit(nn)
    # Use the polar factor, not the collapsed blended normals, for the
    # orientation of the layer under the compressing garment.
    u,_,vh = np.linalg.svd(skin[f].mean(1))
    rotated = np.einsum('ijk,ik->ij',u@vh,normal)
    anchors = posed[f].mean(1) - depth*rotated
    rest = base[f] - (base[f].mean(1)-depth*normal)[:,None,:]
    inv = np.linalg.inv(rest)
    edges = np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]])
    i,j = np.vstack([edges,edges[:,::-1]]).T
    graph = csr_matrix((np.ones(len(i)),(i,j)),shape=(len(idx),)*2)
    lap = eye(len(idx))-diags(1/graph.sum(1).A1)@graph
    # Use an approximately uniform support density around each node.
    weights = area/np.median(area)
    stiffness = 1 / (.03+mask[idx,None])**2
    # A per-vertex compliance field lets firm landmarks follow the
    # skeleton while nearby soft pads are free to displace.
    stiff = np.minimum(60, stiffness) / (compliance if np.isscalar(compliance) else compliance[idx,None])
    # Keep the garment's centre line continuous. Let the facing sides slide
    # in depth under compression, with a taper into the shared crotch panel.
    x,y,z = base.T
    clearance = np.minimum(.07,np.abs(x)*.95)*smooth(885,823,y) if midplane else 0
    # A shallow anterior/posterior arc lets the two opposing surfaces
    # touch across a band rather than a straight, backlit slot.
    contact_x = (.46*np.cos((z+9)/19)*smooth(60,12,abs(z))
                 *smooth(708,750,y)*smooth(857,810,y)*smooth(40,12,abs(x)))
    side = np.sign(x)
    fixed = mask[idx]<.06

    def energy(vec):
        disp = vec.reshape(-1,3)
        current = posed+disp
        F = inv@(current[f]-anchors[:,None,:])
        a,b,c = F.transpose(1,0,2)
        cof = np.stack([np.cross(b,c),np.cross(c,a),np.cross(a,b)],axis=1)
        J = np.sum(cof[:,0]*a,axis=1)
        # Stable Neo-Hookean elastic energy + thin membrane smoothing.
        strain = J-1
        density = .5*((F*F).sum((1,2))-3)-strain+3*strain**2
        D = F+(6*strain-1)[:,None,None]*cof
        force = (inv.transpose(0,2,1)@D)*weights[:,None,None]
        grad = np.zeros_like(disp)
        np.add.at(grad, f.ravel(), force.reshape(-1,3))
        diff = lap@current
        val = weights@density + .5*np.sum(stiff*disp**2)+.09*np.sum(diff**2)
        grad += stiff*disp + .18*(lap.T@diff)
        if midplane:
            overlap = np.minimum(0,side*(current[:,0]-contact_x)-clearance)
            val += .5*midplane*(overlap@overlap)
            grad[:,0] += midplane*side*overlap
        grad[fixed] = 0
        return val,grad.ravel()

    sol = minimize(energy,np.zeros(base.size),jac=True,method='L-BFGS-B',
                   options={'maxiter':100,'maxcor':8,'ftol':1e-8})
    move = sol.x.reshape(-1,3)
    if midplane:
        remaining = np.maximum(0,clearance-side*(posed[:,0]+move[:,0]-contact_x))
        move[:,0] += side*remaining
    result = np.zeros_like(rig.rest)
    result[idx] = np.linalg.solve(skin,move[:,:,None])[:,:,0]
    return result


def hand_graph(rig):
    # Welded adjacency keeps the falloff continuous at glove UV seams.
    i,j = rig.tri.ravel(),rig.tri[:,[1,2,0]].ravel()
    graph = csr_matrix((np.ones(len(i)),(i,j)), shape=(len(rig.rest),)*2)
    return (diags(1/np.maximum(1,graph.sum(1).A1))@graph).tocsr()


def fit_gloves(rig, graph):
    """Move S18's phalanx hinges inside the padded glove, preserving rest shape."""
    if rig.mesh['extras'].get('gloveFit'):
        return
    # The exported rest axes are world aligned. Move the node and its
    # inverse bind together. The thumb's three raw names follow VRM 0.
    shift = np.zeros(len(rig.names))
    levels = ('Proximal','Intermediate','Distal')
    for i,name in enumerate(rig.names):
        for k,level in enumerate(levels):
            if name.endswith(level):
                target = (1411,1406,1405)[k] if 'Thumb' in name else (1411,1412,1412)[k]
                shift[i] = target+rig.ib[i,1,3]
                rig.ib[i,1,3] = -target
    for i in np.flatnonzero(shift):
        rig.nodes[i]['translation'][1] += float(shift[i]-shift[rig.parent[i]])*.001

    # Redistribute abrupt changes of influence along the webbing. Do
    # not diffuse through space between two closely spaced fingertips.
    u = abs(rig.rest[:,0])
    hand = u>659
    band = (smooth(679,702,u[hand])*smooth(817,775,u[hand]))[:,None]
    kernel = graph[hand][:,hand]
    weights = np.zeros((hand.sum(),len(rig.names)))
    np.add.at(weights,(np.arange(len(weights))[:,None],rig.j[hand]),rig.w[hand])
    for _ in range(11):
        weights += .66*band*(kernel@weights-weights)
    ids = np.argsort(-weights,axis=1)[:,:4]
    values = np.take_along_axis(weights,ids,axis=1)
    changed = band[:,0]>0
    rows = np.flatnonzero(hand)[changed]
    rig.j[rows] = ids[changed]
    rig.w[rows] = (values/values.sum(1,keepdims=True))[changed].astype('<f4')

    data = bytearray(rig.body)
    def block(key,dtype,n):
        acc = rig.doc['accessors'][key]
        view = rig.doc['bufferViews'][acc['bufferView']]
        return np.frombuffer(data,dtype,acc['count']*n,view['byteOffset']).reshape(-1,n)
    binds = block(rig.doc['skins'][0]['inverseBindMatrices'],'<f4',16)
    binds[shift!=0,13] = rig.ib[shift!=0,1,3]*.001
    attrs = rig.part['attributes']
    kind = rig.doc['accessors'][attrs['JOINTS_0']]['componentType']
    glove = np.isin(rig.back,rows)
    block(attrs['JOINTS_0'],{5121:'u1',5123:'<u2'}[kind],4)[glove] = rig.j[rig.back[glove]]
    block(attrs['WEIGHTS_0'],'<f4',4)[glove] = rig.w[rig.back[glove]]
    rig.body = bytes(data)
    rig.mesh['extras']['gloveFit'] = 1


def finger_shapes(rig, graph, side, sign):
    for digit in ('Index','Middle','Ring','Little','Thumb'):
        name = side+digit
        yield name+'Curl', glove.curl(rig,graph,name,sign)


def shapes(rig, sign):
    side = 'left' if sign==1 else 'right'
    x,y,z = rig.rest.T
    u = x*sign
    def key(label, joint, angle, mask, depth, compliance):
        pose = {side+joint:np.radians(angle)}
        return side+label, pad_region(rig,mask,pose,depth,compliance)
    knee = smooth(153,57,abs(y-542))*smooth(10,54,u)
    hip = smooth(176,75,abs(y-879))*smooth(-2,55,u)
    wrist = smooth(63,21,abs(u-667))*smooth(736,690,u)
    ankle = smooth(27,65,y)*smooth(179,102,y)*smooth(24,80,u)
    # Keep the boot rim, palm pads and collar seams outside the patches.
    shoulder = smooth(161,61,abs(u-200))*smooth(1260,1360,y)*smooth(1478,1432,y)
    yield key('KneeFlex','LowerLeg',[111,0,0],knee,28,12)
    yield key('HipFlex','UpperLeg',[-75,0,0],hip,31,9)
    yield key('HipOpen','UpperLeg',[0,0,sign*27],hip,31,7)
    yield key('ArmRaise','UpperArm',[0,0,sign*61],shoulder,28,7)
    yield key('WristFlex','Hand',[0,0,-sign*36],wrist,14,3)
    yield key('WristExtend','Hand',[0,0,sign*36],wrist,14,3)
    yield key('AnkleFlex','Foot',[-24,0,0],ankle,17,5)
    yield key('AnkleExtend','Foot',[32,0,0],ankle,17,5)


def centre_shapes(rig):
    x,y,z = rig.rest.T
    crotch = smooth(507,665,y)*smooth(942,838,y)*smooth(101,43,abs(x))
    pose = {'leftUpperLeg':[0,0,-.07],'rightUpperLeg':[0,0,.07]}
    yield 'ThighContact', pad_region(rig,crotch,pose,29,11,midplane=7)
    waist = smooth(906,1030,y)*smooth(1290,1150,y)*smooth(188,135,abs(x))
    collar = smooth(1358,1432,y)*smooth(1519,1468,y)*smooth(139,75,abs(x))
    for sign,label in [(1,'Forward'),(-1,'Back')]:
        pose = {k:[sign*.39*w,0,0] for k,w in [('spine',.32),('chest',.38),('upperChest',.30)]}
        yield 'Waist'+label,pad_region(rig,waist,pose,30,5)
        yield 'Neck'+label,pad_region(rig,collar,{'neck':[sign*.27,0,0]},18,3)
        tilt = {k:[0,0,sign*.4*w] for k,w in [('spine',.32),('chest',.38),('upperChest',.30)]}
        yield 'Waist'+('Left' if sign==1 else 'Right'), pad_region(rig,waist,tilt,30,5)


def knee_relief(rig, sign):
    """Posterior folds and patellar support in the knee's bisecting plane."""
    side = 'left' if sign == 1 else 'right'
    x,y,z = rig.rest.T
    h = y-542
    u = sign*x - (117-.08*h)
    mask = smooth(166,111,abs(h))*smooth(15,57,sign*x)
    def g(a, width):
        return np.exp(-(a/width)**2)
    back = smooth(20,-51,z)
    cap = smooth(31,75,z)*g(u,40)
    tendon = g(abs(u)-39-.065*h,18)
    # Shorten the hollow behind the knee. The paired hamstring tendons
    # flank the softer centre above the two heads of the calf.
    channel = h - 9 + .13*u
    fill = 12*g(channel,70)+6.5*tendon*g(channel,96)+5*g(h-65,52)
    crease = 2.6*g(channel,18)*g(u,31)
    front = 4.6*g(h-1,45) - 1.7*g(h+48,27)
    move = np.zeros_like(rig.rest)
    move[:,2] = cap*front - back*(fill-crease)
    move[:,1] = back*(3*np.tanh(channel/34)*g(channel,94) - 1.3*g(h-82,42))
    move[:,0] = sign*(5*g(h-10,40) + 4*g(h+93,54) - 2.5*g(h+40,25))*np.tanh(u/42)
    move[:,2] += back*(5*g(h+75,49) - 4*g(h+149,52))
    angle = np.radians(111)
    delta = Rotation.from_rotvec([angle/2,0,0]).apply(move*mask[:,None])
    m = rig.skin({side+'LowerLeg':[angle,0,0]})
    return np.linalg.solve(m[:,:,:3],delta[:,:,None])[:,:,0]


def knee_press(rig, sign):
    """Transient compression where the hamstrings meet the upper calf."""
    x,y,z = rig.rest.T
    h = y-542
    # In the bisector frame compress the two facing surfaces axially.
    # Keep a narrow free fold between them. At full flexion the base
    # elastic solve already brings them together, so release this field.
    band = smooth(10,60,sign*x)*smooth(14,-50,z)*smooth(206,153,abs(h))
    thigh = np.exp(-((h-85)/67)**2)*smooth(10,60,h)
    calf = np.exp(-((h+79)/56)**2)*smooth(-12,-65,h)
    motion = np.zeros_like(rig.rest)
    motion[:,1] = band*(-11*thigh + 2.5*calf)
    motion[:,2] = -band*(6*np.exp(-((h-15)/79)**2) + 2*thigh)
    angle = np.radians(90)
    side = 'left' if sign == 1 else 'right'
    delta = Rotation.from_rotvec([angle/2,0,0]).apply(motion)
    m = rig.skin({side+'LowerLeg':[angle,0,0]})
    return np.linalg.solve(m[:,:,:3],delta[:,:,None])[:,:,0]


def arm_relief(rig, sign):
    """Broad, oblique envelopes under the suit; forearm bends towards +Z."""
    x, y, z = rig.rest.T
    u = x*sign
    yy = (y-1415-.035*(u-310))/53
    zz = (z-4-.09*(u-310))/62
    radius = np.maximum(.4,np.hypot(yy,zz))
    lat,front = yy/radius,zz/radius
    def belly(center, length, angle, width):
        axis = np.radians(angle)
        radial = lat*np.sin(axis)+front*np.cos(axis)
        return np.exp(-((u-center)/length)**2-(1-radial)/(width*width))
    sleeve = smooth(208,272,u)*smooth(424,375,u)*smooth(1320,1360,y)
    # Long and lateral heads meet the flat distal triceps tendon.
    long = belly(296,81,202-.20*(u-290),.52)
    lateral = belly(330,62,133+.25*(u-315),.53)
    tendon = belly(387,37,174,.49)
    brachialis = belly(364,49,64-.16*(u-340),.37)
    bulge = 4.2*long+6.1*lateral-2.4*tendon+3.1*brachialis
    bulge += 3.6*belly(326,64,6-.17*(u-310),.57)
    # Transition below the deltoid, with a low intermuscular groove.
    bulge -= 2.35*belly(311,73,82,.26)+1.25*belly(259,29,32,.52)
    return sleeve[:,None]*np.column_stack([np.zeros_like(u),lat*bulge,front*bulge])


def fold_shear(coords, sign):
    """Let the two sides slide past each other during a tucked forward curl."""
    x,y,z = coords.T
    u,h,d = sign*x-216,y-1332,z+22
    window = smooth(54,24,abs(u))*smooth(58,28,abs(h))*smooth(60,30,abs(d))
    return sign*window*np.exp(-(u/25)**2-(h/24)**2-(d/34)**2)*np.tanh(h/10)


def refine_folds(rig, updates):
    """Relax crowded edge loops in the loaded pose, then undo the skin transform."""
    graph = hand_graph(rig)
    x,y,z = rig.rest.T

    def relax(pose, weights, band, steps):
        matrix = rig.skin(pose)
        xyz = rig.rest.copy()
        for key, amount in weights.items():
            xyz += amount*updates[key]
        posed = np.einsum('ijk,ik->ij',matrix[:,:,:3],xyz)+matrix[:,:,3]
        surface = posed.copy()
        for _ in range(steps):
            surface += band[:,None]*(graph@surface-surface)*.48
        return np.linalg.solve(matrix[:,:,:3],(surface-posed)[:,:,None])[:,:,0]

    for side,sign in [('left',1),('right',-1)]:
        # Round the common fold without closing the gap between calf and thigh.
        u = sign*x
        band = smooth(23,74,u)*smooth(96,32,abs(y-548))*smooth(10,-40,z)
        press = side+'KneePress'
        a = np.radians(103)
        delta = relax({side+'LowerLeg':[a,0,0]},
                      {side+'KneeFlex':smooth(0,1.937,a),press:1.},band,16)
        # Keep the calf and hamstring bellies full as the crease rolls
        # towards the back of the knee. Work in the hinge bisector.
        h = y-542
        radius = np.exp(-((abs(h)-76)/46)**2)*smooth(15,57,abs(h))
        pad = radius*smooth(10,-50,z)*smooth(150,104,abs(h))*smooth(25,65,u)
        volume = np.zeros_like(delta)
        volume[:,1] = -np.sign(h)*pad*3.7
        volume[:,2] = -pad*2.6
        turn = Rotation.from_rotvec([a/2,0,0])
        matrix = rig.skin({side+'LowerLeg':[a,0,0]})
        updates[press] += delta+np.linalg.solve(matrix[:,:,:3],turn.apply(volume)[:,:,None])[:,:,0]

        # Fold just behind the pectoral insertion during a tucked forward curl.
        pose = arm_pose(sign,1.02,.52,1.75,rest=0,turn_offset=1.23)
        weights = {side+'Sleeve'+k:v for k,v in arm_psd.blend([1.02,.52,1.23,1.75]).items()}
        weights['ArmContours'] = 1.
        band = smooth(55,17,abs(u-212))*smooth(70,23,abs(y-1335))*smooth(60,23,abs(z+38))
        # Leave clearance under full forward reach with internal roll.
        fold = 1.18*relax(pose,weights,band,10)
        fold[:,0] += 3.5*fold_shear(rig.rest,sign)
        updates[side+'AxillaFold'] = fold


def store_view(doc, data, array):
    doc['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=array.nbytes))
    data.extend(array.tobytes())
    data.extend(bytes(-len(data)%4))
    return len(doc['bufferViews'])-1


def append_shape(doc, data, mesh, name, delta, dn):
    """Append matched sparse position and normal deltas in glTF vertex order."""
    def sparse(values, position):
        arr = values.astype('<f4')
        ids = np.flatnonzero(np.any(arr!=0,1))
        if not len(ids) or not np.isfinite(arr).all() or ids[-1]>=65536:
            raise ValueError('Invalid corrective data')
        sp = dict(count=len(ids),indices=dict(bufferView=store_view(doc,data,ids.astype('<u2')),componentType=5123),
                  values=dict(bufferView=store_view(doc,data,arr[ids])))
        acc = dict(componentType=5126,count=len(arr),type='VEC3',sparse=sp)
        if position:
            acc.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
        doc['accessors'].append(acc)
        return len(doc['accessors'])-1

    primitive = mesh['primitives'][0]
    primitive.setdefault('targets',[]).append(dict(POSITION=sparse(delta/1000,True),NORMAL=sparse(dn,False)))
    mesh.setdefault('weights',[]).append(float(name=='ArmContours'))
    mesh.setdefault('extras',{}).setdefault('targetNames',[]).append(name)


def write_shapes(rig, updates, path, *, pressure_only=False):
    """Replace our own trailing block only. Keep all existing skin and face data."""
    doc,mesh,part = rig.doc,rig.mesh,rig.part
    extra = mesh['extras']
    # Keep hand-fitted shoulders and glove weights when rebaking only
    # the pressure field. It is always the last part of the flex block.
    layer = 'axillaBake' if pressure_only else 'flexBake'
    if not pressure_only:
        extra.pop('axillaBake',None)
    old = extra.pop(layer, None)
    if old:
        assert len(part['targets'])==old['end'] and len(doc['accessors'])==old['endAccessor']
        del part['targets'][old['start']:]
        del mesh['weights'][old['start']:]
        del extra['targetNames'][old['start']:]
        del doc['accessors'][old['accessors']:]
        del doc['bufferViews'][old['views']:]
    data = bytearray(rig.body[:old['bytes']] if old else rig.body)
    block = dict(start=len(part['targets']),accessors=len(doc['accessors']),
                 views=len(doc['bufferViews']),bytes=len(data))
    normal_fields = {}
    rest_normals = normals(rig.rest,rig.tri)
    for name,change in updates.items():
        # Preserve micron-scale displacements at contact. Restrict the other
        # deltas and normals to moving islands, including a one-ring halo.
        if 'Contact' not in name and 'Press' not in name:
            change[np.linalg.norm(change,axis=1)<.035] = 0
        reference = rig.rest
        if name.endswith('ArmContact'):
            reference = reference + rig.keys[name.replace('ArmContact','Axilla')]
        if name.endswith('AxillaPress'):
            from axillary import compression
            side = name.removesuffix('AxillaPress')
            reference = reference + rig.keys['ArmContours'] + compression(1.36)*(
                rig.keys[side+'Axilla']+rig.keys[side+'ArmContact'])
        base = rest_normals if reference is rig.rest else normals(reference,rig.tri)
        normal_fields[name] = normals(reference+change,rig.tri)-base
    if 'leftSleeveLift' in updates:
        elbow_psd.fit_normals(rig,updates,normal_fields,hand_graph(rig),normals)
        arm_psd.fit_normals(rig,updates,normal_fields,hand_graph(rig),arm_pose,normals)
    if 'leftElbowFlex' in updates:
        fitted = hinge_fit.fit(rig,updates,normal_fields,hand_graph(rig))
        fitted = fitted[rig.back].astype('<f4')
        changed = np.flatnonzero(np.any(fitted != rig.w[rig.back].astype('<f4'),axis=1))
        assert changed.size and changed[-1]<65536
        acc = doc['accessors'][part['attributes']['WEIGHTS_0']]
        acc['sparse'] = dict(count=len(changed),
                             indices=dict(bufferView=store_view(doc,data,changed.astype('<u2')),componentType=5123),
                             values=dict(bufferView=store_view(doc,data,fitted[changed])))

    for name,change in updates.items():
        append_shape(doc,data,mesh,name,change[rig.back],normal_fields[name][rig.back])
    block.update(end=len(part['targets']),endAccessor=len(doc['accessors']))
    extra[layer] = block
    if pressure_only:
        extra['flexBake'].update(end=block['end'],endAccessor=block['endAccessor'])
    write_vrm(doc,prepare_vrm(doc,data),path)


def write_vrm(doc, data, path):
    doc['buffers'][0]['byteLength'] = len(data)
    encoded = json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
    encoded += b' '*(-len(encoded)%4)
    head = struct.pack('<4sIII4s',b'glTF',2,28+len(encoded)+len(data),len(encoded),b'JSON')
    result = head+encoded+struct.pack('<I4s',len(data),b'BIN\0')+data
    path.write_bytes(result)


def bake(rig, pressure):
    graph = hand_graph(rig)
    fit_gloves(rig,graph)
    glove.apply_sculpt(rig,False,normals)
    updates = dict(pressure)
    contours = arm_relief(rig,1)+arm_relief(rig,-1)
    # Keep the proximal inward-facing patch unchanged where it touches the ribs.
    x,y,z = rig.rest.T
    contours *= (1-smooth(1410,1360,y)*smooth(372,306,abs(x)))[:,None]
    # Ease the extensor ridge into the epicondyles.
    ridge = np.exp(-((abs(x)-443)/64)**2)*smooth(1425,1478,y)
    contours[:,1] -= 5.2*ridge
    updates['ArmContours'] = contours
    for side, sign in [('left',1),('right',-1)]:
        updates.update(shapes(rig,sign))
        updates.update(finger_shapes(rig,graph,side,sign))
        updates[side+'KneeFlex'] += knee_relief(rig,sign)
        updates[side+'KneePress'] = knee_press(rig,sign)
    elbow_psd.bake(rig,updates,graph)
    updates.update(centre_shapes(rig))
    arm_psd.bake_arms(rig,updates,graph,arm_pose)
    refine_folds(rig,updates)
    return updates


def refresh_arm_contact(rig):
    """Recompute the resting contact in its existing sparse slots.

    These two keys precede the hand-fitted arm and glove data. Rebuilding
    the whole flex block would replace that work. Refuse a wider patch
    instead of silently dropping vertices outside the saved support.
    """
    from axillary import axillary_contact
    data = bytearray(rig.body)
    for name, delta in axillary_contact(rig).items():
        target = rig.part['targets'][rig.mesh['extras']['targetNames'].index(name)]
        base = rig.rest + rig.keys[name.replace('ArmContact','Axilla')]
        dn = normals(base+delta,rig.tri)-normals(base,rig.tri)
        for field,values in [('POSITION',delta/1000),('NORMAL',dn)]:
            acc = rig.doc['accessors'][target[field]]
            sp = acc['sparse']
            if sp['indices']['componentType']!=5123 or 'bufferView' in acc:
                raise ValueError('Expected a sparse S18 arm corrective')
            def offset(block):
                return rig.doc['bufferViews'][block['bufferView']]['byteOffset']+block.get('byteOffset',0)
            ids = np.frombuffer(data,'<u2',sp['count'],offset(sp['indices']))
            dst = np.frombuffer(data,'<f4',3*sp['count'],offset(sp['values'])).reshape(-1,3)
            full = values[rig.back].astype('<f4')
            dst[:] = full[ids]
            full[ids] = 0
            if not np.isfinite(dst).all() or np.any(full):
                raise ValueError(f'{name} {field} requires a full contact bake')
            if field=='POSITION':
                acc.update(min=dst.min(0).tolist(),max=dst.max(0).tolist())
        rig.keys[name] = (delta/1000).astype('<f4')*1000
    rig.body = data


def bake_axilla(path, *, refresh=False):
    from axillary import axillary_press
    rig = Rig(path)
    if rig.mesh['extras'].get('shoulderFit'):
        raise ValueError('Rebake on the source VRM, then run shoulder_fit.py.')
    if refresh:
        refresh_arm_contact(rig)
    write_shapes(rig,axillary_press(rig),path,pressure_only=True)


if __name__=='__main__':
    import sys
    from axillary import axillary_contact
    if sys.argv[1:2]==['--axilla-only']:
        if len(sys.argv)>3:
            sys.exit('Usage: softbody.py --axilla-only [source.vrm]')
        bake_axilla(Path(sys.argv[2]) if len(sys.argv)==3 else AVATAR,refresh=True)
        sys.exit(0)
    model = Rig(rebake=True)
    # The compatibility export shares the same pivots and glove weights.
    # Avoid adding pose-driven morphs that VRM 0.x players do not drive.
    path = AVATAR.with_name('S18-Live.vrm')
    compat = Rig(path)
    if not compat.mesh['extras'].get('handSculpt'):
        fit_gloves(compat, hand_graph(compat))
        glove.apply_sculpt(compat,True,normals)
        write_vrm(compat.doc,compat.body,path)
    arm_psd.add_twists(model)
    write_shapes(model,bake(model,axillary_contact(model)),AVATAR)
    bake_axilla(AVATAR)
