"""Skinned plume. The bands and brush tips turn with the tail, including the underside."""
import numpy as np
from scipy.interpolate import CubicSpline

from geometry import TAU, PI, mix, norm, profile, smooth, Patch
from avatar import TAIL, COAT, LIGHT, GOLD

spine=CubicSpline(np.linspace(0,1,len(TAIL)),TAIL,bc_type="natural")
radii=profile([[0,49,43],[.11,63,64],[.26,98,91],[.44,134,121],
               [.61,171,142],[.71,165,130],[.83,134,108],[.91,79,65],[1,.16,.16]])


# Position around the brush, root, ridge, half-span, lift, sweep, slant.
CLUMPS = [
    (.26,.128,.312,.147,32,.055,-.043),(.24,.211,.424,.123,47,.082,.041),
    (.25,.351,.583,.156,54,.083,.042),(.24,.537,.721,.154,44,.069,-.026),
    (.28,.704,.824,.147,36,.075,.031),(.20,.769,.888,.153,38,.051,-.034),
    (.729,.188,.363,.149,25,.046,-.049),(.77,.24,.475,.133,36,.077,.048),
    (.736,.422,.685,.148,48,.065,-.064),(.763,.74,.889,.139,31,.046,.024),
    (.55,.144,.339,.149,27,.061,.065),(.48,.26,.487,.158,44,.062,-.039),
    (.532,.413,.605,.144,46,.074,.057),(.473,.528,.76,.144,44,.069,.026),
    (.543,.702,.857,.148,38,.061,-.059),
    (-.045,.105,.302,.143,25,.044,-.044),(.035,.21,.48,.158,42,.063,.067),
    (-.044,.422,.616,.146,51,.067,.041),(.041,.553,.723,.154,46,.073,-.051),
    (-.006,.702,.847,.156,47,.054,.031),
]


def frame(v):
    d=norm(spine(v,1))
    across=norm(np.cross(d,[0,1,0]))
    return across,np.cross(d,across)


def coords(t,angle,lift=0):
    a=TAU*angle
    across,down=frame(t)
    h,w=radii(t).T
    return spine(t)+down*((h+lift)*np.sin(a))[...,None]+across*((w+lift)*np.cos(a))[...,None]


def uv(t,angle):
    return np.c_[np.arccos(-np.sin(TAU*angle))/PI,t]


def patch(u,v):
    from contours import trace,inside
    # The two sides share a continuous marking, including the inside of each lock.
    xy=np.c_[v,u]*1000
    cream=trace((-12,467),(174,492,272,586,433,606),(393,555),
                (486,548,575,613,639,605),(591,551),
                (652,582,720,557,772,536),(723,502),
                (844,483,916,458,1010,388),(1010,1010),(-12,1010),step=15)
    gold=trace((765,-10),(764,116,812,148,808,180),(751,145),
               (781,237,807,275,831,305),(773,265),
               (811,356,841,395,879,413),(839,396),
               (857,447,890,477,938,459),(1010,437),(1010,-10),step=11)
    return mix(mix(COAT,GOLD,inside(gold,xy)),LIGHT,inside(cream,xy))


def skin(v):
    # Blend through the seven existing spring joints with a C2 cubic B-spline.
    # Both flanks of a swept tip inherit the same bend at a given station.
    n=len(TAIL)
    position=np.clip(v,0,1)*(n-1)
    weights={f'Tail{i:02d}':np.zeros_like(v) for i in range(n)}
    for i in range(-1,n+1):
        d=abs(position-i)
        unit=np.where(d<=1,(4-6*d*d+3*d**3),np.maximum(0,2-d)**3)/6
        weights[f'Tail{min(max(0,i),n-1):02d}']+=unit
    return weights


def groom(u,v):
    length=np.zeros_like(v)
    rise=np.zeros_like(v)
    for angle,root,end,width,lift,sweep,lean in CLUMPS:
        peak=round((end+.23*sweep)*168)/168
        t=np.clip((v-root)/(peak-root),0,1)
        arc=(u-angle+lean*(1-t**1.35)*.92+.5)%1-.5
        across=np.abs(arc)/width
        ridge=(1-np.minimum(1,across)**1.83)**2.6
        point=(1-np.minimum(1,across)**1.36)**4.01
        fade=smooth(peak+.049-.008*point,peak,v)
        cap=(1-np.clip((v-peak)/.044,0,1))**1.79
        length+=1.075*sweep*t**2.32*point*cap
        rise+=lift*((1-(1-t)**1.65)*.64*ridge*fade+.415*t**1.42*point*cap)
    extra=(radii(v)-radii(v+length)).mean(axis=1)
    return v+length,u,rise+.17*np.maximum(0,extra)


def plume(m):
    # A closed, rounded root lies inside the pelvis. Neither end has a free rim.
    cap=6
    steps=168
    def station(v):
        return np.clip((v*(steps+cap)-cap)/steps,0,1)
    def surface(u,v):
        xyz=coords(*groom(u,station(v)))
        arc=np.minimum(1,v*(cap+steps)/cap)*PI*.5
        radius=np.maximum(.0005,np.sin(arc))[:,None]
        return spine(0)+(xyz-spine(0))*radius-39*np.cos(arc)[:,None]*norm(spine(0,1))
    core=Patch(100,steps+cap,surface).poles()
    t,a,_=groom(core.u,station(core.v))
    pilot=norm(coords(t,a)-spine(t))
    weight=.16*smooth(.01,.10,t)*smooth(1.,.98,t)
    core.n=norm(pilot*weight[:,None]+core.n*(1-weight[:,None]))
    core.uv=uv(t,a)
    m.panel(core,patch,(342,800),skin(t),"Brush")
