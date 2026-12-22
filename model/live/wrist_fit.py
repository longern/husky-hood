"""Fit the S18 VRM 1.0 wrist in bind space, independent of any animation."""
import argparse
from pathlib import Path

import numpy as np

from shoulder_fit import export
from portable import prepare
from softbody import Rig, smooth, pad_region, normals, unit, hand_graph, append_shape


def support(m, side, part, fraction):
    """Share swing across the carpus, retaining the full forearm roll.

    Split the remaining axial rotation symmetrically around Q**fraction.
    Pure pronation and pure flexion are exact with VRM node constraints.
    """
    skin = m.doc['skins'][0]
    hand = m.names.index(side+'Hand')
    parent = m.names.index(side+'LowerArm')
    roll = .5*(1-fraction)
    for name, kind, weight in [('RollIn','roll',roll), ('Bend','rotation',fraction), ('Support','roll',roll)]:
        rule = dict(source=skin['joints'][hand], weight=weight)
        if kind == 'roll':
            rule['rollAxis'] = 'X'
        node = dict(name=side+'Wrist'+part+name,
                    translation=m.nodes[hand]['translation'] if name=='RollIn' else [0,0,0],
                    extensions={'VRMC_node_constraint':dict(specVersion='1.0',constraint={kind:rule})})
        m.nodes[parent].setdefault('children', []).append(len(m.doc['nodes']))
        skin['joints'].append(len(m.doc['nodes']))
        m.doc['nodes'].append(node)
        m.parent[len(m.names)] = parent
        parent = len(m.names)
        m.nodes.append(node)
        m.names.append(node['name'])
        m.ib = np.concatenate([m.ib,m.ib[hand:hand+1]])
    return parent


def bell(x, width):
    return np.exp(-(x/width)**2)


def landmarks(u, y, z):
    # The thumb points toward +Z on both hands. The radial styloid sits
    # farther distal than the more dorsal head of the ulna.
    radius = bell(u+9,13)*bell(y-2,16)*smooth(12,30,z)
    ulna = bell(u+16,12)*bell(y-10,13)*smooth(-15,-34,z)
    return radius, ulna


def distribute(m, side, sign, proximal, distal, weights, delta):
    hand = m.names.index(side+'Hand')
    twists = [m.names.index(side+'ForearmTwist'+str(i)) for i in (1,2,3)]
    u, y, z = (m.rest + m.ib[hand,:3,3]).T
    u = u*sign
    rows = np.flatnonzero((u > -122) & (u < 65))
    u, y, z = u[rows], y[rows], z[rows]
    fade = smooth(-122,-77,u)*smooth(52,13,u)
    # Tighten the sleeve proximal to the styloids. Keep the palm heel
    # fleshy and blend back to the separate pads before the metacarpals.
    cuff = bell(u+32,36)
    radius,ulna = landmarks(u,y,z)
    heel = (4.3*bell(u-10,19) + .65*bell(u+18,20))*smooth(-9,-32,y)
    delta[rows,1] = fade*(-.136*cuff*y - heel)
    # A shallow dorsal ridge tapers toward the middle metacarpal.
    dorsal = smooth(6,22,y)
    delta[rows,1] += 2.1*ulna + .55*radius + dorsal*(
        1.15*bell(u+12,18)*bell(z-7,11) + .75*bell(u-24,28)*bell(z-5,8))
    delta[rows,2] = fade*(-.106*cuff*z - 1.55*bell(u+16,15)*smooth(-17,-34,z))
    # Hollow just distal to the radius, between the thumb extensors.
    hollow = bell(u-10,11)*bell(y-8,13)*smooth(15,32,z)
    delta[rows,2] += 2.45*radius - 2.8*ulna - 1.15*hollow - .45*bell(u+27,12)*np.tanh(z/20)

    # Preserve unrelated influences (especially thumb opposition). Move
    # flexion out of the shaft and interpolate through the carpal support.
    w = np.zeros((len(rows),len(m.names)))
    np.add.at(w,(np.arange(len(rows))[:,None],m.j[rows]),m.w[rows])
    group = twists+[hand,proximal,distal]
    available = w[:,group].sum(1)*fade
    w[:,group] *= 1-fade[:,None]
    # Gradual, ordered transfers keep the shaft rigid while limiting
    # the angle between neighbouring skin transforms in deep flexion.
    carpus = smooth(-58,-3,u)**1.4
    bridge = smooth(-27,20,u)
    palm = smooth(-7,44,u)
    w[:,proximal] += available*(carpus-bridge)
    w[:,distal] += available*(bridge-palm)
    w[:,hand] += available*palm
    roll = smooth(-108,-13,u)
    shaft = available*(1-carpus)
    w[:,twists[1]] += shaft*(1-roll)
    w[:,twists[2]] += shaft*roll
    ids = np.argsort(-w,axis=1,kind='stable')[:,:4]
    active = np.take_along_axis(w,ids,axis=1)
    weights[rows] = active/active.sum(1,keepdims=True)
    m.j[rows] = ids


def fitted_normals(m, skin, point, gate, graph):
    """Account for the gradient of the weights across the bent surface."""
    idx = np.flatnonzero(gate)
    n = normals(point,m.tri)
    n = .52*n+.48*(graph@n)
    out = np.zeros_like(n)
    out[idx] = unit(np.linalg.solve(skin[idx,:,:3],n[idx,:,None])[:,:,0])
    return out


def pad_mesh(m):
    mesh = next(mesh for mesh in m.doc['meshes'] if mesh['name']=='Paw pads')
    part = mesh['primitives'][0]
    def read(index, kind):
        acc = m.doc['accessors'][index]
        view = m.doc['bufferViews'][acc['bufferView']]
        start = view.get('byteOffset',0)+acc.get('byteOffset',0)
        assert acc['componentType']==(5126 if kind=='<f4' else 5123)
        count = acc['count']*(3 if acc['type']=='VEC3' else 1)
        return np.frombuffer(m.body,kind,count,start).reshape(-1,3)
    return mesh,read(part['attributes']['POSITION'],'<f4').astype(float)*1000,read(part['indices'],'<u2').copy()


def pressure(local, sign, height, pad):
    """Flatten the heel against a tangent plane and displace the soft rim."""
    u,y,z = local.T
    u = sign*u
    if pad:
        # Isolate the large metacarpal pad from the five digital pads.
        active = smooth(75,55,u)*smooth(14,26,u)*smooth(-27,-35,y)
        spread = (z-9)*.055*active
        floor,travel = .55,1.65
    else:
        active = smooth(-3,13,u)*smooth(43,20,u)*smooth(-10,-32,y)
        spread = 2.1*np.tanh(z/19)*smooth(-19,10,u)*smooth(48,20,u)*smooth(1,-27,y)
        floor,travel = 1.65,4.35
    # Smooth minimum of the available clearance and the compression stroke.
    sink = travel-.7*np.logaddexp(0,(travel+floor-height)/.7)
    return active*sink, spread


def bake_pressure(m, side, sign, skin, bent, n, gate, graph, pad_data):
    pads,pad_xyz,pad_tri = pad_data
    hand = m.names.index(side+'Hand')
    local = m.rest + m.ib[hand,:3,3]
    # Bake a separate load case on the extended hand. In the glove
    # frame the heel is 42.5 mm below the pivot with a small palm slope.
    angle = np.radians(82)+.063
    up = np.array([-sign*np.sin(angle),np.cos(angle),0])
    height = (bent+m.ib[hand,:3,3])@up+42.5
    sink,spread = pressure(local,sign,height,False)
    move = -sink[:,None]*up
    move[:,2] += spread
    idx = np.flatnonzero(np.linalg.norm(move,axis=1)>.01)
    change = np.zeros_like(move)
    change[idx] = np.linalg.solve(skin[idx,:,:3],move[idx,:,None])[:,:,0]
    dn = fitted_normals(m,skin,bent+move,gate,graph)-n
    dn[np.linalg.norm(dn,axis=1)<1e-5] = 0
    key = side+'PalmPress'
    append_shape(m.doc,m.body,m.mesh,key,change[m.back],dn[m.back])
    local = pad_xyz+m.ib[hand,:3,3]
    sink,spread = pressure(local,sign,local@np.array([-sign*np.sin(.063),np.cos(.063),0])+42.5,True)
    dp = np.column_stack((np.zeros_like(sink),-sink,spread))
    dn = normals(pad_xyz+dp,pad_tri)-normals(pad_xyz,pad_tri)
    append_shape(m.doc,m.body,pads,key,dp,dn)


def fit(source, output):
    m = Rig(source)
    extra = m.mesh['extras']
    if not extra.get('shoulderFit') or extra.get('wristFit'):
        raise ValueError('Use the shoulder-fitted VRM before the wrist pass')
    extra['wristFit'] = 1
    delta = np.zeros_like(m.rest)
    weights = m.w.copy()
    for side, sign in [('left',1),('right',-1)]:
        proximal = support(m,side,'Proximal',1/3)
        distal = support(m,side,'Distal',2/3)
        distribute(m,side,sign,proximal,distal,weights,delta)

    body = bytearray(m.body)
    attr = m.doc['accessors'][m.part['attributes']['JOINTS_0']]
    offset = m.doc['bufferViews'][attr['bufferView']]['byteOffset']
    assert attr['componentType'] == 5121 and len(m.ib) <= 256
    np.frombuffer(body,'u1',attr['count']*4,offset).reshape(-1,4)[:] = m.j[m.back]
    acc = m.doc['accessors'][m.doc['skins'][0]['inverseBindMatrices']]
    view = m.doc['bufferViews'][acc['bufferView']]
    mats = m.ib.copy()
    mats[:,:3,3] *= .001
    packed = mats.transpose(0,2,1).astype('<f4').tobytes()
    view.update(byteOffset=len(body),byteLength=len(packed))
    acc['count'] = len(mats)
    m.body = body + packed
    # Re-solve the thin elastic layer on the new skin at the endpoints
    # of the anatomical range. Neither sample depends on a world plane.
    rest, old_weights = m.rest, m.w
    m.rest, m.w = rest+delta, weights
    shapes, normal_fields = {}, {}
    graph = hand_graph(m)
    base = normals(m.rest,m.tri)
    pad_data = pad_mesh(m)
    for side, sign in [('left',1),('right',-1)]:
        hand = m.names.index(side+'Hand')
        local = m.rest + m.ib[hand,:3,3]
        u = sign*local[:,0]
        y,z = local[:,1:].T
        radius,ulna = landmarks(u,y,z)
        mask = smooth(-68,-32,u)*smooth(42,12,u)
        pad = smooth(-8,-32,y)*smooth(-18,14,u)
        tendon = smooth(7,22,y)*bell(z+3,21)
        compliance = (4+6*pad)/(1+7*(radius+ulna)+1.8*tendon)
        gate = smooth(-80,-50,u)*smooth(55,29,u)
        for name, direction in [('Flex',-1), ('Extend',1)]:
            pose = {side+'Hand':[0,0,sign*direction*np.radians(82)]}
            change = pad_region(m,mask,pose,14,compliance)
            # The elastic surface is tethered to anchors that already
            # follow the blended skin. Restore part of its lost depth
            # along the palm normal in bind space, leaving the width free.
            skin = m.skin(pose)
            depth = np.linalg.norm(skin[:,:,1],axis=1)
            recovery = .90*(1/np.clip(depth,.75,1.)-1)
            change[:,1] += mask*local[:,1]*recovery
            change[np.linalg.norm(change,axis=1)<.02] = 0
            key = side+'Wrist'+name
            shapes[key] = change
            bent = np.einsum('ijk,ik->ij',skin[:,:,:3],m.rest+change)+skin[:,:,3]
            n = fitted_normals(m,skin,bent,gate,graph)
            normal_fields[key] = gate[:,None]*(n-base)

            if direction>0:
                bake_pressure(m,side,sign,skin,bent,n,gate,graph,pad_data)
    m.rest, m.w = rest, old_weights
    m.body = prepare(m.doc,m.body)
    export(m,delta,weights-old_weights,shapes,output,normal_fields=normal_fields)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    args = parser.parse_args()
    fit(args.source,args.output)
