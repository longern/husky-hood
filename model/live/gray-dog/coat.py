"""One skinned surface runs from the ankles to the neck.

Each half has a continuous outer silhouette and its own leg opening. Both
seam columns meet on the midline above the crotch with equal weights.
"""
import numpy as np

from avatar import BLUE, COAT, LIGHT, GOLD
from geometry import PI, smooth, mix, norm, profile, v3, Patch, binding, ribbon

# height, lateral reach, inside of the shin, half-depth, sagittal centre
rise=711
sections=profile([
    [54,252,122,76,-22],[132,310,68,127,-27],[170,324,53,148,-30],[205,333,46,149,-32],
    [257,325,58,145,-30],[314,299,77,115,-25],[379,279,87,99,-1],
    [415,276,83,100,14],[459,276,73,104,31],[501,285,64,115,42],
    [568,312,40,140,34],[633,334,20,166,19],[681,338,4,172,5],
    [rise,338,0,172,-2],[769,331,0,160,-13],[815,306,0,156,-15],
    [853,269,0,154,-9],[903,208,0,148,-4],[961,163,0,136,-2],
    [1017,146,0,127,-3],[1114,133,0,118,-4],[1207,140,0,119,-6],
    [1317,166,0,131,-1],[1366,173,0,124,1],[1416,143,0,108,0],
    [1458,106,0,94,0],[1523,101,0,96,0],[1572,38,0,46,0]])

# The central bell is widest at the hips. Finish in a soft point.
bib=profile([[54,-6],[732,-3],[747,12],[780,61],[829,96],[898,119],
             [955,118],[1030,100],[1127,82],[1215,89],[1303,105],[1435,84],[1572,35]])


def form(u,v):
    # The change of topology is exactly on a sampled row.
    y=np.where(v<=.44,54+(rise-54)*v/.44,rise+(1572-rise)*(v-.44)/.56)
    w,i,d,z=sections(y).T
    q,c=np.sin(u*PI),np.cos(u*PI)
    r=smooth(rise,913,y)
    x=i+(w-i)*(q*q*(1-r)+q*r)
    across=smooth(rise,893,y)
    depth=d*c*np.sqrt(np.maximum(0,across+(1-across)*4*q*q))
    # As two ovals merge into one, keep the actual front/back reach of
    # the section. The unnormalised blend otherwise pinches the outer hip.
    blend=np.minimum(across,.8)
    envelope=(4-3*blend)/(4*np.sqrt(1-blend))
    # Once the two off-axis peaks meet, the maximum is on the
    # centreline. The two formulae have the same slope at the join.
    envelope=np.where(across>.8,np.sqrt(across),envelope)
    return v3(x,y,z+depth/envelope)


def paint(u,v):
    x,y,z=form(u,v).T
    w=sections(y)[:,0]
    front=smooth(.54,.46,u)
    # Curved flares run from the side seam to points on the thighs. The
    # orange band is continuous around the back. Blue ends at the flank.
    span=np.minimum(1,x/np.maximum(w,100))
    k=smooth(.285,.96,span)
    gold=601+77*span**2+7*smooth(.24,.5,u)
    thick=(46+29*smooth(.25,.65,u))*k**.76
    yellow=smooth(thick+2,thick-2,abs(y-gold))*smooth(.303,.471,span)
    c=mix(COAT,GOLD,yellow)
    azure=737+104*k*k
    delta=smooth(.20,.61,span)*smooth(.514,.396,u)
    blue=smooth(54*delta+2,54*delta-2,abs(y-azure))*smooth(.19,.4,span)*front
    c=mix(c,BLUE,blue)
    white=smooth(bib(y)[:,0]+2,bib(y)[:,0]-2,x)*front*smooth(729,749,y)
    c=mix(c,LIGHT,white)
    # A fork-shaped mark on the back beneath the mane.
    h=y-1095
    tip=h+.71*x+15*smooth(3,81,x)
    arrow=smooth(-16,-12,tip)*smooth(26,21,tip)*smooth(84,79,x)
    stem=smooth(20,16,x+.16*h)*smooth(-15,-7,h)*smooth(90,85,h)
    return mix(c,GOLD,np.maximum(arrow,stem)*(1-front))


def skin(x,y,side):
    influence=binding(y,(72,side+"Foot"),(194,side+"LowerLeg"),(401,"calf"),
                      (583,side+"UpperLeg"),(793,"quad"),(947,"hips"),
                      (1022,"spine"),(1163,"chest"),(1301,"upperChest"),(1440,"neck"),(1551,"head"))
    influence[side+"LowerLeg"]+=influence.pop("calf")
    thigh=side+"UpperLeg"
    influence[thigh]+=influence.pop("quad")
    medial=influence[thigh]*(1-smooth(0,127,x))*smooth(566,rise,y)
    influence[thigh]-=medial
    influence["hips"]+=medial
    return influence


def coat(m):
    for s,side in [(1,"left"),(-1,"right")]:
        g=Patch(48,100,form,closed=False)
        x,y,z=g.p.T
        weights=skin(x,y,side)
        # Use the tangent on the other side of the shared seam instead of
        # leaving a crease at the centre of the chest or the back of the leg.
        ns=g.n.reshape(101,49,3)
        ns[:44,0]=ns[:44,-1]=norm(ns[:44,0]+ns[:44,-1])
        ns[45:,[0,-1],0]=0
        ns[44,[0,-1]]=[0,-1,0]
        g.n=norm(g.n)
        if s<0:
            g.p[:,0]*=-1
            g.n[:,0]*=-1
            g.tris=g.tris[:,::-1]
        m.panel(g,paint,(389,857),weights,"Coat")
    mid=np.array([1040,1026,1012])
    depth=sections(mid)[:,2:].sum(1)
    mark=ribbon(np.c_[[0,-2.5,-1],mid,depth+1],lambda t:2*np.sin(PI*t)+.13,rows=10,cols=6)
    m.add("Navel","Ink",mark,skin(abs(mark.p[:,0]),mark.p[:,1],"left"))
