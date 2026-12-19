"""S18 arm roll constraints and pose-space sleeve volume bake. Units are mm."""
import json
import elbow_psd
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation

CONFIG = json.loads(Path(__file__).with_name('arm-poses.json').read_text())
# Each centre uses the same signed angles as poseArm, in radians:
# downward swing, forward reach, axial turn, elbow bend.
POSES = CONFIG['poses']
RADIUS = np.asarray(CONFIG['radius'])
TWIST = .245


def ramp(low, high, x):
    t = np.clip((x-low)/(high-low), 0., 1.)
    return t*t*(3.-2.*t)


def twist_share(u, height):
    # The half-angle support stays on the body side of the axillary fold.
    # Transfer its distal influence to a child carrying additional X roll.
    return ramp(213., 268., u)*ramp(1386., 1424., height)


def add_twists(rig):
    """Extend a freshly dressed VRM 1.0 skin without changing its humanoid map."""
    if 'leftForearmTwist3' in rig.names:
        return
    doc = rig.doc
    skin = doc['skins'][0]
    body = bytearray(rig.body)
    assert 'VRMC_vrm' in doc.get('extensions', {})

    def roll_bone(name, source, parent, pivot, fraction):
        bone = dict(name=name, translation=(rig.ib[parent,:3,3]*.001-rig.ib[pivot,:3,3]*.001).tolist(),
                    extensions={'VRMC_node_constraint': {'specVersion':'1.0', 'constraint':{
                        'roll': {'source':skin['joints'][source], 'rollAxis':'X', 'weight':fraction}}}})
        new = len(rig.names)
        rig.nodes[parent].setdefault('children', []).append(len(doc['nodes']))
        skin['joints'].append(len(doc['nodes']))
        doc['nodes'].append(bone)
        rig.parent[new] = parent
        rig.nodes.append(bone)
        rig.names.append(name)
        rig.ib = np.concatenate([rig.ib,rig.ib[pivot:pivot+1]])
        return new

    def distribute(rows, groups, weights):
        order = np.argsort(-weights,axis=1,kind='stable')[:,:4]
        v = np.take_along_axis(weights,order,axis=1)
        rig.j[rows] = np.take_along_axis(groups,order,axis=1)
        rig.w[rows] = (v/v.sum(1,keepdims=True)).astype('<f4')

    for side, sign in [('left', 1), ('right', -1)]:
        if side+'UpperArmTwist' in rig.names:
            continue
        src = rig.names.index(side+'UpperArm')
        parent = rig.names.index(side+'ShoulderSupport')
        new = roll_bone(side+'UpperArmTwist',src,parent,parent,TWIST)
        share = twist_share(sign*rig.rest[:,0],rig.rest[:,1])
        rows, col = np.where((rig.j == parent) & (share[:,None] > 0))
        amount = rig.w[rows,col]*share[rows]
        groups = np.column_stack([rig.j[rows],np.full(len(rows),new)])
        weights = np.column_stack([rig.w[rows],amount])
        weights[np.arange(len(rows)),col] -= amount
        distribute(rows,groups,weights)

    # Share pronation down the radius without transferring wrist flexion.
    # The helpers are siblings of the hand, with the same rest pivot.
    for side, sign in [('left', 1), ('right', -1)]:
        hand = rig.names.index(side+'Hand')
        fore = rig.names.index(side+'LowerArm')
        bones = [fore]+[roll_bone(side+'ForearmTwist'+str(i),hand,fore,hand,i/3)
                        for i in range(1,4)]
        u = sign*rig.rest[:,0]
        rows,col = np.where((rig.j==fore) & (rig.w>0) & (u[:,None]>486))
        angle = 3*ramp(486.,659.,u[rows])
        weights = rig.w[rows].copy()
        amount = weights[np.arange(len(rows)),col]
        weights[np.arange(len(rows)),col] = 0
        # Quadratic B-spline weights keep the radial derivative smooth
        # at the intermediate rolls, including the fully turned wrist.
        d = abs(angle[:,None]-np.arange(4))
        ratios = np.where(d<.5,.75-d*d,.5*np.maximum(1.5-d,0)**2)
        ratios[:,0] += .5*np.maximum(.5-angle,0)**2
        ratios[:,3] += .5*np.maximum(angle-2.5,0)**2
        distribute(rows,np.column_stack([rig.j[rows],np.broadcast_to(bones,weights.shape)]),
                   np.column_stack([weights,amount[:,None]*ratios]))

    # The two sides of the gusset are only fractions of a mm apart at
    # rest. Do not diffuse between legs. Fade the differential influence
    # with distance along the fabric from its shared centre line.
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import dijkstra
    x,y,z = rig.rest.T
    i,j = rig.tri.ravel(),rig.tri[:,[1,2,0]].ravel()
    graph = csr_matrix((np.linalg.norm(rig.rest[i]-rig.rest[j],axis=1),(i,j)),
                       shape=(len(x),len(x)))
    line = np.flatnonzero((abs(x)<.01)&(y>843)&(y<891))
    d = dijkstra(graph,indices=line,directed=False,min_only=True,limit=42.)
    rows = np.flatnonzero(d<42.)
    hold = (1-ramp(0,42,d[rows]))*ramp(104,56,abs(z[rows]))
    weights = rig.w[rows]*(1-hold[:,None])
    pelvis = rig.j[rows]==rig.names.index('hips')
    weights += hold[:,None]*pelvis
    # The exporter also uses joint zero to pad empty slots. Merge those
    # contributions before packing so each joint appears at most once.
    total = (weights*pelvis).sum(1)
    weights[pelvis] = 0
    valid = pelvis.any(1)
    weights[valid,pelvis[valid].argmax(1)] = total[valid]
    rig.w[rows] = (weights/weights.sum(axis=1,keepdims=True)).astype('<f4')

    for channel, values, dtype in [('JOINTS_0',rig.j,'u1'), ('WEIGHTS_0',rig.w,'<f4')]:
        acc = doc['accessors'][rig.part['attributes'][channel]]
        start = doc['bufferViews'][acc['bufferView']]['byteOffset'] + acc.get('byteOffset',0)
        np.frombuffer(body,dtype,4*acc['count'],start).reshape(-1,4)[:] = values[rig.back]
    acc = doc['accessors'][skin['inverseBindMatrices']]
    view = doc['bufferViews'][acc['bufferView']]
    mats = rig.ib.copy()
    mats[:,:3,3] *= .001
    packed = mats.transpose(0,2,1).astype('<f4').tobytes()
    # Keep the shape-key block last, even when upgrading an existing export.
    old = rig.mesh['extras'].get('flexBake')
    cursor = old['bytes'] if old else len(body)
    if old:
        for v in doc['bufferViews'][old['views']:]:
            v['byteOffset'] += len(packed)
        old['bytes'] += len(packed)
    view.update(byteOffset=cursor,byteLength=len(packed))
    acc['count'] = len(mats)
    body[cursor:cursor] = packed
    rig.body = body


def roll_rotation(rotvec, weight):
    # VRMC_node_constraint 1.0 roll on X with identity local rest axes.
    x, _, _, w = Rotation.from_rotvec(rotvec).as_quat()
    if w < 0:
        x, w = -x, -w
    return np.array([2*weight*np.arctan2(x,w),0.,0.])


def blend(angles):
    """Mirror the normalized Gaussian kernel in flex.mjs for offline validation."""
    down, reach, turn, bend = angles
    release = 1-ramp(.98,1.265,down)* (1-ramp(.12,.67,abs(reach)))
    d = (np.array(list(POSES.values()))-angles)/RADIUS
    weights = np.exp(-.5*(d*d).sum(1))
    return dict(zip(POSES, release*weights/weights.sum()))


def rings(points, faces, start, end, fractions):
    """Oriented plane/triangle intersections in the moving humerus frame.

    The pressure modes below are perpendicular to the humerus. The barycentric
    coordinates of the cut therefore stay fixed during the nonlinear solve.
    Reject open boundaries instead of measuring a cut through the torso.
    """
    direction = end-start
    height = (points-start) @ direction / (direction @ direction)
    for fraction in fractions:
        h = height-fraction
        on = h[faces]>0
        cut = faces[on.any(1) & ~on.all(1)]
        nxt = np.roll(cut,-1,axis=1)
        up = (h[cut]<=0) & (h[nxt]>0)
        down = (h[cut]>0) & (h[nxt]<=0)
        i = np.column_stack([cut[up],nxt[down]])
        j = np.column_stack([nxt[up],cut[down]])
        if not (len(i) and np.array_equal(np.sort(i,axis=0)[:,0],np.sort(i,axis=0)[:,1])
                and np.array_equal(np.sort(j,axis=0)[:,0],np.sort(j,axis=0)[:,1])):
            continue
        yield fraction, i, j, (h[i]/(h[i]-h[j]))[:,:,None]


def sleeve(rig, side, sign, pose, bend, raise_weight, shapes, graph):
    """Fit radial pressures to short sleeve volumes and invert the skin deformation."""
    from scipy.optimize import least_squares
    x,y,z = rig.rest.T
    u = sign*x
    # Keep the inner contact patch, chest, elbow crease and distal arm fixed.
    moving = (u>122) & (u<398) & (y>1250)
    faces = rig.tri[moving[rig.tri].all(1)]
    idx, faces = np.unique(faces,return_inverse=True)
    faces = faces.reshape(-1,3)
    origin = -rig.ib[rig.names.index(side+'UpperArm'),:3,3]
    tip = -rig.ib[rig.names.index(side+'LowerArm'),:3,3]
    direction = tip-origin
    length = np.linalg.norm(direction)
    axis = direction/length
    rig_weights = {**elbow_psd.weights(side,bend), side+'ArmRaise':raise_weight, 'ArmContours':1.}
    flex = ramp(.08,2.042,bend)
    ref = rig.rest + shapes['ArmContours']
    skin = rig.skin(pose)
    # Get the rigid shoulder pivot from its parent, without averaging skins.
    shoulder = rig.names.index(side+'Shoulder')
    base = -rig.ib[shoulder,:3,3]
    clav = Rotation.from_rotvec(pose[side+'Shoulder'])
    upper = clav * Rotation.from_rotvec(pose[side+'UpperArm'])
    start = base+clav.apply(origin-base)
    end = start+upper.apply(direction)
    normal = (end-start)/length
    a = ref[idx]-origin
    axial = a@axis
    radial = a-axial[:,None]*axis
    ray = radial/np.maximum(1,np.linalg.norm(radial,axis=1))[:,None]
    outer = np.clip(ray[:,1],0.,1.)
    # Round the deltoid under load. Keep the biceps bulge off the inside
    # of the elbow and allow the triceps to support the back of the sleeve.
    base_mask = ramp(1260,1370,y[idx])*ramp(396,358,u[idx])
    cap = 5.6*np.exp(-((u[idx]-212)/58)**2)*outer**1.5
    belly = np.exp(-((u[idx]-319)/59)**2)
    relief = cap + belly*(.75+flex*.95*outer)
    preload = ray*(base_mask*relief*ramp(132,189,u[idx]))[:,None]
    rest = rig.rest[idx] + sum(shapes[name][idx]*w for name,w in rig_weights.items())
    mat = skin[idx,:,:3]
    posed = np.einsum('ijk,ik->ij',mat,rest+preload)+skin[idx,:,3]
    t = ((posed-start)@normal)/length
    outward = posed-start-length*t[:,None]*normal
    outward /= np.maximum(1,np.linalg.norm(outward,axis=1))[:,None]
    mask = base_mask*ramp(182,246,u[idx])*ramp(.81,.61,t)
    mask *= 1.-.87*ramp(1402,1347,y[idx])*ramp(296,230,u[idx])
    stations = np.array([.275,.325,.39,.465,.54,.61,.675])
    modes = np.exp(-((t[:,None]-stations)/.109)**2)
    modes *= mask[:,None]/np.maximum(modes.sum(1,keepdims=True),1e-9)
    # Compare thin slices of the posed and reference sleeve. Integrate
    # neighbouring sections to penalize changes in local volume.
    def area(p, n):
        return .5*abs(np.cross(p[:,0],p[:,1]).sum(0)@n)
    targets = {}
    for f,i,j,k in rings(ref[idx],faces,origin,tip,stations):
        p = ref[idx][i]*(1-k)+ref[idx][j]*k-origin
        targets[f] = area(p,axis)
    constraints = []
    for f,i,j,k in rings(posed,faces,start,end,stations):
        if f not in targets:
            continue
        p = posed[i]*(1-k)+posed[j]*k-start
        # Preserve the reference volume plus a small proximal transfer
        # towards the muscle belly as the elbow flexes.
        target = targets[f]*(1.02+.037*flex*np.exp(-((f-.46)/.18)**2))
        kernel = modes[:,:,None]*outward[:,None,:]
        response = kernel[i]*(1-k[:,:,None])+kernel[j]*k[:,:,None]
        constraints.append((p,response,target,f))
    if len(constraints)<4:
        raise ValueError(f'Insufficient closed arm sections for {side}: {len(constraints)}')

    def residual(pressure):
        # Pressure amplitudes in mm. Penalize stretch and abrupt changes
        # along the arm. The pressure bounds limit the maximum displacement.
        areas = [area(p+np.einsum('ijkd,k->ijd',response,pressure),normal)
                 for p,response,_,_ in constraints]
        desired = np.array([c[2] for c in constraints])
        error = (areas-desired)/240
        volume = .5*(error[:-1]+error[1:])*length*np.diff([c[3] for c in constraints])/16
        return np.r_[volume, .6*error, pressure*.14, np.diff(pressure)*.36]
    pressure = least_squares(residual,np.zeros(len(stations)),bounds=(-1.,8.)).x
    # The deltoid originates on the scapula and clavicle. Its superior
    # outline must not rotate away with the biceps when the arm rolls.
    turn, _, swing = upper.as_euler('xyz')
    slope = np.array([-np.sin(swing),np.cos(swing),0.])
    top = ramp(.05,.98,outward@slope)
    dome = np.exp(-((u[idx]-213)/54)**2)*ramp(139,189,u[idx])*base_mask
    load = ramp(.24,1.33,abs(turn))
    delta = outward*(modes@pressure+(6.5*load)*top*dome)[:,None]
    change = preload+np.linalg.solve(mat,delta[:,:,None])[:,:,0]
    result = np.zeros_like(rig.rest)
    result[idx] = change
    for _ in range(3):
        result = .6*result+.4*(graph@result)
    result[~moving] = 0.
    return result


def bake_arms(rig, shapes, graph, arm_pose):
    for side,sign in [('left',1), ('right',-1)]:
        for name,(down,reach,turn,bend) in POSES.items():
            pose = arm_pose(sign,down,reach,bend,rest=0.,turn_offset=turn)
            local = Rotation.from_rotvec(pose[side+'UpperArm']).as_euler('xyz')
            shapes[side+'Sleeve'+name] = sleeve(
                rig,side,sign,pose,bend,
                ramp(.04,1.065,sign*local[2]),shapes,graph)


def fit_normals(rig, fields, normal_fields, graph, arm_pose, normals):
    """Fit the shaded normals against the moving surface, not just the rest pose.

    Skinning normals with the blended joint matrices ignores the spatial
    variation of weights. Sample the residual *after* deformation, then pull
    it back through the skin matrices and fit it in the same radial basis.
    """
    checks = list(POSES.values())+[
        [.03,-.13,0.,1.76], [.18,.68,1.1,1.84], [.33,1.2,1.05,1.59],
        [.98,.10,.53,1.08], [.87,.61,0.,.28], [.64,.27,.95,1.45],
        [-.75,-.12,0.,.28], [-.34,.26,.5,1.34], [-.19,.12,-.72,1.4],
        [.71,.43,-.58,1.52], [.08,.09,1.4,1.76], [.24,1.06,.0,1.65]]
    x,y,_ = rig.rest.T
    for side,sign in [('left',1), ('right',-1)]:
        names = [side+'Sleeve'+k for k in POSES]
        mask = ramp(125,195,sign*x)*ramp(397,320,sign*x)*ramp(1280,1380,y)
        idx = np.flatnonzero(mask)
        basis, residuals = [], []
        for angles in checks:
            down,reach,turn,bend = angles
            pose = arm_pose(sign,down,reach,bend,rest=0.,turn_offset=turn)
            rot = Rotation.from_rotvec(pose[side+'UpperArm']).as_euler('xyz')
            response = blend(angles)
            basis.append(list(response.values()))
            active = {'ArmContours':1.,**elbow_psd.weights(side,bend),
                      side+'ArmRaise':ramp(.04,1.065,sign*rot[2])}
            active.update(zip(names,response.values()))
            pos = rig.rest.copy()
            ns = rig.base_normals[idx].copy()
            for key, w in active.items():
                pos += fields[key]*w
                ns += normal_fields[key][idx]*w
            skin = rig.skin(pose)
            pos = np.einsum('ijk,ik->ij',skin[:,:,:3],pos)+skin[:,:,3]
            n = normals(pos,rig.tri)
            # Smooth the halo before restricting the residual to the sleeve.
            n = .42*n+.58*(graph@n)
            target = np.linalg.solve(skin[idx,:,:3],n[idx,:,None])[:,:,0]
            target /= np.maximum(1e-8,np.linalg.norm(target,axis=1,keepdims=True))
            residuals.append((target-ns).ravel())
        a = np.asarray(basis)
        coeff = np.linalg.solve(a.T@a+.055*np.eye(len(names)),a.T@residuals)
        for name, delta in zip(names,coeff.reshape(len(names),-1,3)):
            limit = np.minimum(1.,.72/np.maximum(1e-8,np.linalg.norm(delta,axis=1)))
            normal_fields[name][idx] += delta*(limit*mask[idx])[:,None]
