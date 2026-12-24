"""Canine muzzle. A closed resting seam stretches around a real hinged inner mouth."""
import numpy as np
from geometry import PI, TAU, mix, profile, smooth, v3, Patch, ribbon, lock, oval
from avatar import INK, LIGHT, BLUE, GOLD, rgb
from sculpt import UNIT, EYE, mirror, reflected, world, trace, enamel
from face import front
from contours import fillet


def whiskers(m):
    blade=trace((119,768),(172,781,207,788,238,813),(284,787,325,780,365,782),
                (458,838),(554,922),(490,1048),(472,1090,407,1087,356,1079),
                (381,1046),(332,1080,297,1085,276,1084),(302,1046),(278,1061),
                (272,1023),(237,1033,216,1037,203,1028),(209,987),
                (168,985),(190,950),(145,934,121,900,114,878),(158,856),
                (135,829,116,788,119,768),step=7)
    blade=fillet(blade,15)
    azure=trace((102,948),(184,892,266,832,324,826),(260,874,225,923,193,1010),(104,1016))
    fire=trace((186,1046),(222,943,307,860,378,865),(315,914,290,981,258,1047))
    path=profile([[70,129],[180,127],[256,113],[310,107],[390,100],
                  [432,69],[468,36],[501,8],[532,-8]])
    def z(x,y):
        a=abs(x-640)
        band=path(a)[:,0]+.035*(y-864)-20*smooth(880,1012,y)*smooth(314,401,a)
        buried=28*smooth(274,182,a)+24*smooth(849,781,y)*smooth(434,365,a)
        buried+=16*smooth(316,286,a)*smooth(876,832,y)
        return band-buried-43*smooth(945,1072,y)*smooth(397,260,a)
    def join(x,y):
        a=abs(x-640)
        outer=smooth(366,417,a)*np.maximum(smooth(817,890,y),smooth(438,503,a))
        return np.maximum(outer,smooth(1022,1072,y)*smooth(172,246,a))
    for s in [1,-1]:
        enamel(m,"Breezes",reflected(blade,s),z,16,35,78,LIGHT,
               [(reflected(azure,s),BLUE),(reflected(fire,s),GOLD)],
               spacing=9,resolution=1.13,pressure=join)


smile=profile([[0,991],[34,1003],[74,1012],[103,1011],[126,1003],[144,987],[156,965],[205,954],[245,955]])


lip_depth=profile([[0,217],[59,212],[117,201],[156,194],
                   [181,193],[206,188],[222,172],[235,142],[241,105]])


def lip(a):
    return smile(a)[...,0],lip_depth(a)[...,0]


# The stop follows the profile in the full turnaround. Its ends stay
# tangent to the face at the root and the upper lip at the other end.
bridge=profile([[780,175],[805,174],[818,174],[830,177],[847,188],[863,196],
                [881,202],[914,210],[936,216],[951,218],[971,219],[991,218],[1040,217]])


def pad(u,v):
    s=2*u-1
    a=abs(s)*241
    h,z=lip(a)
    edge=805+61*smooth(0,196,a)-100*smooth(195,339,a)
    upper=front(a+640,edge)-2.6-12*smooth(134,238,a)
    y=(1-v)*h+v*edge
    depth=z*(1-v*v)+upper*v*v+10*np.sin(v*PI)*(1-.91*s*s)
    plane=bridge(y)[:,0]-.0031*a*a
    return world(640+241*s,y,depth+(plane-depth)*smooth(127,23,a)*smooth(993,962,y))


def mandible(u,v):
    t=2*u-1
    h,d=lip(241*abs(t))
    bottom=1134-68*t*t
    b=(1-v)*PI*.828
    y=h+(bottom-h)*np.sin(b)
    # Keep the chin silhouette in front of the ruff even after shortening
    # the bridge. The return tucks under the jaw before the hinge.
    z=d-(85-38*t*t)*(1-np.cos(b))+(30-13*t*t)*np.sin(b)**2*(1-.86*np.cos(b))
    return world(640+241*t,y,z)


def jaw(p):
    _,y,z=p.T
    a=.457
    dy=y-(EYE-30)
    dz=z-98
    return v3(0,dy*(np.cos(a)-1)-dz*np.sin(a),dy*np.sin(a)+dz*(np.cos(a)-1))


def opening(p):
    # Let the lips meet at the smile corners. The chin follows the hinge.
    x,y,z=p.T
    a=abs(x)/UNIT
    angle=jaw(p)
    corner=1-smooth(102,158,a)*smooth(-151,-91,y-EYE)
    edge=smooth(-154,-106,y-EYE)
    h,_=lip(a)
    arc=np.clip(1-(a/155)**2.65,0,1)**.78
    fall=np.minimum(0,(h-960)*UNIT-75.5*arc)*smooth(158,148,a)
    dy=(1-edge)*angle[:,1]*corner+edge*fall
    return v3(0,dy,angle[:,2]*corner)*smooth(96,148,z)[:,None]


def change(p):
    x,y,z=p.T
    edge=smooth(6,63,abs(x))*smooth(103,182,z)*smooth(-21,-76,y-EYE)*smooth(-154,-112,y-EYE)
    return {"pucker":v3(-x*.19*edge,-3*edge,9*edge),"wide":v3(x*.13*edge,3*edge,0),
            "happy":v3(0,9*edge,0),"sad":v3(0,-12*edge,0)}


def nose(m):
    form=profile([[866,.35,242,.25],[870,34,244,6],[880,54,249,12],[892,59,252,18],
                  [907,55,252,21],[927,33,254,17],[943,8,255,7],[946,.35,255,.4]])
    def surface(u,v):
        y=906+40*np.cos(PI*v)
        w,z,d=form(y).T
        a=TAU*(u-.5)
        # A rounded cap and a narrow buried root. Leave clearance for
        # the reverse faces used for the native outline at oblique angles.
        c=np.cos(a)
        back=(1-.83*smooth(.0,.29,-c))*c
        return world(640+w*np.sin(a),y-7,z-29+d*back)
    def color(u,v):
        x,y,z=surface(u,v).T
        h=780-(y-EYE)/UNIT
        hole=np.hypot((abs(x)-22)/12,(h-913)/20)+smooth(227,216,z)*3
        return mix(rgb('332b29'),INK,smooth(1.1,.95,hole))
    m.panel(Patch(66,40,surface).poles(),color,(216,112),"head","Nose")
    base=oval(world(640,896,207),[8.5,15.5,22],32,24)
    m.add("Nose root","Ink",base)
    line=np.linspace(0,1,10)
    points=pad(.5+line*0,.014+.33*line)+[0,0,1]
    m.add("Philtrum","Ink",ribbon(points,3.0,rows=16))


def mouth(m):
    whiskers(m)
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
        root=np.hypot((u-.5)*6.3,(v+.12)/.466)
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
        tooth=lock(p+[0,4,-3.1],p+[0,0,-3.1],p+[0,-2,-3.1],6.8,4.3)
        m.add("Teeth","Teeth",tooth,targets={"open":v3(-s*2*tooth.v,-12*tooth.v,5*tooth.v),**change(tooth.p)})
    def tongue(u,v):
        a=2*PI*u
        r=np.maximum(.002,np.sin(PI*v))**.52
        return v3(34*np.sin(a)*r,EYE-99+10.5*np.cos(a)*r,153+51*v)
    blade=Patch(32,24,tongue,reverse=True)
    w=smooth(.2,1,blade.v)
    lift=jaw(blade.p)*.79+v3(0,-17*w,-10*w)
    m.add("Tongue","Petal",blade,targets={"open":lift,"tongueOut":v3(0,-32*w,105*w),
        "tongueUp":v3(0,21*w,2*w),"tongueDown":v3(0,-23*w,0),"tongueLift":v3(0,24*w,-6*w),
        "tongueLeft":v3(27*w,0,0),"tongueRight":v3(-27*w,0,0),
        "tongueCurlUp":v3(0,21*w**4,-8*w**4),"tongueCurlDown":v3(0,-18*w**4,-9*w**4)})
