"""Two continuous pinnae. The left ear rolls forwards and falls under its own tip."""
import numpy as np
from geometry import TAU, PI, Patch, profile, smooth, mix
from sculpt import UNIT, EYE, world
from avatar import LIGHT, COAT, GOLD
from contours import inside, trace


def standing(m):
    # Height, outside and inside rail, centre plane, half thickness, conchal depth.
    sections=profile([
        [91,298.9,299.1,-68,.06,0],[98,286,320,-68,8,0],
        [121,266,355,-67,22,3],[164,242,401,-62,31,11],
        [211,220,446,-54,39,26],[275,197,501,-42,45,35],
        [338,181,554,-30,41,34],[401,172,561,-20,44,34],
        [452,170,527,-16,48,33],[508,201,485,-16,50,25],
        [550,245,448,-16,41,17],[590,332,354,-16,8,0],
        [592,342.9,343.1,-16,.05,0]])

    def surface(u,v):
        h=341.5+250.5*np.cos(v*PI)
        l,r,axis,d,bowl=sections(h).T
        a=TAU*(u-.5)
        s,c=np.sin(a),np.cos(a)
        x=(l+r)*.5+(r-l)*.5*s
        # The ear opens anterolaterally. The outer rim sits behind the
        # inner one, and the cup is widest just above the temporal root.
        z=axis+.28*(x-307)+1.13*d*c-.93*bowl*np.maximum(c,0)**4
        z+=28*smooth(435,91,h)
        return world(x,h,z)

    inner=trace((212,475),(211,372,244,214,303,153),(360,238,393,333,420,455),
                (352,529),(271,505,217,480))
    def color(u,v):
        x,y,z=surface(u,v).T
        xy=np.stack([640+x/UNIT,780+(EYE-y)/UNIT],1)
        mask=inside(inner,xy)&(abs(u-.5)<.25)
        edge=260+.00145*(xy[:,1]-440)**2
        return mix(COAT,mix(LIGHT,GOLD,smooth(edge-1.4,edge+1.4,xy[:,0])),mask)

    m.panel(Patch(68,64,surface).poles(),color,(489,366),"head","Upright ear")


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
