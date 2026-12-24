"""The pricked ear has a rolled rim. Its mate folds over at the tip."""
import numpy as np
from geometry import TAU, PI, Patch, profile, smooth, mix
from sculpt import UNIT, EYE, world
from avatar import LIGHT, COAT, GOLD

def standing(m):
    from scipy.interpolate import CubicSpline
    # The root continues into the temple behind the ear stud.
    rails=np.array([
        [91,299,299],[113,272,345],[162,242,400],[223,215,458],
        [285,194,503],[350,178,525],[403,169,517],[469,165,490],
        [520,172,470],[554,186,432],[582,209,395],
        [609,251,352],[620,302,302]],float)
    turn=np.arccos(1-2*(rails[:,0]-91)/529)
    # Trace both margins as a single C2 loop with a shared tangent at the apex.
    edge=CubicSpline(np.r_[-turn[:0:-1],turn],np.r_[rails[:0:-1,1],rails[:,2]],bc_type='periodic')
    # The two profiles bound the back and the forward roll in true side view.
    levels=np.array([
        [91,3,3],[112,-22,17],[155,-46,26],[218,-72,32],
        [276,-87,35],[338,-101,35],[405,-115,34],[454,-121,32],
        [500,-124,29],[557,-115,18],[596,-91,-3],[620,-46,-46]],float)
    th=np.arccos(1-2*(levels[:,0]-91)/529)
    env=CubicSpline(np.r_[-th[:0:-1],th],np.r_[levels[:0:-1,1],levels[:,2]],bc_type='periodic')
    # One continuous, closed, bent blade. The exterior is part of the same curved section.
    rails=np.array([
        [0.0,0.637,0.032],[0.045,0.39,0.002],[0.09,0.195,0.073],[0.14,0.069,0.205],
        [0.19,0.007,0.337],[0.213,0.0,0.395],[0.24,0.017,0.465],[0.267,0.048,0.545],
        [0.294,0.084,0.625],[0.316,0.117,0.655],[0.338,0.159,0.630],[0.37,0.205,0.591],
        [0.41,0.291,0.558],[0.451,0.417,0.528],[0.491,0.525,0.543],[0.53,0.589,0.632],
        [0.568,0.602,0.74],[0.61,0.568,0.836],[0.65,0.535,0.911],[0.692,0.543,0.974],
        [0.73,0.634,0.999],[0.77,0.772,0.959],[0.81,0.9,0.846],[0.86,0.994,0.634],
        [0.9,0.97,0.408],[0.94,0.884,0.218],[0.97,0.779,0.106],[1.0,0.637,0.032]])
    section=CubicSpline(rails[:,0],rails[:,1:],bc_type='periodic')
    def coords(u,v):
        h=355.5+264.5*np.cos(v*PI)
        t=(h-91)/529
        x0,x1=edge((v-1)*PI),edge((1-v)*PI)
        z0,z1=env((v-1)*PI),env((1-v)*PI)
        x,z=section(u).T
        # Relax both end sections to a smoothly rounded pole.
        f=(1-np.exp(-23*t))*(1-np.exp(-16*(1-t)))
        a=TAU*(u-.5)
        x=.5+f*(x-.5)+(.5-.5*f)*np.sin(a)
        z=.5+f*(z-.5)+(.5-.5*f)*np.cos(a)
        x=x0+x*(x1-x0)
        z=z0+z*(z1-z0)
        return x,h,z
    def surface(u,v):
        return world(*coords(u,v))
    def color(u,v):
        x,y,_=coords(u,v)
        t=np.clip((y-151)/125,0,1)
        reach=(1-(1-t**.74)**2)*smooth(532,410,y)**.48
        # The lateral lip turns at u=.316. Leave its complete exterior
        # charcoal, even where that lip comes around into the front view.
        low=.442-.108*reach
        high=.442+.181*reach
        sel=(u>low)&(u<high)
        line=266+.00143*(y-440)**2
        return mix(COAT,mix(LIGHT,GOLD,smooth(line-1.4,line+1.4,x)),sel)
    def border(u,v):
        # Fade the interior tangency of the broad roll inside the rim.
        return 1-.82*smooth(.232,.308,u)*smooth(.407,.325,u)
    m.panel(Patch(96,72,surface).poles(),color,(528,494),"head","Upright ear",pressure=border)


def folded(m):
    # Distance up the ear, left & right margins, height on left / mid / right
    # rails, depth, radius and bowl. The tip rolls over towards the viewer.
    stations=profile([
        [0,986,986.1,664,664,664,-15,.06,0],
        [7,907,1057,585,610,637,-18,21,4],
        [15,843,1102,503,544,598,-20,29,11],
        [25,789,1130,413,450,529,-24,34,17],
        [36,753,1138,361,345,450,-28,34,21],
        [46,744,1143,324,272,394,-26,27,14],
        [55,746,1144,314,239,366,-10,22,6],
        [63,754,1152,307,228,362,8,14,0],
        [71,783,1154,307,238,372,26,12,0],
        [79,833,1150,302,267,387,42,10,0],
        [86,886,1146,294,343,406,53,9,0],
        [92,945,1137,359,393,399,64,8,0],
        [97,1035,1134,408,400,419,71,5,0],
        [100,1115.9,1116.1,441,441,441,77,.04,0]])

    def surface(u,v):
        a=TAU*(u-.5)
        s,c=np.sin(a),np.cos(a)
        l,r,left,middle,right,z,d,bowl=stations(v*100).T
        x=(l+r)*.5+(r-l)*.5*s
        y=middle+(right-left)*.5*s+((left+right)*.5-middle)*s*s
        # The ring normal follows the rolled spine. It faces forward at
        # the root and down into the fold. Beyond it, constant depth
        # slices keep the returning edge clear of the rising surface.
        roll=PI*(.018+.482*smooth(.411,.641,v))
        ridge=np.exp(-((v-.638)/.176)**2)*smooth(.945,.85,v)
        y+=ridge*(25*np.exp(-((s-.53)/.33)**2)-3*np.exp(-((s+.17)/.22)**2))
        y-=smooth(.724,.862,v)*27*np.exp(-((x-896)/46)**2)
        y-=smooth(.74,.89,v)*12*np.exp(-((x-1093)/41)**2)
        relief=d*c*(1+.58*smooth(.7,.9,v))-bowl*np.maximum(c,0)**4
        return world(x,y+relief*np.sin(roll)/UNIT,z-13+relief*np.cos(roll)+.211*(974-x))

    def color(u,v):
        a=TAU*(u-.5)
        s,c=np.sin(a),np.cos(a)
        x,y,z=surface(u,v).T
        visible=smooth(.39,.42,c)*smooth(.62,.57,v)*smooth(0,.085,v)
        inner=640+x/UNIT
        angle=780+(EYE-y)/UNIT
        visible*=smooth(839,852,inner)
        edge=1042-.00171*(angle-412)**2
        return mix(COAT,mix(GOLD,LIGHT,smooth(edge-1.4,edge+1.4,inner)),visible)

    m.panel(Patch(68,76,surface).poles(),color,(412,462),"head","Folded ear")
