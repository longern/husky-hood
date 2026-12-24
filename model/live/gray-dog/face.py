"""Sculpted head, the asymmetric ears and the gaze/eyelid rig."""
import numpy as np

from avatar import LIGHT, COAT, BLUE, GOLD, INK, rgb
from geometry import TAU, PI, profile, smooth, mix, v3, Patch, lock, oval
from contours import trace, fillet, inside
from sculpt import EYE, UNIT, world, mirror, reflected, shell, enamel

# Half width in drawing coordinates, anterior and posterior reach in mm.
skull=profile([[281,1,-16,17],[311,163,32,78],[361,249,60,116],
    [461,324,108,132],[555,379,148,145],[703,416,177,148],[781,413,175,144],
    [872,394,165,132],[956,365,155,106],[1020,313,139,62],
    [1076,221,110,15],[1108,130,93,-16],[1126,1,62,-61]])


def orbit(x,y):
    radius=np.abs(x-640)
    shape=(8-36*smooth(87,345,radius))*smooth(403,330,radius)
    # Recess the upper temples at the two horn sockets. The roots sit
    # on the sloping forehead rather than on the forward plane of the eyes.
    brow=-25*smooth(310,418,y)*smooth(585,503,y)*smooth(312,236,radius)*smooth(49,152,radius)
    brow-=31*smooth(405,498,y)*smooth(617,557,y)*smooth(375,318,radius)*smooth(227,287,radius)
    return brow+shape*smooth(507,693,y)*smooth(949,856,y)


def facial_plane(x,y,depth,base):
    radius=abs(x-640)
    weight=smooth(494,637,y)*smooth(970,858,y)*smooth(381,320,radius)
    plane=base-.186*(np.hypot(radius,70)-70)
    return depth+(plane-depth)*weight


def front(x,y):
    w,f,b=skull(np.clip(y,281,1126)).T
    r2=np.minimum(.999,((x-640)/w)**2)
    depth=(f-b)*.5+(f+b)*.5*np.sqrt(1-r2)*(1+.23*r2)+orbit(x,y)
    return facial_plane(x,y,depth,f)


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
    z=(f-b)*.5+(f+b)*.5*np.cos(a)*(1+.23*np.sin(a)**2)
    facing=smooth(.05,.32,np.cos(a))
    height=facial_plane(x,y,z+orbit(x,y),f)
    z=z+facing*(height-z)
    # The skull turns into the nape high behind the mandible.
    y-=99*smooth(790,1118,y)*smooth(139,-33,z)
    return world(x,y,z)


def portrait():
    """Cut clean apertures for the moving iris panels, with the same
    contour as the lids. A sampled depth step causes leaks at oblique views.
    """
    from scipy.spatial import Delaunay, cKDTree
    from geometry import norm
    p=Patch(164,96,cap)
    x=441-97*np.cos(np.linspace(0,PI,43))
    top,low,_,e=opening_at(x)
    xx=np.r_[x,x[-2:0:-1]]
    yy=np.r_[top,low[-2:0:-1]]
    # Convert the contour back to the cap's parametric coordinates.
    t=np.linspace(0,1,4097)
    v=np.interp(yy,latitude(t)[:,0][::-1],t[::-1])
    lon=np.arcsin((640-xx)/skull(yy)[:,0])
    du=np.interp(lon,longitude(t*.5)[:,0],t*.5)
    loops=[np.stack((.5+sign*du,v),axis=1) for sign in (-1,1)]
    keep=np.ones(len(p.uv),bool)
    for loop in loops:
        keep&=~inside(loop,p.uv)&(cKDTree(loop).query(p.uv)[0]>.002)
    p.uv=np.vstack([p.uv[keep],*loops])
    p.u,p.v=p.uv.T
    p.p=cap(p.u,p.v)
    du=cap(p.u+1e-5,p.v)-cap(p.u-1e-5,p.v)
    dv=cap(p.u,p.v+1e-5)-cap(p.u,p.v-1e-5)
    p.n=norm(np.cross(du,dv))
    tri=Delaunay(p.uv).simplices
    centres=p.uv[tri].mean(axis=1)
    p.tris=tri[~(inside(loops[0],centres)|inside(loops[1],centres))]
    return p


def mask(u,v):
    x,y,z=cap(u,v).T
    a=np.abs(x)/UNIT
    h=(EYE-y)/UNIT+780
    edge=805+58*smooth(0,196,a)-78*smooth(205,325,a)+34*smooth(325,381,a)
    cut=17-63*smooth(890,1024,h)
    white=smooth(edge-2.3,edge+2.3,h)*smooth(cut-1,cut+1,z)*smooth(413,407,a)
    return mix(COAT,LIGHT,white)


def ears(m):
    from ears import standing, folded
    standing(m)
    folded(m)
    feather=trace((270,561),(279,528,306,503,319,497),(298,492),(316,472,343,463),
                  (314,451,309,415),(351,410),(342,391,348,365),
                  (393,368,435,398,456,427),(404,448,333,495,270,561),step=4)
    enamel(m,"Tassels",fillet(feather,7),lambda x,y:65+.23*(x-373)+.144*(y-402)+7*smooth(471,536,y),
           10,12,31,LIGHT,spacing=4)
    other=trace((826,460),(846,421,900,398,945,411),(925,445),
                (966,447,985,467),(955,490),(984,520,992,547),
                (947,530,908,484,875,476),(827,494))
    enamel(m,"Tassels",other,lambda x,y:76-.245*(x-897)+.19*(y-410)+10*smooth(468,524,y),10,14,32,LIGHT,spacing=6)


def crest(m):
    # The swept tips read as teardrops in the drawing and are round in section.
    m.material("Citrine",GOLD,6.72)
    sections=profile([[337,456,.35,133,.32],[346,451,14,132,8],[379,445,29,128,13],
                      [415,447,43,128,23],[443,454,54,128,26],[467,454,52,129,25],
                      [490,450,41,128,23],[502,448,22,128,14],[506,448,.35,128,.27]])
    for s in [-1,1]:
        def horn(u,v):
            y=421.5+84.5*np.cos(PI*v)
            x,w,z,d=sections(y).T
            a=TAU*(u-.5)
            # Flare the back of the base into the brow. Keep the front
            # silhouette independent of the volume at the socket.
            socket=4*smooth(412,452,y)*smooth(504,487,y)*np.maximum(-np.cos(a),0)**2
            return world(mirror(x+w*np.sin(a),s),y,z+d*np.cos(a)-socket)
        m.add("Embers","Citrine",Patch(40,32,horn,reverse=s<0).poles())

    sweep=trace((488,406),(505,327,557,257,646,231),(618,293),
                (676,242,724,237,755,241),(697,315),(748,300,803,328,816,351),
                (734,359),(778,385,791,438,779,475),(718,430),
                (753,480,743,544,726,568),(715,539),(701,599,673,618),
                (651,575,607,540,590,484),(594,528),(552,505,537,444,535,395),
                (526,415,525,443),(511,427,488,406),step=5)
    fore=profile([[210,19],[255,46],[308,86],[366,119],[415,136],[448,149],
                  [493,160],[546,170],[581,178],[635,186]])
    def height(x,y):
        a=abs(x-638)
        shell=fore(y)[:,0]-5*(a/151)**2-45*smooth(62,178,a)*smooth(327,446,y)
        return np.maximum(shell,front(x,y)+20)
    enamel(m,"Forelock",fillet(sweep,10.4),height,15,25,54,LIGHT,spacing=5,resolution=1.02)
    m.add("Top tuft","Snow tuft",oval([0,EYE+177,12],[58,44,87],44,24))
    back=trace((529,342),(548,295,595,263,658,257),(636,286),
               (683,276,738,313),(717,322),(768,340,778,387),(746,367),
               (752,402,717,461,670,531),(657,474),(605,451,588,397),
               (562,424),(525,396,529,360),(504,372))
    def behind(x,y):
        w,f,b=skull(np.maximum(y,281)).T
        t=np.minimum(.99,((x-640)/w)**2)
        z=(f-b)*.5-(f+b)*.5*np.sqrt(1-t)*(1+.23*t)
        k=smooth(283,342,y)
        return (-18-1.26*(y-250))*(1-k)+(z-7)*k
    enamel(m,"Crest",fillet(back,15),behind,60,19,75,LIGHT,spacing=8,resolution=.65)


def fluff(m,s):
    # Side fur grows out from the temples and wraps behind the cheeks.
    edge=trace((304,446),(287,493,248,569,207,574),(137,547),
        (148,578,169,602,187,623),(132,619),(152,670,186,693,208,706),
        (159,718),(180,738,206,745,218,749),(139,787),(151,850,194,913,225,945),
        (309,1012,390,1030),(433,930,427,798,412,650),(386,518,304,446))
    plane=reflected(edge,s)
    enamel(m,"Temple fur",plane,lambda x,y:-21+.36*(441-abs(x-640))-.036*(y-630),
           24,19,85,COAT,spacing=10,resolution=.40,
           pressure=lambda x,y:smooth(423,465,abs(x-640))*smooth(958,884,y))
    for a,b,c,w,d in [
        ((128,52,-28),(153,45,-62),(147,72,-68),22,36),
        ((126,18,-33),(153,0,-73),(144,25,-81),25,37),
        ((115,-11,-43),(130,-42,-86),(138,-18,-79),23,36)]:
        points=[[s*x,EYE+h,z] for x,h,z in (a,b,c)]
        m.add("Nape","Fur",lock(*points,w,d))


def boat(m):
    # The large outline on the design sheet is an enlarged detail. Mount
    # a single sailboat at the outer base of the wearer's right ear.
    m.material("Canvas",rgb("d6d1cf"),6.4)
    def sail(u,v):
        a=TAU*(u-.5)
        # A tapered mast and a cambered sail, seated inside the hull.
        span=32.4*(1-.997*v)
        x=211-span*(1-np.sin(a))
        y=486-118*v+.597*(x-211)
        return world(x,y,1+.345*(x-210)+6.8*np.cos(a)*(1-.986*v)**.61)
    m.add("Sail","Canvas",Patch(26,16,sail))
    hull=trace((104,448),(122,441,139,444),(162,455,221,464,283,479),
               (265,527,245,544,227,538),(151,536,114,500,104,448),step=5)
    enamel(m,"Paper boat",hull,lambda x,y:11+.345*(x-210),10,15,35,
           GOLD,spacing=7)
    # A low, recessed fastener connects to the concha without a hanging wire.
    m.add("Ear stud","Fur",oval(world(216,481,-10),[6.3,5.4,22],18,12))


def head(m):
    from eyes import eyes
    base=portrait()
    m.panel(base,mask,(1152,672),"head","Mask")
    ears(m)
    crest(m)
    for s in [1,-1]:fluff(m,s)
    boat(m)
    eyes(m)
