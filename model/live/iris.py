"""S18 iris and pupil behind a separate pair of printed eyelids."""
import numpy as np

def s(a,b,t):
 r=np.clip((t-a)/(b-a),0.,1.)
 return r**3*(10+r*(-15+6*r))

def G(*args):return np.exp(-sum(t*t for t in args))
def blend(a,b,t):return np.asarray(a)+(np.asarray(b)-a)*t[:,None]
def spot(x,y,w,h):return G(x/w,y/h)
def print_eye(pos,side):
 xx,y,_=pos.T
 x=(xx-36.37)*side
 Y=y-177.15
 t=np.arctan2(Y,x)
 r=np.hypot(x,Y)
 # Leave the iris complete behind the moving lids, so the edge of the
 # illustration never slides across the eye when tracking a sideways gaze.
 ed=blend([.032,.016,.011],[.085,.052,.04],s(40.,48.,xx))
 ed=blend(ed,[.076,.032,.019],G((xx-25.8)/2.6,(Y+7.6)/1.75))
 ed+=np.array([.21,.15,.11])*spot(xx-26,Y+7.4,.74,.31)[:,None]
 # Vary both radius and orientation of fine radial structure.
 radius,pupil=9.46,4.37
 z=(r-pupil)/(radius-pupil)
 phase=t+.023*np.sin(18*t+4*z)+.015*np.sin(7*t-3*z)
 grain=.15*np.sin(72*phase+2*z)+.12*np.cos(91*phase-4*z)+.09*np.sin(158*phase+3*z)+.071*np.cos(24*phase+6*z)
 fringe=.056*np.sin(56*phase)+.076*np.cos(23*phase)+.056*np.sin(14*t)
 if side>0:
  inner,mid,end=[.078,.142,.197],[.146,.227,.347],[.434,.554,.685]
 else:
  inner,mid,end=[.152,.044,.002],[.426,.118,.008],[.815,.329,.036]
 iris=blend(inner,mid,s(-.26,.38,z+.7*fringe))
 iris=blend(iris,end,s(.28,.79,z+fringe))
 lum=(.51+.84*s(3.9,-5.7,Y))*(1+grain+.087*np.cos(t*15+r*3)+.044*np.cos(t*257-r*8))
 lum*=1-.55*s(4.1,8.1,Y)
 iris*=lum[:,None]
 iris=blend(iris,[.006,.005,.005] if side>0 else [.012,.005,.001],s(.58,.985,z+.29*fringe))
 iris=blend(iris,[.006,.005,.006],s(radius-.16,radius+.26,r))
 iris=blend(iris,[.004,.004,.005],s(pupil+.23,pupil-.22,r))
 ink=blend(ed,iris,s(radius+.57,radius-.07,r))
 # Paired catchlights on the same side of the irises.
 lit=s(radius+.2,radius-.7,r)
 ink+=spot(x+1.7,Y-2.4,6.25,2.84)[:,None]*[.022,.028,.036]*lit[:,None]
 ink+=spot(x-3.,Y+3.6,2.31,.63)[:,None]*[.056,.071,.096]*lit[:,None]
 glow=spot(x+1.82,Y-2.67,2.4,1.75)
 highlight=s(1.69,.85,np.hypot((x+1.79)*.85,Y-2.54))+.89*s(.96,.23,np.hypot(x-.65,Y-3.16))
 ink+=.28*glow[:,None]
 ink=blend(ink,[1.,1.,1.],np.clip(highlight,0,1))
 return np.clip(ink,0,1)
