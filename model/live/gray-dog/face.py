"""Sculpted head, the asymmetric ears and the gaze/eyelid rig."""
import numpy as np

from avatar import LIGHT, COAT, GOLD, rgb
from geometry import TAU, PI, profile, smooth, mix, Patch, oval, norm
from contours import trace, fillet
from sculpt import EYE, UNIT, world, enamel
from cheeks import cheeks, marking

# Half width in drawing coordinates, anterior and posterior reach in mm.
skull=profile([[281,1,-16,17],[311,149,32,68],[361,229,60,95],
    [461,302,108,112],[555,350,148,123],[690,393,177,127],[748,391,177,123],
    [800,390,177,114],[854,386,177,106],[897,347,173,99],
    [952,297,157,82],[1020,249,139,62],
    [1076,202,110,15],[1108,123,93,-16],[1126,1,62,-61]])


def arch(sine,cosine,y,nose,nape):
    # An oval whose front sweeps from the bridge to the temples. The
    # quadratic falloff is shared across the side tangent at both ends.
    nape=nape+25*smooth(304,590,y)*smooth(1067,902,y)
    brow,orbit=.06,.14
    k=brow+(orbit-brow)*smooth(535,731,y)+.055*smooth(831,1007,y)
    radius=.5*(nose+nape)
    return nose+radius*(cosine-1-.5*k*(1+cosine)*sine**2)


def front(x,y):
    w,f,b=skull(np.clip(y,281,1126)).T
    r=np.minimum(.999,abs(x-640)/w)
    return arch(r,np.sqrt(1-r*r),y,f,b)


def opening_at(x):
    t=np.clip((x-441)/97,-1,1)
    e=np.sqrt(np.maximum(.00000025,1-t*t))
    top=722+5*t-3*e
    return top,top+(140-6*t)*e**.88,top+116*e**.88,e


longitude=profile([[0,0],[.245,.75],[.333,1.05],[.5,PI]])
latitude=profile([[0,1126],[.08,1075],[.26,901],[.66,678],[.87,412],[1,281]])


def cap(u,v):
    a=np.sign(u-.5)*longitude(np.abs(u-.5))[:,0]
    y=latitude(v)[:,0]
    w,f,b=skull(y).T
    x=640+w*np.sin(a)
    z=arch(np.sin(a),np.cos(a),y,f,b)
    # The skull turns into the nape high behind the mandible.
    y-=97*smooth(843,1118,y)*smooth(114,-40,z)+31*smooth(986,1126,y)*smooth(165,81,z)
    return world(x,y,z)


def portrait():
    """Seat the animated lenses in a continuous shell. Two support loops
    follow the lids. Keep the outer normals so the inverted MToon hull
    flows across the recess at grazing angles.
    """
    from scipy.spatial import Delaunay, cKDTree
    p=Patch(164,96,cap)
    x=441-97*np.cos(np.linspace(0,PI,43))
    top,low,_,_=opening_at(x)
    xx=np.r_[x,x[-2:0:-1]]
    yy=np.r_[top,low[-2:0:-1]]
    # Convert the contour back to the cap's parametric coordinates.
    t=np.linspace(0,1,4097)
    v=np.interp(yy,latitude(t)[:,0][::-1],t[::-1])
    lon=np.arcsin((640-xx)/skull(yy)[:,0])
    du=np.interp(lon,longitude(t*.5)[:,0],t*.5)
    loops=[np.stack((.5+sign*du,v),axis=1) for sign in (-1,1)]
    rims=[loop.mean(axis=0)+(loop-loop.mean(axis=0))*.84 for loop in loops]
    keep=np.ones(len(p.uv),bool)
    for loop in loops:
        keep&=cKDTree(loop).query(p.uv)[0]>.002
    p.uv=np.vstack([p.uv[keep],*loops,*rims])
    p.u,p.v=p.uv.T
    p.p=cap(p.u,p.v)
    du=cap(p.u+1e-5,p.v)-cap(p.u-1e-5,p.v)
    dv=cap(p.u,p.v+1e-5)-cap(p.u,p.v-1e-5)
    p.n=norm(np.cross(du,dv))
    x=640-abs(p.p[:,0])/UNIT
    h=780+(EYE-p.p[:,1])/UNIT
    top,bottom,_,_=opening_at(x)
    edge=np.minimum.reduce([h-top,bottom-h,x-344,538-x])
    p.p[:,2]-=2.55*smooth(0,16,edge)
    p.tris=Delaunay(p.uv).simplices
    return p


def mask(u,v):
    x,y,z=cap(u,v).T
    a=np.abs(x)/UNIT
    h=(EYE-y)/UNIT+780
    edge=806+57*smooth(0,196,a)-78*smooth(205,325,a)+34*smooth(325,381,a)
    white=smooth(edge-2.3,edge+2.3,h)*smooth(10,12,z-12*smooth(888,1030,h))
    return mix(COAT,mix(LIGHT,marking(x,y,z),smooth(92,116,abs(x))*smooth(28,51,z)),white)


def ears(m):
    from ears import standing, folded
    standing(m)
    folded(m)
    feather=trace((270,561),(279,528,306,503,319,497),(298,492),(316,472,343,463),
                  (314,451,309,415),(351,410),(342,391,348,365),
                  (393,368,435,398,456,427),(404,448,333,495,270,561),step=4)
    enamel(m,"Tassels",fillet(feather,7),lambda x,y:36+.22*(x-373)+.02*(y-402)+12*smooth(471,536,y),
           10,12,31,LIGHT,spacing=4)
    other=trace((826,460),(846,421,900,398,945,411),(925,445),
                (966,447,985,467),(955,490),(984,520,992,547),
                (947,530,908,484,875,476),(827,494))
    enamel(m,"Tassels",other,lambda x,y:47-.29*(x-897)+.17*(y-410)+12*smooth(468,524,y),10,14,32,LIGHT,spacing=6)


def crest(m):
    # Sweep circular rings normal to a cubic spine. Only the rear of the
    # root flares into the brow, leaving the visible tip round in profile.
    m.material("Citrine",GOLD,6.72)
    p0=world(448,506,119)
    p1=world(460,449.7,119)
    p2=world(418,393.3,119)
    p3=world(462,337,128)
    def horn(u,v):
        t=(.5-.5*np.cos(PI*v))[:,None]
        k=1-t
        axis=k**3*p0+3*t*k**2*p1+3*t**2*k*p2+t**3*p3
        tangent=norm(k*k*(p1-p0)+2*k*t*(p2-p1)+t*t*(p3-p2))
        forward=norm(np.cross([1.,0.,0.],tangent))
        side=np.cross(tangent,forward)
        a=TAU*u[:,None]
        radius=24.6*np.sin(PI*v[:,None])*(1.36-.96*t)
        c=np.cos(a)
        socket=.53*k**2*np.minimum(0,c)**2
        return axis+radius*(side*np.sin(a)+forward*(c-socket))

    for s in (1,-1):
        def mirrored(u,v):
            return horn(u,v)*[s,1,1]
        piece=Patch(44,40,mirrored,reverse=s<0).poles()
        # Direct the lower outline over the brow where the expanded
        # back of the horn would otherwise sink below the skin.
        base=piece.p+piece.n*6.3
        x,h,z=base.T
        gap=z-front(640+x/UNIT,780+(EYE-h)/UNIT)
        piece.n[:,2]+=np.clip((-gap+2)/6.3,0,2.8)*smooth(1775,1748,h)
        piece.n=norm(piece.n)
        m.add("Embers","Citrine",piece)

    from crown import crown
    crown(m)


def boat(m):
    # The large outline on the design sheet is an enlarged detail. Mount
    # a single sailboat at the outer base of the wearer's right ear.
    m.material("Canvas",rgb("d6d1cf"),6.4)
    sail=trace((148,451),(209,364),(211,477),step=4)
    enamel(m,"Sail",sail,lambda x,y:9+.53*(x-210),5,4,17,rgb("d6d1cf"),
           spacing=5,material="Canvas")
    hull=trace((104,448),(122,441,139,444),(162,455,221,464,283,479),
               (265,527,245,544,227,538),(151,536,114,500,104,448),step=5)
    enamel(m,"Paper boat",hull,lambda x,y:16+.53*(x-210),10,15,35,
           GOLD,spacing=7)
    # A low, recessed fastener connects to the concha without a hanging wire.
    m.add("Ear stud","Smoke",oval(world(195,481,-18),[5.6,5.3,23],18,12))


def head(m):
    from eyes import eyes
    base=portrait()
    def border(u,v):
        x,y,z=cap(u,v).T
        h=780+(EYE-y)/UNIT
        brow=smooth(70,112,z)*smooth(835,801,h)*smooth(313,461,h)
        bottom=smooth(124,-17,abs(x))*smooth(1517,1464,y)*smooth(121,50,z)
        return np.maximum.reduce((smooth(-65,-99,z),bottom,brow))
    m.panel(base,mask,(1152,672),"head","Mask",pressure=border)
    ears(m)
    crest(m)
    cheeks(m)
    boat(m)
    eyes(m)
