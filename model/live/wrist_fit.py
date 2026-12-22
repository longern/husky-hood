"""Fit the S18 VRM 1.0 wrist in bind space, independent of any animation."""
import argparse
from pathlib import Path

import numpy as np

from shoulder_fit import export
from softbody import Rig, smooth, pad_region


def support(m, side):
    """Approximate the midpoint between full forearm roll and hand rotation.

    R is the X twist extracted from the hand quaternion Q. Split the extra
    half twist symmetrically around sqrt(Q). This gives exactly R for pure
    pronation and sqrt(Q) for pure bend, using only VRM 1.0 constraints.
    """
    skin = m.doc['skins'][0]
    hand = m.names.index(side+'Hand')
    parent = m.names.index(side+'LowerArm')
    for name, kind, weight in [('RollIn','roll',.25), ('Bend','rotation',.5), ('Support','roll',.25)]:
        rule = dict(source=skin['joints'][hand], weight=weight)
        if kind == 'roll':
            rule['rollAxis'] = 'X'
        node = dict(name=side+'Wrist'+name,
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


def distribute(m, side, sign, middle, weights, delta):
    hand = m.names.index(side+'Hand')
    twists = [m.names.index(side+'ForearmTwist'+str(i)) for i in (1,2,3)]
    u, y, z = (m.rest + m.ib[hand,:3,3]).T
    u = u*sign
    rows = np.flatnonzero((u > -122) & (u < 65))
    u, y, z = u[rows], y[rows], z[rows]
    fade = smooth(-122,-77,u)*smooth(52,13,u)
    # Tighten the sleeve proximal to the styloids. Keep the palm heel
    # fleshy and blend back to the separate pads before the metacarpals.
    def bell(x, width):
        return np.exp(-(x/width)**2)
    cuff = bell(u+32,36)
    heel = 5.1*bell(u-6,19)*smooth(-9,-32,y)
    delta[rows,1] = fade*(-.136*cuff*y - heel)
    delta[rows,2] = fade*(-.106*cuff*z - 2.7*bell(u+16,12)*smooth(-17,-34,z))

    # Preserve unrelated influences (especially thumb opposition). Move
    # flexion out of the shaft and interpolate through the carpal support.
    w = np.zeros((len(rows),len(m.names)))
    np.add.at(w,(np.arange(len(rows))[:,None],m.j[rows]),m.w[rows])
    group = twists+[hand,middle]
    available = w[:,group].sum(1)*fade
    w[:,group] *= 1-fade[:,None]
    # Transfer load to the half-angle support before engaging the palm.
    # Ease in over the shaft to avoid a ridge at the proximal end of the
    # bend. The overlapping ramps must maintain 0 <= palm <= carpus.
    carpus = smooth(-117,-4,u)**2
    palm = smooth(-26,39,u)
    w[:,middle] += available*(carpus-palm)
    w[:,hand] += available*palm
    roll = smooth(-108,-13,u)
    shaft = available*(1-carpus)
    w[:,twists[1]] += shaft*(1-roll)
    w[:,twists[2]] += shaft*roll
    ids = np.argsort(-w,axis=1,kind='stable')[:,:4]
    active = np.take_along_axis(w,ids,axis=1)
    weights[rows] = active/active.sum(1,keepdims=True)
    m.j[rows] = ids


def fit(source, output):
    m = Rig(source)
    extra = m.mesh['extras']
    if not extra.get('shoulderFit') or extra.get('wristFit'):
        raise ValueError('Use the shoulder-fitted VRM before the wrist pass')
    extra['wristFit'] = 1
    delta = np.zeros_like(m.rest)
    weights = m.w.copy()
    for side, sign in [('left',1),('right',-1)]:
        distribute(m,side,sign,support(m,side),weights,delta)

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
    shapes = {}
    for side, sign in [('left',1),('right',-1)]:
        hand = m.names.index(side+'Hand')
        local = m.rest + m.ib[hand,:3,3]
        u = sign*local[:,0]
        mask = smooth(-82,-38,u)*smooth(36,6,u)
        for name, direction in [('Flex',-1), ('Extend',1)]:
            pose = {side+'Hand':[0,0,sign*direction*np.radians(82)]}
            change = pad_region(m,mask,pose,14,4)
            # The elastic surface is tethered to anchors that already
            # follow the blended skin. Restore part of its lost depth
            # along the palm normal in bind space, leaving the width free.
            depth = np.linalg.norm(m.skin(pose)[:,:,1],axis=1)
            recovery = .58*(1/np.clip(depth,.75,1.)-1)
            change[:,1] += mask*local[:,1]*recovery
            change[np.linalg.norm(change,axis=1)<.02] = 0
            shapes[side+'Wrist'+name] = change
    m.rest, m.w = rest, old_weights
    export(m,delta,weights-old_weights,shapes,output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    args = parser.parse_args()
    fit(args.source,args.output)
