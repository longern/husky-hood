"""Canine muzzle. A closed resting seam stretches around a real hinged inner mouth."""
import numpy as np
from geometry import PI, TAU, mix, profile, smooth, v3, Patch, ribbon, lock, oval
from avatar import INK, rgb
from sculpt import UNIT, EYE, world
from face import front


smile=profile([[0,991],[34,1003],[74,1012],[103,1011],[126,1003],[144,987],[156,965],[205,954],[245,955]])


lip_depth=profile([[0,230], [38,228.8], [76,224.2], [118,209.7], [156,190.5],
                   [181,174], [206,153.9], [222,135.4], [235,108.5], [241,81]])


def lip(a):
    return smile(a)[...,0],lip_depth(a)[...,0]


# The stop follows the profile in the full turnaround. Its ends stay
# tangent to the face at the root and the upper lip at the other end.
bridge=profile([[780,163],[796,173],[803,176],[818,193],[833,210],[848,215],
                [864,216],[881,217],[904,222],[921,229],[940,235],[953,235],[972,233],[991,230],[1040,225]])


def pad(u,v):
    s=2*u-1
    a=abs(s)*241
    h,z=lip(a)
    edge=802+83*smooth(0,184,a)-25*smooth(223,295,a)
    upper=front(a+640,edge)-2.6-12*smooth(134,238,a)
    y=(1-v)*h+v*edge
    depth=z*(1-v*v)+upper*v*v+10*np.sin(v*PI)*(1-.91*s*s)
    plane=bridge(y)[:,0]-.001432*a*a
    # Return the entire top row to the inset on the mask, even where
    # the arched bridge projects further than the cheek.
    weight=smooth(127,23,a)*smooth(993,962,y)
    return world(640+241*s,y,depth+(plane-depth)*weight*smooth(1,.74,v))


underjaw=profile([[0,0,0],[.09,.295,.041],[.21,.621,.144],
                  [.34,.856,.249],[.485,.975,.341],[.603,1,.39],
                  [.691,.895,.505],[.766,.72,.637],[.91,.49,.882],[1,.317,1]])


def mandible(u,v):
    t=2*u-1
    h,d=lip(241*abs(t))
    bottom=1129-66*t*t
    fall,retreat=underjaw(1-v).T
    y=h+(bottom-h)*fall
    z=d-(d-19-22*t*t)*retreat
    return world(640+241*t,y,z)


def opening(p):
    x,y,z=p.T
    a=abs(x)/UNIT
    # The whole chin rotates. The soft corner of each lip closes
    # progressively as it approaches the side of the muzzle.
    h,_=lip(a)
    drop=np.maximum((EYE-y)-(h-780)*UNIT,0)
    progress=smooth(0,53,drop)
    corner=np.maximum(0,1-(a/157)**2.48)**.83
    spread=corner+(1-corner)*progress*smooth(241,118,a)
    angle=.365*spread*smooth(58,134,z)
    dy=y-(EYE-53)
    dz=z-63
    return v3(0,dy*(np.cos(angle)-1)-dz*np.sin(angle),dy*np.sin(angle)+dz*(np.cos(angle)-1))


def change(p):
    x,y,z=p.T
    edge=smooth(6,63,abs(x))*smooth(103,182,z)*smooth(-21,-76,y-EYE)*smooth(-154,-112,y-EYE)
    return {"pucker":v3(-x*.19*edge,-3*edge,9*edge),"wide":v3(x*.13*edge,3*edge,0),
            "happy":v3(0,9*edge,0),"sad":v3(0,-12*edge,0)}


def nose(m):
    # Broad upper edge, narrow tip tucked into the top of the muzzle.
    form=profile([[866,0,223,0,0],[871,32,227,10,1.4],[880,51,231,15,2],
                  [893,59,232,20,3],[904,58,234,21,3.5],[917,47,239,14,3.3],
                  [932,26,243,6,1.5],[940,10,244,2,1],[942,0,244,0,0]])
    def surface(u,v):
        y=904+38*np.cos(PI*v)
        w,z,front,back=form(y).T
        a=TAU*(u-.5)
        c=np.cos(a)
        return world(640+w*np.sin(a),y,z+c*np.where(c>0,front,back))
    def color(u,v):
        x,y,z=surface(u,v).T
        h=780-(y-EYE)/UNIT
        hole=np.hypot((abs(x)-22)/12,(h-919)/18)+smooth(239,234,z)*2
        return mix(rgb('332b29'),INK,smooth(1.1,.95,hole))
    m.panel(Patch(66,40,surface).poles(),color,(216,112),"head","Nose")
    base=oval(world(640,905,224),[9,15.4,21],32,24)
    m.add("Nose root","Ink",base)
    line=np.linspace(0,1,10)
    points=pad(.5+line*0,.014+.33*line)+[0,0,1]
    m.add("Philtrum","Ink",ribbon(points,3.0,rows=16))


def palate(m):
    # Trace the floor, back and roof from one lip to the other. Give the
    # tongue an actual pocket behind the seam, including at rest.
    section=profile([[0,-.55,1.1],[.08,-13,16],[.22,-25,40],[.35,-24,67],
                     [.49,-5,78],[.63,21,72],[.8,29,42],[.94,14,14],[1,.55,1.1]])
    def cavity(u,v):
        p=pad(u,np.zeros_like(u))
        y,d=section(v).T
        span=smooth(157,85,abs(p[:,0])/UNIT)
        return p+v3(0,y*span+1.1*(v-.5)*(1-span),-1-(d-1)*span)
    hollow=Patch(72,30,cavity,closed=False)
    def interior(u,v):
        return mix(INK,rgb("572432"),smooth(0,.048,v))
    p=hollow.p
    travel=opening(p)*smooth(.72,.21,hollow.v)[:,None]
    m.panel(hollow,interior,(276,121),"head","Mouth",ink=False,targets={
        "open":travel,**change(p)})


def tongue(m):
    # Rounded cross sections from the root to a sealed tip. The three
    # absolute poses share the same rings so that interpolation preserves
    # the underside as it passes over the lower lip.
    def ray(u,v):
        t=(1-np.cos(PI*v))*.5
        r=np.sqrt(np.maximum(0,1-(2*t-1)**4))
        a=TAU*u
        return t,r*np.sin(a),r*np.cos(a)

    def stowed(u,v):
        t,x,h=ray(u,v)
        y=1526+18*smooth(.33,.96,t)+2*np.sin(PI*t)**2
        return v3(23*x,y+1.7*h-4*x*x,165+44*t)

    blade=Patch(32,30,stowed,reverse=True).poles()
    t,x,h=ray(blade.u,blade.v)
    bend=smooth(.32,1.04,t)
    tip=smooth(.57,1.05,t)
    relaxed=v3(31*x,1477+13*smooth(.1,.9,t)+9*h-2.5*x*x,159+31*t)
    # At 82% jaw opening the lower lip is at z=209.8 mm.
    lifted=v3(31*x,1490+10*smooth(.08,.91,t)+9.4*h-2.5*x*x,160+50*t)
    drape=1486+8*smooth(0,.45,t)-39*smooth(.47,1.16,t)
    extended=v3(33*x,drape+11*h-2.5*x*x,160+114*t+6*tip*h)
    # Keep the root planted. Tilt the section through each curl so
    # the blade stays round in profile instead of flattening at the tip.
    targets={
        "open":relaxed-blade.p,"tongueOut":extended-blade.p,
        "tongueUp":v3(0,19*bend,-3*bend-2*tip*h),
        "tongueDown":v3(0,-15*tip**1.5,4*tip+1.4*tip*h),
        "tongueLift":lifted-blade.p,
        "tongueLeft":v3(27*bend,0,0),"tongueRight":v3(-27*bend,0,0),
        "tongueCurlUp":v3(0,17*t**4,-12*t**4-5*tip*h),
        "tongueCurlDown":v3(0,-15*t**5,-5*t**5+2*tip*h)}
    turns=targets.keys()-{"open","tongueLift","tongueOut"}
    blade.normal_origins=dict.fromkeys(turns,extended)
    m.add("Tongue","Petal",blade,targets=targets)


def mouth(m):
    upper=Patch(72,33,pad,closed=False)
    m.add("Muzzle","Ivory",upper,targets=change(upper.p))
    lower=Patch(72,36,mandible,closed=False)
    motion=opening(lower.p)
    m.add("Jaw","Ivory",lower,targets={"open":motion,**change(lower.p)})
    palate(m)
    t=np.linspace(0,1,54)
    edge=pad(.5+(t-.5)*.643,t*0)+[0,.1,2.1]
    lipline=ribbon(edge,lambda t:2.76+.26*np.sin(t*PI),ref=(0,0,1),rows=80)
    m.add("Smile","Ink",lipline,targets=change(lipline.p))
    for point in edge[[0,-1]]:
        corner=oval(point,[2.77]*3,14,10)
        m.add("Smile","Ink",corner,targets=change(corner.p))
    nose(m)
    for s in [-1,1]:
        p=pad(np.array([.5+.218*s]),np.zeros(1))[0]
        tooth=lock(p+[0,8,-7.6],p+[0,4.7,-6.3],p+[0,1,-6.5],5.8,3.9)
        m.add("Teeth","Teeth",tooth,targets={"open":v3(-s*2*tooth.v,-15*tooth.v,6*tooth.v),**change(tooth.p)})
    tongue(m)
