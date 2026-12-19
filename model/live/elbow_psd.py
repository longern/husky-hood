"""Elbow correctives for S18. Author in the moving hinge frame in millimetres."""
from pathlib import Path
import json

import numpy as np
from scipy.spatial.transform import Rotation

CONFIG = json.loads(Path(__file__).with_name('elbow-poses.json').read_text())
OFFSET = CONFIG['offset']  # sagittal bind angle between the two bones
PROFILES = CONFIG['profiles']   # sample, onset and end in visible degrees
PRESS = CONFIG['contact']
ANGLES = [0]+[p[0] for p in PROFILES.values()]


def ramp(a, b, x):
    u = np.clip((x-a)/(b-a), 0., 1.)
    return u*u*(3-2*u)


def weights(side, bend):
    angle = np.degrees(bend-OFFSET)
    return {side+name:ramp(a,b,angle) for name,(_,a,b) in PROFILES.items()}


def compression(side, bend):
    d = min(PRESS[-1],np.degrees(bend-OFFSET))
    step = PRESS[1]-PRESS[0]
    return {side+'ElbowPress'+str(a):max(0.,1-abs(d-a)/step) for a in PRESS}


def coefficients(samples):
    # Fit incremental displacements. Overlapping C1 ramps carry the motion
    # through the middle poses without stopping at each sculpt.
    basis = [[1.,*weights('',np.radians(d)+OFFSET).values()] for d in ANGLES]
    return np.linalg.solve(basis,np.reshape(samples,(len(basis),-1))).reshape(np.shape(samples))


def sculpt(rig, side, sign, contours, graph, degrees):
    x,y,z = rig.rest.T
    u = sign*x
    pivot = -rig.ib[rig.names.index(side+'LowerArm'),:3,3]
    idx = np.flatnonzero((u>215)&(u<650)&(y>1260))
    mirror = np.array([sign,1,1])
    t,h,f = ((rig.rest[idx]-pivot)*mirror).T
    angle = np.radians(degrees)+OFFSET
    flex = ramp(0,113,degrees)
    deep = ramp(84,125,degrees)
    m = rig.skin({side+'LowerArm':[0,-sign*angle,0]})[idx]
    # L runs across the fold, H points from the olecranon into the fold.
    rot = Rotation.from_rotvec([0,angle/2,0]).as_matrix()@np.diag(mirror)
    skin = rot@m[:,:,:3]
    rest = (rig.rest+contours)[idx]
    posed = np.einsum('ijk,ik->ij',skin,rest)+(m[:,:,3]-pivot)@rot.T
    L,sideways,H = posed.T
    lat = h/54
    front = (f+15)/51
    length = np.maximum(.45,np.hypot(lat,front))
    lat,front = lat/length,front/length
    def g(a,b):
        return np.exp(-((t-a)/b)**2)
    def ridge(centre,width,direction,spread):
        a = np.radians(direction)
        return g(centre,width)*np.exp((lat*np.sin(a)+front*np.cos(a)-1)/spread**2)
    # In the extended arm the proximal radius sits forward of the ulna.
    # Brachioradialis runs from the lateral humerus across the flexors.
    radial = ridge(75,83,55-.28*(t-40),.51)
    pronator = ridge(52,68,-50+.39*(t-12),.5)
    pad = ridge(86,77,7,.69)
    near = ramp(-92,-24,t)*ramp(208,130,t)
    thickness = (7.1+2.3*flex)*radial+5*pronator+(4.95+2.65*flex)*pad
    # Narrow the extensor side below the triceps, then restore the common
    # extensor mass further down the forearm. Keep a flat tendon at the rear.
    thickness += 2.1*ridge(80,54,120,.51)-4.1*ridge(23,43,138,.55)
    thickness -= 6.35*ridge(-47,66,182,.68)+3.6*ridge(-19,36,220,.58)
    thickness -= (3.8+1.3*flex)*ridge(26,45,177,.65)
    # Epicondyles flank the hinge. The medial landmark projects slightly more.
    thickness += 4.9*ridge(-9,23,-93,.34)+3.4*ridge(-18,24,91,.31)
    thickness -= 3.5*ridge(12,51,90,.48)
    # Model the biceps shortening, and a broader, lower brachialis below it.
    # Keep the medial attachment independent of the axillary contact solve.
    muscle = ridge(-104-17*flex,79-19*flex,5-.12*(t+110),.67)
    safe = 1-ramp(-15,-38,h)*ramp(-43,-100,t)
    thickness += safe*((15.2*flex-1.3)*muscle-
                       (2.6+1.55*flex)*ridge(-104,58,186,.63)+
                       (2.6+3.2*flex)*ridge(-66,53,50,.45)+
                       (2.2+2.4*flex)*ridge(-65,53,-51,.48))
    thickness += (3.1-1.4*flex)*ridge(-51,44,0,.47)
    thickness += 2.05*ridge(-52,50,134,.37)-2.25*ridge(-86,60,84,.28)
    local = np.column_stack([-6.5*flex*muscle*safe, lat*thickness,
                             front*thickness+near*(3.8+1.8*flex)])
    change = np.einsum('ijk,ik->ij',skin,local*mirror)
    # The tip follows the ulna past the half-angle support. It remains
    # distinct from the tendon even where both surfaces share skin weights.
    tip = ridge(-2+11*flex,23+4*flex,181,.439)
    change[:,2] -= (5.6+5.5*flex)*tip
    change[:,0] += (2.8*flex)*tip
    # As the forearm approaches the biceps, advance the inside surface and
    # spill tissue laterally on both sides of the antecubital crease.
    inner = ramp(.05,.92,front)
    change[:,2] += inner*g(-5,54)*(4.2+13.2*flex)
    change[:,1] += lat*inner*g(-1,67)*(2+6*flex+3*deep)
    # Prevent the two lips from folding through each other at deep angles.
    # A rounded minimum separation grows over the first few rings. The
    # surface on the crease centreline remains continuous.
    dist = t+3
    face = np.tanh(dist/14)
    limit = (2.15+1.1*ramp(18,100,abs(dist))-1.9*ramp(89,118,degrees))*abs(face)
    along = L+change[:,0]
    gap = (along+1.)*np.sign(dist)-limit
    blend = ramp(68,103,degrees)*ramp(.12,.72,front)*ramp(173,114,abs(t))
    change[:,0] += blend*np.tanh(dist/6)*np.logaddexp(0,-gap/1.18)*1.18
    # Relax the fold in posed space, with stronger tangential redistribution
    # where the intervening rings would otherwise compress into a narrow line.
    seam = graph[idx][:,idx]
    soften = (inner*g(-2,61)*(.22+.41*flex))[:,None]
    surface = posed+change
    for _ in range(3):
        surface += soften*(seam@surface-surface)
    change = surface-posed
    mask = ramp(-200,-142,t)*ramp(208,157,t)
    delta = np.linalg.solve(skin,change[:,:,None])[:,:,0]*mask[:,None]
    result = np.zeros_like(rig.rest)
    result[idx] = delta
    for _ in range(2):
        result = .66*result+.34*(graph@result)
    return result


def bake(rig, fields, graph):
    from elbow_contact import solve
    base = fields['ArmContours'].copy()
    for side,sign in [('left',1), ('right',-1)]:
        samples = [sculpt(rig,side,sign,base,graph,d) for d in ANGLES]
        changes = coefficients(samples)
        fields['ArmContours'] += changes[0]
        for name,change in zip(PROFILES,changes[1:]):
            fields[side+name] = change
        for d in PRESS:
            fields[side+'ElbowPress'+str(d)] = solve(rig,side,sign,d,fields)


def fit_normals(rig, fields, normal_fields, graph, normals):
    """Reconstruct normals in bent space including the changing skin gradient."""
    for side,sign in [('left',1), ('right',-1)]:
        x,y,_ = rig.rest.T
        gate = ramp(278,365,sign*x)*ramp(640,575,sign*x)*ramp(1280,1350,y)
        idx = np.flatnonzero(gate)
        keys = [side+k for k in PROFILES]
        samples = []
        for d in ANGLES:
            a = OFFSET+np.radians(d)
            mat = rig.skin({side+'LowerArm':[0,-sign*a,0]})
            point = rig.rest+fields['ArmContours']
            for k,w in weights(side,a).items():
                point += fields[k]*w
            p = np.einsum('ijk,ik->ij',mat[:,:,:3],point)+mat[:,:,3]
            n = normals(p,rig.tri)
            n = .65*n+.35*(graph@n)
            target = np.linalg.solve(mat[idx,:,:3],n[idx,:,None])[:,:,0]
            samples.append(target/np.maximum(np.linalg.norm(target,axis=1,keepdims=True),1e-9))
        fit = coefficients(samples)
        fit[0] -= rig.base_normals[idx]
        for k,values in zip(['ArmContours',*keys],fit):
            normal_fields[k][idx] += gate[idx,None]*(values-normal_fields[k][idx])

        # Only the contact region gets extra normals. Keep the underlying
        # angle field untouched outside the pressure patch.
        for d in PRESS:
            name = side+'ElbowPress'+str(d)
            a = OFFSET+np.radians(d)
            mat = rig.skin({side+'LowerArm':[0,-sign*a,0]})
            point = rig.rest+fields['ArmContours']
            for k,w in weights(side,a).items():
                point += w*fields[k]
            p = np.einsum('ijk,ik->ij',mat[:,:,:3],point)+mat[:,:,3]
            n0 = normals(p,rig.tri)
            n1 = normals(p+np.einsum('ijk,ik->ij',mat[:,:,:3],fields[name]),rig.tri)
            def local(n):
                n = .65*n+.35*(graph@n)
                n = np.linalg.solve(mat[idx,:,:3],n[idx,:,None])[:,:,0]
                return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
            normal_fields[name][idx] = local(n1)-local(n0)
