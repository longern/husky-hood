"""Project the representable part of elbow/knee correctives onto VRM support bones.

The two endpoints and half-angle support share a pivot. Redistributing their
existing weights preserves the bind pose, the fourth influence and bone count.
Keep contact and the non-linear residual in the original expression channels.
"""
import numpy as np
from scipy.spatial.transform import Rotation
import elbow_psd


def knee_profile(side, angle):
    ramp = elbow_psd.ramp
    return {side+'KneeFlex': ramp(0, 1.937, angle),
            side+'KneePress': ramp(.24, 1.43, angle)*(1-ramp(1.71, 2.076, angle))}


def fit(rig, fields, normals, graph):
    weights = rig.w.copy()
    for side, sign in [('left',1), ('right',-1)]:
        for hinge in ('Elbow','Knee'):
            project(rig, weights, fields, normals, graph, side, sign, hinge)
    return weights


def project(rig, weights, fields, normals, graph, side, sign, hinge):
    arm = hinge == 'Elbow'
    limb = 'Arm' if arm else 'Leg'
    ids = [rig.names.index(side+k) for k in ('Upper'+limb,hinge+'Support','Lower'+limb)]
    portion = rig.nodes[ids[1]]['extensions']['VRMC_node_constraint']['constraint']['rotation']['weight']
    axis = np.array([0,-sign,0] if arm else [1,0,0])
    angles = np.deg2rad(np.arange(10,137 if arm else 115,2.5))

    def profile(angle):
        if arm:
            return {**elbow_psd.weights(side,angle), **elbow_psd.compression(side,angle)}
        return knee_profile(side,angle)

    names = list(profile(0))
    curve = np.array([list(profile(a).values()) for a in angles])
    mask = np.maximum.reduce([np.linalg.norm(fields[k],axis=1) for k in names]) > .1
    mask &= np.all([np.any(rig.j==i,axis=1) for i in ids],axis=0)
    ix, = np.where(mask)
    slots = np.argmax(rig.j[ix,:,None]==ids,axis=1)
    rows = ix[:,None], slots
    w = weights[rows]
    pos = (rig.rest+fields['ArmContours'])[ix]+rig.ib[ids[2],:3,3]
    delta = np.einsum('tk,kvi->tvi',curve,[fields[k][ix] for k in names])
    rotations = [Rotation.from_rotvec(t*angles[:,None]*axis).as_matrix()-np.eye(3) for t in (portion,1)]
    modes = np.stack(rotations,axis=-1)

    # A fourth influence on the forearm twist chain also follows the
    # entire hinge rotation. Its weight stays fixed throughout the solve.
    children = [j for j,parent in rig.parent.items() if parent == ids[2]]
    distal = np.sum(rig.w[ix]*np.isin(rig.j[ix],children),axis=1)
    def skin(weight):
        amount = weight[:,1:].copy()
        amount[:,1] += distal
        return np.eye(3)+np.einsum('tijk,vk->tvij',modes,amount)

    # Regularized fit in mm. Keep each weight nonnegative. Smooth changes
    # along surface edges, never across the two facing sides of a fold.
    source = skin(w)
    target = np.einsum('tvij,tvj->tvi',source,delta)
    design = np.einsum('tijk,vj->vtik',modes,pos).reshape(len(ix),-1,2)
    dt = design.transpose(0,2,1)
    rhs = target.transpose(1,0,2).reshape(len(ix),-1,1)
    x = np.linalg.solve(dt@design+2000*np.eye(2),dt@rhs)
    change = np.column_stack([-x.sum(1),x[:,:,0]])
    near = graph[ix][:,ix]
    change = .5*change+.5*(near@change)
    limit = np.minimum(1,np.min(w/np.maximum(-change,1e-9),axis=1))
    change *= limit[:,None]
    inverse = np.linalg.pinv(curve)

    def residual(change):
        posed = skin(w+change)
        shift = np.einsum('tvij,vj->tvi',posed-source,pos)
        local = np.linalg.solve(posed,(target-shift)[...,None])[...,0]
        keys = np.einsum('kt,tvi->kvi',inverse,local)
        motion = np.einsum('tvij,tvj->tvi',posed,np.einsum('tk,kvi->tvi',curve,keys))
        return keys,posed,np.linalg.norm(motion+shift-target,axis=-1).max(0)

    # Limit error after reapplying the authored curves, especially near
    # the submillimetre contact zone on the inside of a folded sleeve.
    _,_,error = residual(change)
    strength = np.minimum(.84,(.32 if arm else .50)/np.maximum(error,1e-5))
    if arm:
        pressure = np.maximum.reduce([np.linalg.norm(fields[k][ix],axis=1) for k in names if 'Press' in k])
        strength *= 1-.96*elbow_psd.ramp(.05,1.2,pressure)
    change *= strength[:,None]
    keys,posed,_ = residual(change)
    weights[rows] = w+change

    # Keep the original shaded normals after the change of skin matrices.
    n = (rig.base_normals+normals['ArmContours'])[ix]
    before = n+np.einsum('tk,kvi->tvi',curve,[normals[k][ix] for k in names])
    world = np.einsum('tvij,tvj->tvi',source,before)
    local = np.linalg.solve(posed,world[...,None])[...,0]
    fitted = np.einsum('kt,tvi->kvi',inverse,local-n)
    for name,key,normal in zip(names,keys,fitted):
        fields[name][ix] = key
        normals[name][ix] = normal
