"""S18 glove sculpt and pose-space volume support. Bind coordinates in mm."""
import numpy as np
from scipy.spatial.transform import Rotation


def ramp(a,b,x):
    t = np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)


def bell(x,r):
    return np.exp(-(x/r)**2)


def sculpt(points, pads=False):
    """Continuous field shared by the glove, its sewn pads and the Blender cage."""
    offset = np.zeros_like(points)
    ids = np.flatnonzero(abs(points[:,0])>665)
    x,y,z = points[ids].T
    x = abs(x)
    back = ramp(1409,1430,y)
    palm = ramp(1412,1398,y)
    wrist = ramp(665,716,x)
    arch = wrist*ramp(787,743,x)
    # Roll the ulnar edge and leave a shallow hollow between the two
    # palm eminences. Carry the metacarpal ridges into separate knuckles.
    h = arch*(2.35*bell(z-12,32)-2.0*bell(z+31,19))
    h -= palm*wrist*(3.4*bell(x-708,30)*bell(z-38,18)
                     +2.25*bell(x-718,31)*bell(z+20,16))
    dz = np.zeros_like(h)
    # Base knuckle, middle hinge, distal hinge, ray centre, spread,
    # radial expansion at the shaft, lift at the knuckle.
    for base,pip,dip,root,slope,fullness,lift in (
        (753,789.5,815,42,.072,1.45,2.4),
        (757,798.4,827,19,.011,.15,2.8),
        (751,790.6,818,-5,-.033,-.28,2.35),
        (741,774.9,799,-27,-.104,1.60,1.9),
    ):
        side = z-(root+slope*(x-base))
        ridge = bell(side,10.5)
        h += back*wrist*ridge*(lift*bell(x-base,13)+1.55*bell(x-base+24,24))
        shaft = ramp(base+3,base+22,x)*ramp(16,9,abs(side))
        h += shaft*back*(1.10*bell(x-pip,7)+.65*bell(x-dip,6)-.62*bell(x-pip+14,8))
        h -= shaft*palm*(.65*bell(x-pip+11,7)+.52*bell(x-pip-11,7))
        dz += shaft*fullness*np.tanh(side/6.5)*bell(x-pip+5,24)
        # Seat the pad under the glove at the proximal rim. A raised
        # lip here becomes a hook as the distal joint closes.
        if pads:
            rim = ramp(14,9,abs(side))*ramp(dip-17,dip-11,x)*ramp(dip+16,dip-10,x)
            h += rim*1.9
            offset[ids,0] += np.sign(points[ids,0])*rim*5.2
    # The thumb is oblique to the palm. Expand across the pulp rather
    # than scaling the whole digit or pushing it into the index web.
    across = z-(61.5+.285*(x-749))
    thumb = ramp(728,751,x)*ramp(1410,1402,y)*ramp(16,10,abs(across))
    dz += thumb*(2.65*np.tanh(across/6)+.85)
    h += thumb*.8*bell(x-750,7)*ramp(1399,1409,y)
    offset[ids,1] = h
    offset[ids,2] = dz
    return offset


def apply_sculpt(rig, legacy, normal_fn):
    if rig.mesh['extras'].get('handSculpt'):
        return
    body = bytearray(rig.body)
    sign = np.array([-1.,1.,-1.]) if legacy else np.ones(3)
    def read(key,n):
        a = rig.doc['accessors'][key]
        view = rig.doc['bufferViews'][a['bufferView']]
        kind = {5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        return np.frombuffer(body,kind,a['count']*n,view['byteOffset']).reshape(-1,n)
    for mesh in rig.doc['meshes']:
        if mesh['name'] not in ('Suit','Paw pads'):
            continue
        p = mesh['primitives'][0]
        attr = p['attributes']
        xyz = read(attr['POSITION'],3)
        xyz += sculpt(xyz*sign*1000,mesh['name']=='Paw pads')*sign*.001
        acc = rig.doc['accessors'][attr['POSITION']]
        acc.update(min=xyz.min(0).tolist(),max=xyz.max(0).tolist())
        if mesh is rig.mesh:
            rig.rest = xyz[rig.ids].astype(float)*1000
            normal = normal_fn(rig.rest,rig.tri)[rig.back]
        else:
            normal = normal_fn(xyz.astype(float),read(p['indices'],1).reshape(-1,3))
            joints = read(attr['JOINTS_0'],4)
            weights = read(attr['WEIGHTS_0'],4)
            for j,name in enumerate(rig.names):
                if not name.endswith('Distal') or 'Thumb' in name:
                    continue
                middle = rig.names.index(name[:-6]+'Intermediate')
                select = (np.isin(joints,[middle,j])&(weights>0)).any(1)
                joints[select] = [j,0,0,0]
                weights[select] = [1,0,0,0]
        hand = abs(xyz[:,0])>.665
        read(attr['NORMAL'],3)[hand] = normal[hand]
        if 'TANGENT' in attr:
            t = read(attr['TANGENT'],4)[:,:3]
            t[hand] -= normal[hand]*(normal[hand]*t[hand]).sum(1,keepdims=True)
            t[hand] /= np.linalg.norm(t[hand],axis=1,keepdims=True)
    rig.body = bytes(body)
    rig.mesh['extras']['handSculpt'] = 1


def curl(rig,graph,name,sign):
    """Counter the shortening of a blended hinge without swelling its crease."""
    levels = ['Proximal','Intermediate','Distal']
    ids = [rig.names.index(name+k) for k in levels]
    fingers = [((rig.j==i)*rig.w).sum(1) for i in ids]
    x,y,z = rig.rest.T
    out = np.zeros_like(rig.rest)
    if name.endswith('Thumb'):
        # Relax the web in opposition, then convert the change back to
        # the garment's bind frame so it follows the moving wrist.
        turns = [[.22,-.39,-1.08],[.22,.31,-.04],[0,.75,0]]
        pose = {name+level:Rotation.from_euler('XYZ',[a,sign*b,sign*c]).as_rotvec()
                for level,(a,b,c) in zip(levels,turns)}
        base,m = rig.pose(pose)
        weight = ramp(670,708,sign*x)*ramp(754,728,sign*x)*ramp(12,41,z)
        v = base.copy()
        for _ in range(12):
            v += .45*weight[:,None]*(graph@v-v)
        return np.linalg.solve(m,(v-base)[:,:,None])[:,:,0]

    # A two-bone blend at angle a contracts distances in the bending
    # plane by sqrt(1-4*w*(1-w)*sin(a/2)^2). Recover the dorsal radius
    # around each actual pivot. The thinner inside is left compressible.
    for i,angle,gain in [(0,72,.68),(1,93,.92),(2,56,.76)]:
        w = sum(fingers[i:])
        centre = -rig.ib[ids[i],:3,3]
        h = y-centre[1]
        u = x-centre[0]
        joint = ramp(23,10,abs(u))*ramp(16,9,abs(z-centre[2]))
        shrink = np.sqrt(1-4*w*(1-w)*np.sin(np.radians(angle/2))**2)
        out[:,1] += gain*joint*(1/shrink-1)*h*ramp(-3,8,h)
    for _ in range(5):
        out += .35*(graph@out-out)
    return out
