"""Blender mesh checks or optional continuous sweeps in CPython.

blender -b --factory-startup --python-exit-code 1 -P tests/live-contact.py
python3 tests/live-contact.py --ccd  # ipctk 1.6.2
"""
from pathlib import Path
import sys

if '--ccd' not in sys.argv:
    from mathutils.bvhtree import BVHTree
import numpy as np
from scipy.spatial.transform import Rotation

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'model/live'))
from softbody import Rig, arm_pose, smooth
from arm_psd import blend, POSES
from axillary import compression
import elbow_psd
from elbow_contact import contacts, layer

rig = Rig()
x,y,z = rig.rest.T
checks = 0


def check(region,mask,pose,weights):
    global checks
    # Merge only UV duplicates. Adjacent triangles sharing an edge or vertex
    # always touch by construction, so ignore those pairs in the BVH.
    f = rig.tri[mask[rig.tri].all(1)]
    xyz = rig.pose(pose,weights)[0]
    assert len(f)>500 and np.isfinite(xyz).all()
    tree = BVHTree.FromPolygons(xyz,f,all_triangles=True)
    for i,j in tree.overlap(tree):
        if i<j and set(f[i]).isdisjoint(f[j]):
            raise AssertionError((region,weights,xyz[f[i]].mean(0),xyz[f[j]].mean(0)))
    checks += 1
    return xyz


def forearm_ring(sign, offset):
    # Keep the same material points as the arm moves. Each intersected
    # triangle supplies two consecutive endpoints of the closed section.
    h = sign*x-offset
    f = rig.tri[(h[rig.tri].min(1)<0)&(h[rig.tri].max(1)>0)]
    pairs = np.stack([f,np.roll(f,-1,axis=1)],axis=-1)
    i,j = pairs[(h[pairs[:,:,0]]*h[pairs[:,:,1]])<0].T
    t = (h[i]/(h[i]-h[j]))[:,None]
    return lambda points: points[i]*(1-t)+points[j]*t


def wrist_dimensions(ring):
    # Fit the original width and thickness axes to the bent ring, so a
    # change of orientation cannot masquerade as a loss of thickness.
    rest = ring(rig.rest)[:,[2,1]]
    fit = np.linalg.pinv(rest-rest.mean(0))
    def measure(points):
        p = ring(points)
        frame = fit@(p-p.mean(0))
        axes,_ = np.linalg.qr(frame.T)
        return np.ptp(p@axes,axis=0)
    return measure


def elbow_contact(side,sign):
    # Non-intersection on its own would also pass a gaping V-shaped fold.
    # Check projected clearance and growth of the close-contact patch on
    # the exported mesh, including the minimum between baked angles.
    samples = {}
    for degrees in [100,105,107.25,110,115,120,125]:
        bend = elbow_psd.OFFSET+np.radians(degrees)
        active = {**elbow_psd.weights(side,bend),**elbow_psd.compression(side,bend)}
        point = rig.rest+rig.keys['ArmContours']
        for key,value in active.items():
            point += value*rig.keys[key]
        _,tri,p,_,t = layer(rig,side,sign,bend,point)
        ids,coeff = contacts(p,tri,t)
        gap = (p[ids,0]*coeff).sum(1)
        assert gap.min()>.08, (side,degrees,gap.min())
        if degrees==100:
            assert gap.min()>1.
        else:
            assert gap.min()<.65, (side,degrees,gap.min())
        samples[degrees] = np.count_nonzero(gap<.65)
    assert samples[125]>samples[115]>samples[105]>0, samples


def knee_weights(side, angle):
    return {side+'KneeFlex':smooth(0,1.937,angle),
            side+'KneePress':smooth(.24,1.43,angle)*(1-smooth(1.71,2.076,angle))}


def legs(hip,other,knee,opening):
    pose,weights = {},{}
    for s,n,angle in [(1,'left',hip),(-1,'right',other)]:
        k = knee if angle else 0.
        pose[n+'UpperLeg'] = Rotation.from_euler('ZXY',[s*opening,-angle,0]).as_rotvec()
        pose[n+'LowerLeg'] = [k,0,0]
        weights[n+'HipFlex'] = smooth(0,1.309,angle)
        weights[n+'HipOpen'] = smooth(0,.471,opening)
        weights.update(knee_weights(n,k))
    weights['ThighContact'] = max(0,-opening/.07)
    check('legs',(y>320)&(y<1100),pose,weights)


def arm_fields(side,s,down,reach,roll,bend,rest,turn_offset=0.):
    pose = arm_pose(s,down,reach,bend,roll,rest,turn_offset)
    contact = smooth(1.235,1.30,down)*compression(down)
    arm_rot = Rotation.from_rotvec(pose[side+'UpperArm'])
    total = Rotation.from_rotvec(pose[side+'Shoulder'])*arm_rot
    turn = abs(total.as_euler('xyz')[0])
    alignment = (1-smooth(0,.055,abs(reach+.093)))*(1-smooth(0,.14,turn))
    contact *= alignment
    axilla = smooth(1.04,1.295,down)*compression(down)
    axilla *= (1-.76*smooth(-.093,.115,reach))*(1-smooth(.28,.7,reach))
    weights = {'ArmContours':1,side+'Axilla':axilla,side+'ArmContact':contact,
               **elbow_psd.weights(side,bend),**elbow_psd.compression(side,bend),
               side+'ArmRaise':smooth(.04,1.065,s*arm_rot.as_euler('xyz')[2])}
    turn = -total.as_euler('xyz')[0]
    weights[side+'AxillaPress'] = min(1,(1-compression(down))/(1-compression(1.36)))*alignment
    weights[side+'AxillaFold'] = smooth(.70,1.19,turn+.30*smooth(.50,.90,reach))*smooth(.50,.95,down)*smooth(.06,.44,reach)
    weights.update({side+'Sleeve'+k:w for k,w in blend([down,reach,turn,bend]).items()})
    return pose, weights


def arm(side,s,*args):
    pose,weights = arm_fields(side,s,*args)
    return check(side+' shoulder and elbow',(x*s>74)&(x*s<642)&(y>1100),pose,weights)


def armpit(side,s):
    # Track the same rear flank vertices, even if the sleeve slides across
    # them. A closed silhouette can hide a growing gap behind the fold.
    sleeve = (x*s>225)&(x*s<395)&(y>1170)
    faces = rig.tri[sleeve[rig.tri].all(1)]
    def gaps(q,ids):
        tree = BVHTree.FromPolygons(q,faces,all_triangles=True)
        return np.array([tree.find_nearest(q[i])[3] for i in ids])
    rest = arm(side,s,1.30,-.093,0,.245,1)
    ids = np.flatnonzero((x*s>100)&(x*s<210)&(rest[:,0]*s>130)&
                         (rest[:,1]>1210)&(rest[:,1]<1300)&(rest[:,2]<0))
    initial = gaps(rest,ids)
    close = initial<2
    assert close.sum()>5,(side,close.sum())
    for down in [1.33,1.354,1.36]:
        dist = gaps(arm(side,s,down,-.093,0,.245,1),ids)
        assert (dist<2).sum()>close.sum(),(side,down,close.sum(),(dist<2).sum())
        assert dist[close].mean()<1.2,(side,down,dist[close].mean())
        arm(side,s,down,-.085,0,.26,0,-.03)


def glove(side, s, raised, thumb):
    # Gloved fist, thumbs up, pointing, V sign and open hand.
    pose,weights = {},{}
    levels = ('Proximal','Intermediate','Distal')
    closed = [(69,88,51,-.6),(78,95,57,-.4),(80,95,57,1.6),(81,92,57,4.7)]
    for i,digit in enumerate(('Index','Middle','Ring','Little')):
        a,b,c,fan = closed[i] if i>=raised else (3,4,5,[12,0,-6,-10][i])
        for level,bend,spread in zip(levels,(a,b,c),(fan,0,0)):
            pose[side+digit+level] = Rotation.from_euler('ZYX',[-s*bend,-s*spread,0],degrees=True).as_rotvec()
        bend = min(1,np.radians(b)/1.53)
        weights[side+digit+'Curl'] = bend*(.24+.76*bend)
    reach = [0,.06,1,1,1][raised] if thumb else 0
    angles = [[.22+.08*reach,-.39+.21*reach,(-1.115 if not raised else -1.08)+.36*reach],
              [.22,.31+.13*reach,-.04],[0,.75,0]] if thumb else [[0,-.64,0],[0,0,0],[0,-.1,0]]
    for level,(rx,ry,rz) in zip(levels,angles):
        rotation = Rotation.from_euler('XYZ',[rx,s*ry,s*rz])
        if level=='Distal' and thumb:
            axis = np.array([1,-s*.1,s*.27])
            rotation *= Rotation.from_rotvec(.73*axis/np.linalg.norm(axis))
        pose[side+'Thumb'+level] = rotation.as_rotvec()
    weights[side+'ThumbCurl'] = min(1,-angles[0][2]/1.08)
    xyz = check(side+' glove',x*s>645,pose,weights)
    if raised==0 and thumb:
        # Follow the same dorsal and palmar vertices through flexion.
        # A flattened hinge can pass the triangle overlap check.
        for digit in ('Index','Middle','Ring','Little'):
            centre = -rig.ib[rig.names.index(side+digit+'Intermediate'),:3,3]
            a,b = [np.argmin(np.linalg.norm(rig.rest-centre-[0,h,0],axis=1)) for h in (21,-10)]
            ratio = np.linalg.norm(xyz[a]-xyz[b])/np.linalg.norm(rig.rest[a]-rig.rest[b])
            assert .80<ratio<1.1,(side,digit,ratio)


def standard_shoulder(side, sign, down, reach, turn):
    # Check the inner seam without any pose-driven field. A skin fitted
    # only to the hanging arm can fold into itself in forward reach.
    pose = arm_pose(sign,down,reach,turn_offset=turn)
    defaults = {k:w for k,w in zip(rig.keys,rig.mesh['weights']) if w}
    check(side+' standard shoulder',(x*sign>74)&(x*sign<400)&(y>1100),pose,defaults)


def sweep_contact():
    """Check moving triangles between samples as well as at the endpoints."""
    import ipctk as ipc
    mask = (abs(x)>90)&(abs(x)<376)&(y>1140)&(y<1490)
    ids,f = np.unique(rig.tri[mask[rig.tri].all(1)],return_inverse=True)
    f = f.reshape(-1,3).astype(np.int32)
    edges = np.unique(np.sort(np.vstack((f[:,[0,1]],f[:,[1,2]],f[:,[2,0]])),axis=1),axis=0)
    assert len(f)>6000
    mesh = ipc.CollisionMesh(rig.rest[ids],edges,f)
    # Ordinary VRM playback retains authored defaults and node constraints.
    # Only the enhanced pass drives custom pose-space expressions.
    defaults = {k:w for k,w in zip(rig.keys,rig.mesh['weights']) if w}
    for enhanced in (False,True):
        steps = 0
        for reach,turn in [(-.093,0),(-.08,-.035),(-.11,.04)]:
            prev = None
            for down in np.linspace(1.20,1.36,65):
                pose,weights = {},{}
                for side,sign in [('left',1),('right',-1)]:
                    bones,keys = arm_fields(side,sign,down,reach,0,.245,1,turn)
                    pose.update(bones)
                    weights.update(keys)
                q = rig.pose(pose,weights if enhanced else defaults)[0][ids]
                # IPC assumes linear vertex trajectories inside each step.
                if prev is None:
                    assert not ipc.has_intersections(mesh,q),(enhanced,reach,turn,down)
                else:
                    assert ipc.is_step_collision_free(mesh,prev,q),(enhanced,reach,turn,down)
                    steps += 1
                prev = q
        print(f'{steps} collision-free arm intervals, custom expressions {enhanced}')


if '--ccd' in sys.argv:
    sweep_contact()
    sys.exit(0)


for side,s in [('left',1),('right',-1)]:
    for raised,thumb in [(0,True),(0,False),(1,True),(2,True),(4,False)]:
        glove(side,s,raised,thumb)
    elbow_contact(side,s)
    armpit(side,s)
    for down,reach,roll in [(1.02,.52,1.23),(1.117,.346,1.228),(1.228,.206,1.184),
                             (1.31,.81,.71),(1.22,.99,.88),(1.02,1.13,1.18)]:
        standard_shoulder(side,s,down,reach,roll)
        for bend in (1.237,2.023):
            arm(side,s,down,reach,0,bend,0,roll)
    for d in range(126):
        a = elbow_psd.OFFSET + np.radians(d)
        check(side+' elbow',(x*s>278)&(x*s<636),{side+'LowerArm':[0,-s*a,0]},
              {'ArmContours':1,**elbow_psd.weights(side,a),**elbow_psd.compression(side,a)})
    # Include peak compression and the handoff to full flexion.
    for a in np.radians([0,25,45,65,80,90,98,100,103,105,108,111,114,117,119,122,125]):
        check(side+' knee',(y>310)&(y<740)&(x*s>0),{side+'LowerLeg':[a,0,0]},
              knee_weights(side,a))
    for down in np.arange(1.20,1.361,.005).tolist()+[1.301,1.302,1.303,1.304,1.306]:
        arm(side,s,down,-.093,0,.245,1)
        arm(side,s,down,-.08,0,.32,0,-.04)
    for down,reach,roll in [(1.303,-.093,0),(1.303,-.105,0),(1.303,-.083,0),
                            (1.303,-.077,0),(1.303,-.061,0),(1.303,-.119,0),
                            (1.303,-.093,.15),(1.303,-.08,.18),(1.29,-.13,.1),
                            (1.36,.42,1),(.632,.29,1),(-1.15,0,0)]:
        arm(side,s,down,reach,roll,2.,0)
    for t in np.linspace(0.,1.,21):
        arm(side,s,1.303-.671*t,-.093+.383*t,t,.245+1.665*t,1.-t)
    for turn in np.linspace(-1.10,1.40,11):
        arm(side,s,.07,.08,0,1.76,0,turn)
    for down,reach,turn,bend in POSES.values():
        arm(side,s,down,reach,0,bend,0,turn)
    for down,reach,turn in [(.07,.08,1.39),(.4,.9,.5),(-.65,.15,-.7)]:
        for d in [90,105,110,115,120,122,124,125]:
            arm(side,s,down,reach,0,np.radians(d)+elbow_psd.OFFSET,0,turn)
    # Track a closed material ring, independent of the camera and the
    # orientation of the palm. Plain collision tests miss wrist collapse.
    for u in (584.5,610.5,645.5,670.5):
        ring = forearm_ring(s,u)
        def perimeter(points):
            section = ring(points)
            return np.linalg.norm(section[::2]-section[1::2],axis=1).sum()
        for angle in (-1.52,1.42):
            q,_ = rig.pose({side+'Hand':[angle,0,0]})
            ratio = perimeter(q)/perimeter(rig.rest)
            assert .95<ratio<1.04,(side,u,angle,ratio)
    # About 25 mm proximal to the wrist. A flat oval can still have an
    # acceptable perimeter, so check both dimensions during flexion.
    measure = wrist_dimensions(forearm_ring(s,645.5))
    width,depth = measure(rig.rest)
    assert 71<width<73 and 52<depth<54,(side,width,depth)
    # Pure flexion must not bend the shaft like a rubber hose. Track the
    # thickness axis in each ring, independent of its changing centre.
    for offset,limit in [(610,2),(630,8),(645,20)]:
        section = forearm_ring(s,offset)
        rest = section(rig.rest)[:,1:]
        fit = np.linalg.pinv(rest-rest.mean(0))
        for direction,label in [(-1,'Flex'),(1,'Extend')]:
            pose = {side+'Hand':[0,0,s*direction*np.radians(80)]}
            for mix in [0,smooth(0,82,80)]:
                ring = section(rig.pose(pose,{side+'Wrist'+label:mix})[0])
                axis = (fit@(ring-ring.mean(0)))[0]
                angle = np.degrees(np.arctan2(-axis[0],axis[1]))
                assert abs(angle)<limit, (side,offset,label,mix,angle)
    for direction in [-1,1]:
        label = 'Flex' if direction<0 else 'Extend'
        # Mixed axial roll and swing share a pivot. Test the default VRM
        # and the same rotations with the elastic layer enabled.
        for bend, yaw in [(36,20),(65,0),(82,0),(82,8)]:
            for roll in (-87,0,81):
                q = Rotation.from_euler('x',roll,degrees=True)*Rotation.from_rotvec(
                    np.radians([0,s*yaw,s*direction*bend]))
                samples = [{},{side+'Wrist'+label:smooth(0,82,bend)}]
                if direction>0 and bend>=65:
                    samples.append({**samples[-1],side+'PalmPress':smooth(.75,1.32,np.radians(bend))})
                for active in samples:
                    xyz = check(side+' wrist',(x*s>545)&(x*s<746),{side+'Hand':q.as_rotvec()},
                                active)
                    w,d = measure(xyz)
                    assert abs(w-width)<2 and .94<d/depth<1.03, (side,label,bend,yaw,roll,active,w,d)
        check(side+' ankle',(y<230)&(x*s>45),{side+'Foot':[-.419 if direction<0 else .559,0,0]},
              {side+'Ankle'+label:1})

for a in np.linspace(0,.07,15):
    legs(0,0,0,-a)
for hip in [.15,.48,.8,1.15,1.34]:
    for opening in [0,.17,.39]:
        legs(hip,hip,min(1.83,hip*1.4),opening)
        legs(hip,0,min(1.83,hip*1.4),opening)
for ad in [-.07,-.04]:
    for hip in [0,.01,.02,.04,.07,.19,.32]:
        legs(hip,hip,.14,max(ad,-.07+.036*smooth(0,.074,hip))*(1-smooth(.05,.48,hip)))
for s in [-1,1]:
    torso = {n:[s*.45*w,-.8*w,.5*s*w] for n,w in [('spine',.32),('chest',.38),('upperChest',.3)]}
    direction = 'Forward' if s>0 else 'Back'
    check('waist',(y>890)&(y<1330),torso,{'Waist'+direction:1,'WaistLeft' if s>0 else 'WaistRight':1})
    check('neck',(y>1320)&(abs(x)<150),{'neck':[s*.28,.10,.11]},{'Neck'+direction:1})
print(f'{checks} regional pose samples without non-adjacent triangle intersections')
