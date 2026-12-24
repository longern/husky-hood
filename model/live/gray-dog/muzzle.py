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


def jaw(p):
    _,y,z=p.T
    a=.457
    dy=y-(EYE-30)
    dz=z-98
    return v3(0,dy*(np.cos(a)-1)-dz*np.sin(a),dy*np.sin(a)+dz*(np.cos(a)-1))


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


def mouth(m):
    upper=Patch(72,33,pad,closed=False)
    m.add("Muzzle","Ivory",upper,targets=change(upper.p))
    lower=Patch(72,36,mandible,closed=False)
    motion=opening(lower.p)
    m.add("Jaw","Ivory",lower,targets={"open":motion,**change(lower.p)})
    def cavity(u,v):
        p=pad(u,np.zeros_like(u))
        return p+v3(0,1.2*(v-.5),-1.1-.3*np.sin(PI*v))
    hollow=Patch(72,18,cavity,closed=False)
    recess=-46*np.sin(PI*hollow.v)**.86*smooth(160,98,abs(hollow.p[:,0])/UNIT)
    # The base of the tongue stays attached to the lower lip as it opens.
    # The articulated blade clears this area on protrusion.
    def interior(u,v):
        root=np.hypot((u-.5)*6.3,(v+.115-.135*smooth(.115,0,abs(u-.5)))/.45)
        c=mix(rgb("572432"),rgb("ef8e88"),smooth(1.02,.97,root))
        return mix(INK,c,smooth(0,.069,v))
    m.panel(hollow,interior,(276,121),"head","Mouth",ink=False,targets={"open":opening(hollow.p)*(1-hollow.v)[:,None]+v3(0,0,recess),**change(hollow.p)})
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
    def tongue(u,v):
        a=2*PI*u
        r=np.maximum(.002,np.sin(PI*v))**.52
        return v3(34*np.sin(a)*r,EYE-99+10.5*np.cos(a)*r,153+51*v)
    blade=Patch(32,24,tongue,reverse=True)
    w=smooth(.2,1,blade.v)
    lift=jaw(blade.p)*.79+v3(0,-17*w,-28*w)
    m.add("Tongue","Petal",blade,targets={"open":lift,"tongueOut":v3(0,-32*w,123*w),
        "tongueUp":v3(0,21*w,2*w),"tongueDown":v3(0,-23*w,0),"tongueLift":v3(0,24*w,-6*w),
        "tongueLeft":v3(27*w,0,0),"tongueRight":v3(-27*w,0,0),
        "tongueCurlUp":v3(0,21*w**4,-8*w**4),"tongueCurlDown":v3(0,-18*w**4,-9*w**4)})
