"""Silhouette, continuous coat patterns and skinned paws for 灰犬."""
import numpy as np
from scipy.interpolate import CubicSpline

from avatar import BLUE, COAT, LIGHT, GOLD, PINK, TAIL, digits
from geometry import TAU, PI, smooth, mix, norm, profile, oval, lock, v3, Patch, binding, ribbon


from coat import coat


def ruff(m):
    def add(a,b,c,w,d,name):
        g=lock(a,b,c,w,d)
        anchors=((1190,'chest'),(1348,'upperChest'),(1479,'neck'),(1576,'head'))
        m.add('Collar '+name,name,g,binding(g.p[:,1],*anchors))
    # The mane is made from large, drawable sections, not individual fibres.
    for s in (-1,1):
        def section(a,b,c,w,d,name='Fur'):
            add(*([s*x,y,z] for x,y,z in (a,b,c)),w,d,name)
        for q in [
            ((65,1455,-40),(143,1446,-34),(168,1490,-69),48,87),
            ((87,1411,-25),(132,1396,-45),(217,1416,-68),53,95),
            ((104,1382,-21),(162,1341,-30),(222,1357,-39),58,94),
            ((99,1368,4),(172,1302,9),(189,1266,-28),47,77),
            ((74,1339,-55),(139,1284,-58),(151,1236,-103),52,73),
            ((42,1390,-74),(73,1276,-138),(94,1220,-150),58,61),
            ((60,1375,50),(137,1330,82),(147,1281,98),42,59),
        ]:section(*q)
        for q in [
            ((24,1463,80),(75,1444,92),(116,1447,99),30,24),
            ((50,1413,76),(100,1397,107),(119,1364,119),43,40),
            ((49,1380,91),(106,1360,136),(131,1363,148),38,59),
            ((43,1375,108),(101,1344,159),(115,1283,176),53,52),
            ((34,1335,125),(63,1290,171),(83,1222,161),55,46),
            ((12,1356,123),(57,1290,170),(35,1183,148),45,61)
        ]:section(*q,'Snow tuft')
    add((0,1455,-79),(3,1348,-164),(16,1193,-173),119,63,'Fur')
    add((0,1475,62),(0,1428,104),(0,1401,176),65,35,'Snow tuft')
    add((0,1388,96),(-9,1300,196),(0,1162,143),88,62,'Snow tuft')


def arm(m,s,side):
    top,fore,hand=[side+k for k in ('UpperArm','LowerArm','Hand')]
    shoulder=side+'Shoulder'
    profile_arm=profile([
        [112,2,2,1354,2],[154,65,67,1354,0],[207,75,74,1353,0],[295,68,70,1356,6],
        [365,62,64,1359,13],[437,58,60,1364,20],[479,63,64,1364,20],
        [545,75,74,1367,13],[632,74,72,1368,6],[694,68,69,1367,0],[741,39,45,1366,0]])
    def form(u,v):
        a=(.5-u)*TAU
        x=112+629*v
        w,r,y,z=profile_arm(x).T
        return v3(x*s,y+np.sin(a)*w,z+np.cos(a)*r)
    def paint(u,v):
        x,y,z=form(u,v).T
        x=abs(x)
        angle=TAU*(.5-u)
        outer=np.sin(angle)
        # Two tapered commas wrapping the outer bicep.
        axial=x-26*np.cos(angle)
        white=smooth(526,533,x-24*np.cos(angle+.3)-21*outer)
        c=mix(COAT,LIGHT,white)
        for origin,color in ((318,BLUE),(371,GOLD)):
            centre=origin+14*outer+9*np.cos(2*angle+.58)
            width=18*(.62+.42*outer+.21*np.cos(angle))
            d=abs(centre-axial)
            c=mix(c,color,smooth(width+3,width-2,d)*smooth(-.78,-.04,outer))
        return c
    sleeve=Patch(40,50,form,reverse=s<0)
    def bind(x):
        return binding(abs(x),(105,shoulder),(216,top),(380,top+'__end'),(514,fore),(625,fore+'__end'),(751,hand))
    def weights(x):
        b=bind(x)
        for k in (top,fore):
            b[k]+=b.pop(k+'__end')
        return b
    m.panel(sleeve,paint,(256,396),weights(sleeve.p[:,0]),"Sleeves")
    for a in np.linspace(0,TAU,9,endpoint=False):
        def p(x,r):return [s*x,1366+r*np.sin(a),12+r*np.cos(a)]
        brush=lock(p(511,42),p(554,67),p(611+15*np.cos(3*a),87),22,28)
        m.add("Tapers","Fur",brush,weights(brush.p[:,0]))


def mitt(m,s,side):
    hand=side+"Hand"
    def pos(x,y,z):return np.array([s*x,1367+y,z])
    palm=oval(pos(749,-1,0),[100,65,108],32,20)
    m.add("Gloves","Ivory",palm,hand)
    def bean(x,y,z):
        return v3(x+s*(12*np.exp(-(z/26)**2)+8*(z/54)**2),y,z)
    m.add("Palm","Petal",oval(pos(749,-60,0),[41,14,57],26,14,bean),hand)
    # Four toes and an inner dewclaw. The individual distal phalanges,
    # coloured pads and ivory nails travel together when gripping.
    for finger,root,z in digits():
        bones=[side+finger+k for k in ("Proximal","Intermediate","Distal")]
        def bind(p):
            return binding(abs(p[:,0]),(root-35,hand),(root+3,bones[0]),(root+34,bones[1]),(root+61,bones[2]))
        end=root+24
        out=1+.10*(abs(z)/82)
        size=.91 if abs(z)>50 else 1
        toe=oval(pos(end,-6,z*out),[57*size,48*size,34*size],23,14)
        m.add("Fingers","Fur",toe,bind(toe.p))
        pad=oval(pos(end+11,-48*size,z*out),[29*size,13,23*size],19,12)
        m.add("Palm","Petal",pad,bind(pad.p))
        nail=lock(pos(end+37,12,z*out),pos(end+67,12,z*out),pos(end+79,-18,z*out),16,16)
        m.add("Finger nails","Teeth",nail,bind(nail.p))
    thumb=oval(pos(759,-28,88),[41,36,32],20,12)
    joints=[side+'Thumb'+k for k in ('Metacarpal','Proximal','Distal')]
    m.add("Fingers","Fur",thumb,binding(abs(thumb.p[:,0]),(718,joints[0]),(751,joints[1]),(791,joints[2])))
    m.add("Palm","Petal",oval(pos(766,-57,91),[22,10,19],18,11),joints[1])


def socks(m,s,side):
    shin=side+"LowerLeg"
    # Long triangular blades grow upwards from the rounded hock.
    for a in (-.26,.76,1.48,2.26,2.95,3.86,4.71,5.48):
        def p(y,r,k=0):
            return [s*(189+r*np.sin(a+k)),y,-29+(r+11)*np.cos(a+k)]
        tip=330+12*np.cos(4*a+.4)
        root=p(182,81)
        mid=p(245,158,.01)
        end=p(tip,152,-.23)
        m.add("Socks","Fur",lock(root,mid,end,60,45,(s*np.sin(a),0,np.cos(a)),arc=1.12),shin)


def feet(m,s,side):
    foot=side+"Foot"
    toes=side+"Toes"
    def p(x,y,z):return np.array([s*(189+x+.062*z),y,z])
    def dress(x,y,z):
        heel=(.00146*y*y-.341*y+7)*smooth(0,-103,z)
        instep=126*smooth(-85,74,y)*smooth(23,88,z)
        pad=20*(x/145)**2*smooth(-15,82,z)+instep
        return v3(x,np.maximum(y,-77+.000025*(x*x+z*z)),z+heel+pad+23*smooth(-14,-58,y)*smooth(12,73,z))
    upper=oval(p(0,78,-31),[149,94,136],40,24,dress)
    m.add("Slippers","Fur",upper,binding(upper.p[:,2],(42,foot),(165,toes)))
    m.add("Soles","Petal",oval(p(0,5.46,-22),[69,4.86,46],28,12),foot)
    # A flattened contact patch and a rounded crown give the toes a
    # common floor. Leave a narrow valley between adjacent toes.
    cross=profile([[23,.28,27,.26],[31,7.2,23,8.1],[43,13.6,17,13.8],
                   [54,15.1,16,17.8],[64,11.2,11,13.1],[71,.31,7,.24]])
    for i,x in enumerate([-114,-38,38,114]):
        z=164 if i in (1,2) else 133
        r=1 if i in (1,2) else .948
        def pad(u,v):
            a,b=TAU*u,PI*(v-.5)
            h=np.sin(b)
            t=np.maximum(.0001,np.cos(b))**.835
            forward=77*r*t*np.cos(a)
            y=np.maximum(1.2+.00095*forward**2,61+66*r*h)
            return p(x,0,z)+v3(35.25*t*np.sin(a),y,forward)
        toe=Patch(36,26,pad)
        m.add("Socks tips","Marigold",toe,toes)
        m.add("Soles","Petal",oval(p(x,3.64,z-3),[18,3.1,23],20,12),toes)
        def talon(u,v):
            y=47-24*np.cos(v*PI)
            w,k,d=cross(y).T
            return p(x,0,z+77*r)+v3(w*np.sin(TAU*u)-s*.036*x,y,k+d*np.cos(TAU*u))
        m.add("Toe nails","Claw",Patch(32,24,talon).poles(),toes)


def foot_support(m):
    # Sample the support function of the actual paw, including the nail tips.
    # The stage mirrors it for the opposite foot. Standard VRM hosts ignore extras.
    points=np.concatenate([g.p for parts in m.groups.values() for g,b,_ in parts
                           if "leftFoot" in b or "leftToes" in b])
    a,slope=np.meshgrid(np.arange(16)*TAU/16,[0,.075,.25,.5,1,2,5])
    normals=np.stack([np.sin(a)*slope,-np.ones_like(slope),np.cos(a)*slope],axis=2)
    support=np.unique(np.argmax(points@normals.reshape(-1,3).T,axis=0))
    ankle=m.doc["nodes"][m.bones["leftFoot"]]
    ankle["extras"]={"footSupport":np.rint(points[support]-[189,121,-29]).astype(int).tolist()}


def suit(m):
    from tail import plume
    m.material("Marigold",GOLD,8.1,shade=1)
    m.material("Claw",LIGHT,4.85)
    coat(m)
    ruff(m)
    for s,side in [(1,"left"),(-1,"right")]:
        arm(m,s,side)
        mitt(m,s,side)
        socks(m,s,side)
        feet(m,s,side)
    foot_support(m)
    plume(m)
