"""Ink in the developed PVC blank. Coordinates in mm. No model-space displacement."""
# From the S18 print artwork (print18.py). No perforations in the live texture.
import numpy as np
from scipy.interpolate import PchipInterpolator

def s(a,b,t):
 r=np.clip((t-a)/(b-a),0.,1.)
 return r**3*(10+r*(-15+6*r))

def G(*args):return np.exp(-sum(t*t for t in args))
def mono(t,p,q):return PchipInterpolator(p,q)(np.clip(t,p[0],p[-1]))
def blend(a,b,t):return np.asarray(a)+(np.asarray(b)-a)*t[:,None]
def spot(x,y,w,h):return G(x/w,y/h)
def lids(x,y):
 # Upper and lower canthi are independent splines.
 a=[21.8,23.2,24.5,26,28,31,34,37,40,43,46,48,50,52,53.6,56]
 top=mono(x,a,[-10.5,-8,-4.9,-1.8,1.35,5.1,7.49,8.62,9.,8.61,7.31,5.91,4.04,2.56,2.13,2.28])
 low=mono(x,a,[-10.6,-10.5,-10.1,-9.7,-9.31,-9.06,-9.17,-9.24,-8.78,-7.76,-5.54,-3.15,-.32,1.25,1.88,2.2])
 v=y-177.15
 return v-top,low-v
def print_eye(pos,side):
 xx,y,_=pos.T
 x=(xx-36.37)*side
 Y=y-177.15
 t=np.arctan2(Y,x)
 r=np.hypot(x,Y)
 a,b=lids(xx,y)
 P=np.maximum.reduce([a,b,22.2-xx,xx-53.2])
 outer=s(47,54,xx)
 hurt=s(28,21,xx)
 ct=P*(1-.31*outer-.23*hurt)
 ed=blend([.79,.714,.629],[.26,.202,.162],s(2.65,.23,ct))
 ed=blend(ed,[.031,.020,.016],s(.89,-.19,ct))
 ed=blend(ed,[.007,.005,.005],s(.1,-.73,ct))
 # Moist corner and narrow tawny crescent between the limbal ring and upper lid.
 tars=s(-.58,-1.82,a)*s(-.32,-1.21,b)
 ed=blend(ed,[.018,.012,.010],tars*.78)
 ed=blend(ed,[.076,.032,.019],G((xx-25.8)/2.6,(Y+7.6)/1.75)*tars)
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
 lum*=1-.55*s(-4.,-.15,a)
 iris*=lum[:,None]
 iris=blend(iris,[.006,.005,.005] if side>0 else [.012,.005,.001],s(.58,.985,z+.29*fringe))
 iris=blend(iris,[.006,.005,.006],s(radius-.16,radius+.26,r))
 iris=blend(iris,[.004,.004,.005],s(pupil+.23,pupil-.22,r))
 ed=blend(ed,[.012,.006,.004],s(1.75,-.2,P)*s(-1.66,-.4,P))
 ed=blend(ed,[.085,.052,.04],s(45.4,49.,xx)*s(-.43,-2.,a)*s(-.32,-1.97,b))
 ed=blend(ed,[.009,.005,.004],s(-1.32,-.45,P))
 ink=blend(ed,iris,s(radius+.57,radius-.07,r)*s(-.14,-1.44,a)*s(-.21,-.87,b))
 # Paired catchlights on the same side of the irises.
 lit=s(-.02,-1.26,P)
 ink+=spot(x+1.7,Y-2.4,6.25,2.84)[:,None]*[.022,.028,.036]*lit[:,None]
 ink+=spot(x-3.,Y+3.6,2.31,.63)[:,None]*[.056,.071,.096]*lit[:,None]
 glow=spot(x+1.82,Y-2.67,2.4,1.75)
 highlight=s(1.69,.85,np.hypot((x+1.79)*.85,Y-2.54))+.89*s(.96,.23,np.hypot(x-.65,Y-3.16))
 ink+=.28*glow[:,None]
 ink=blend(ink,[1.,1.,1.],np.clip(highlight,0,1))
 return np.clip(ink,0,1)
