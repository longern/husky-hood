"""Skinned plume. The bands and brush tips turn with the tail, including the underside."""
import numpy as np
from scipy.interpolate import CubicSpline

from geometry import TAU, PI, mix, norm, profile, smooth, v3, Patch, lock, binding
from avatar import TAIL, COAT, LIGHT, GOLD

spine=CubicSpline(np.linspace(0,1,len(TAIL)),TAIL,bc_type="natural")
radii=profile([[0,49,43],[.11,63,64],[.26,98,91],[.44,134,121],
               [.61,171,142],[.71,165,130],[.83,134,108],[.91,79,65],[1,.16,.16]])


def tail_body(u,v):
    a=TAU*u
    tangent=norm(spine(v,1))
    toward=norm(np.cross(tangent,[0,1,0]))
    down=np.cross(tangent,toward)
    h,w=radii(v).T
    return spine(v)+down*(h*np.sin(a))[...,None]+toward*(w*np.cos(a))[...,None]


def patch(u,v):
    depth=np.sin(TAU*u)
    edge=.19-.11*v+.046*np.sin(10*v+1)
    for p in [.32,.49,.64,.8]:
        edge+=.17*smooth(0,1,(v-p)/.09)*smooth(p+.1,p+.09,v)
    cream=smooth(edge-.022,edge+.022,depth)
    join=.813+.031*depth+.017*np.sin(23*depth)+.012*np.sin(6*depth)
    tip=smooth(join-.003,join+.003,v)*smooth(.45,.29,depth)
    return mix(mix(COAT,LIGHT,cream),GOLD,tip)


def skin(v):
    return binding(v,*[(i/6,f'Tail{i:02d}') for i in range(7)])


def plume(m):
    plume=Patch(44,72,tail_body)
    m.panel(plume,patch,(432,644),skin(plume.v),"Brush")
    # Bind adjacent brush tips to the same smoothly changing joint frame.
    for k,(angle,root,end,reach) in enumerate([
        (.25,.18,.29,34),(.25,.27,.408,40),(.25,.38,.52,49),
        (.23,.50,.649,39),(.26,.59,.748,43),(.25,.70,.845,32),
        (.25,.79,.913,27),(.25,.86,.969,20),
        (.75,.19,.30,29),(.75,.30,.42,26),(.75,.45,.58,36),
        (.75,.56,.69,24),(.75,.68,.808,34),(.75,.775,.91,30),
        (.75,.82,.978,43),(.75,.89,1.,13)
    ]):
        base=tail_body(angle,root)
        mid=tail_body(angle,(root+end)/2)
        tip=tail_body(angle,end)
        normal=norm(mid-spine((root+end)*.5))
        a=base-.44*(base-spine(root))
        b=mid+normal*22
        c=tip+normal*reach
        key='Snow tuft' if angle<.5 else ('Fur' if end<.905 else 'Marigold')
        f=lock(a,b,c,50 if end<.86 else 41,63 if end<.86 else 45)
        m.add("Tuft "+key,key,f,skin(root+(end-root)*f.v))
