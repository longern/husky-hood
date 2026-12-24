"""Three-dimensional combed forelock, sections in eye-relative mm."""
import numpy as np
from geometry import norm, v3, Patch, PI, TAU, profile, smooth
from sculpt import EYE
from merge import skin

def crown(m):
    forms=[]
    # x, height over eyes, z, half-width, loft, direction of the crown normal.
    def tuft(name,rows):
        table=np.array(rows,float)
        stations=np.r_[0,np.cumsum(np.linalg.norm(np.diff(table[:,:3],axis=0),axis=1))]
        path=profile(np.c_[stations/stations[-1],table])
        def surface(u,v):
            t=.5-.5*np.cos(PI*v)
            x,y,z,w,r,p=path(t).T
            angle=p*(PI/180)
            along=np.maximum(.02,w)*np.sin(TAU*u)
            up=np.maximum(.02,r)*np.cos(TAU*u)
            return v3(x+along,EYE+y+up*np.cos(angle),z+up*np.sin(angle))
        g=Patch(32,30,surface,reverse=name=="Forelock").poles()
        # Leave space for the horns in the lateral edge of the fringe.
        x,y,z=g.p.T
        k=smooth(86,128,z)*smooth(187,158,y-EYE)*smooth(86,120,y-EYE)
        x*=1-.135*k*smooth(17,49,abs(x))
        forms.append(g)
    def fall(*rows):
        tuft("Forelock",rows)
    def lift(*rows):
        tuft("Top tuft",rows)
    def sweep(*rows):
        tuft("Crest",rows)
    # Root and brow curtain.
    fall((0,154,-70,0,0,0),(-5,172,-24,45,42,0),(-10,165,38,53,45,9),
         (-9,169,93,47,44,32),(-1,151,134,40,36,53),(7,126,152,27,31,65),
         (14,106,169,22,20,80),(18,85,175,12,11,91),(14,67,176,0,0,100))
    fall((-6,160,-1,0,0,0),(-19,167,43,35,30,7),(-30,172,75,32,29,22),
         (-31,160,107,24,25,44),(-35,135,136,14,20,65),(-32,123,148,10,15,78),(-25,114,157,6,9,82),(-16,104,163,0,0,86))
    fall((8,154,10,0,0,2),(16,168,68,32,31,23),(25,153,110,27,26,40),
         (34,132,137,16,19,65),(42,115,152,11,14,79),(43,107,158,9,12,84),(39,88,171,0,0,91))
    fall((7,152,14,0,0,0),(22,163,56,31,25,8),(36,172,92,24,23,20),
         (44,157,100,11,16,44),(48,151,106,8,16,48),(56,138,115,0,0,62))
    # The two points above the part sweep forward over the brow.
    lift((-14,122,21,0,0,90),(-21,161,42,42,47,90),(-35,188,53,28,50,90),
         (-29,212,66,22,38,90),(-21,226,83,14,20,90),(-10,233,91,9,13,90),(5,246,86,0,0,90))
    lift((2,135,67,0,0,90),(11,171,68,34,54,90),(14,193,64,34,51,90),
         (22,213,73,25,36,90),(28,223,77,18,28,90),(37,231,75,13,15,90),(57,239,64,0,0,90))
    # A longer cowlick turns up over the bangs. Its spine turns laterally and
    # forwards from the part so the fan reads as a tuft from either side.
    fall((-2,143,15,0,0,0),(2,175,66,30,33,9),(7,177,119,33,32,24),
         (10,166,151,30,29,19),(16,150,183,22,19,6),(20,139,202,16,13,-17),
         (25,138,212,9,8,-30),(32,149,226,0,0,-31))
    fall((-1,146,20,0,0,0),(15,171,57,28,26,10),(33,178,81,27,25,15),
         (46,193,96,21,15,20),(60,193,106,16,10,20),(81,187,111,0,0,28))
    # The roots seat in the top of the head; the occiput remains the coat colour.
    sweep((-3,146,64,0,0,0),(-7,175,15,43,35,0),(-12,178,-16,38,32,-18),
          (-13,163,-47,29,30,-29),(-8,146,-65,18,21,-57),(12,124,-78,0,0,-80))
    sweep((11,154,52,0,0,0),(15,173,14,31,31,-7),(26,169,-20,30,27,-22),
          (33,157,-44,21,21,-34),(52,141,-71,0,0,-42))
    sweep((-9,164,52,0,0,9),(-22,180,11,30,27,-3),(-26,172,-28,29,26,-13),
          (-32,164,-47,18,15,-27),(-39,152,-73,0,0,-40))

    g=skin(forms,step=1.,soft=2.17,count=18200)
    x,y,z=g.p.T
    rise=smooth(143,179,z)*smooth(86,117,y-EYE)*smooth(.49,-.16,g.n[:,1])
    g.n=norm(g.n*(1-.998*rise[:,None])+rise[:,None]*[0,.04,1])
    m.add("Forelock","Snow tuft",g)
