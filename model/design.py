"""J – traced guides in the coordinate system of Husky-F.png.
Coordinates in code are millimeters. v and s index rows of the art and the
horizontal axis of the profile respectively. Increasing z points to the snout.
"""
import sys,json
from pathlib import Path
import numpy as np
from numpy import minimum as low, maximum as high, exp, sqrt, abs, clip
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from functools import lru_cache
import trimesh as tr
src=Path(__file__).parent
data={k:np.array(v) for k,v in json.loads((src/'outline.json').read_text()).items()}
X=.533
Z=.604
def zmap(s): return (1323-s)*Z
def remap(t,lo,hi):
 q=clip((t-lo)/(hi-lo),0,1)
 return q*q*(3-2*q)
def blob(t):return exp(-(t*t))
def soft(a,b,r):
 return low(a,b)-high(r-abs(a-b),0)**2/(4*r)
def minus(a,b,r):return -soft(-a,b,r)
def union(a,b,r):return soft(a,b,r)
def spline(keys,natural=True):
 a=np.array(keys)
 f=CubicSpline(a[:,0],a[:,1:],bc_type='natural') if natural else PchipInterpolator(a[:,0],a[:,1:])
 def call(t):
  out=f(clip(t,a[0,0],a[-1,0])).astype('f')
  return out[...,0] if a.shape[1]==2 else np.moveaxis(out,-1,0)
 return call
# A common datum at the original pupil line, with additional space for the
# cranium and the front of the shoulder cut. No transform on the wearer.
registration=[[78,366],[121,342],[180,311],[226,289],[276,257.5],[343,211.5],[407,176.5],[500,126.3],[590,78.2],[627,59.5],[665,42],[711,24.5],[768,3],[812,-14]]
V=spline([q[::-1] for q in registration[::-1]],False)
Y=spline(registration,False)
def oval(u,v,w,rx,ry,rz):
 return (sqrt((u/rx)**2+(v/ry)**2+(w/rz)**2+1e-6)-1)*low(rx,low(ry,rz))
def smoothed(name,axis=1,sigma=6):
 t=data[name]
 return spline(np.column_stack((t[:,0],gaussian_filter1d(t[:,axis],sigma))),False)
halfW=spline(np.column_stack((data['front'][:,0],gaussian_filter1d(np.diff(data['front'][:,1:],axis=1)[:,0]*.5,5))),False)
back=smoothed('occiput')
inside=smoothed('pinnaInside',1,2)
earRear=smoothed('pinnaBack',1,3)
# The pressure-free eye line follows the canthi, not a scaled ellipse.
# Coordinates measured from the centre seam of the frontal drawing.
lid=spline([(40,420,0),(43,417,6.9),(52,413.4,13.25),(63,409.4,17.4),
 (74,407.1,18.25),(84,404.5,16.05),(95,401.2,10.2),(101,400.6,4.3),(102,401,0)],False)
def ocular(x,y,z):
 # Two flared almond apertures with the same fixed AM-056 pupil datum.
 U=(x-32.2)/(.504+.029*remap(z,95,104))+71
 mid,half=lid(U)
 gap=y-(176.5+(407-mid)*.502+.32)
 dx=high(abs(U-71)-31,0)*.504
 height=half*.498
 height=height+remap(gap,0,4)*(3.62*blob((U-47)/10.7)*remap(U,40,43))
 d=abs(gap)-height
 return low(d,0)+sqrt(dx*dx+high(d,0)**2+1e-5),gap,U

# A short rounded nasal cap meeting a continuous bridge. The upper
# quadrant and the longer return below the nostrils have different radii.
def nose(x,y,z):
 a=y-119.47
 rz=15.3
 depth=(z-173.95)/rz
 r=21.2-4.65*remap(y,114,97)-2.1*remap(y,121,131)
 h=a/(9.34+12.76*remap(a,0,-3))
 d=13.8*((abs(x/r)**2.32+abs(h)**2.05+depth**2+1e-8)**.5-1)
 d=soft(d,oval(x,y-103.6,z-172.45-.36*(y-103.6),12.5,9.75,9.95),5.25)
 # Recessed nostrils and short, lateral alar grooves.
 t=x-9.25
 u=y-110.35-.246*t
 v=z-183.95+.39*t-.27*u
 hole=oval(t-.068*v,u,v,4.23,4.75,10.35)
 q=clip(x-10,0,10.2)
 h=y-106.03+.29*q-.098*q*q
 b=z-184.18+.30*q+.090*q*q-.14*h
 fold=oval(x-14,h,b,6.35,1.13,4.16)
 return d,soft(hole,fold,1.35)

# Pinna sections, front and side tangencies independent.
# Use squared radii through the apex to avoid a flat, dark end cap.
earPath=spline([(181,53,6**2,0,10**2),(202,56,21**2,5,25**2),
 (215,54,29**2,9,32**2),(228,51,34.5**2,13,40**2),(242,50,38.45**2,16,40.5**2),
 (254,50,39.35**2,16.8,40.15**2),(267,50,38.3**2,16.8,37.2**2),(281,50.3,35.6**2,16.7,33.4**2),
 (293,51.2,31.8**2,18.8,28**2),(305,52.7,26.4**2,23.7,22.5**2),
 (317,53.5,19.35**2,29.8,16.6**2),(326,53.9,12.2**2,35.3,11.6**2),(333.5,54.6,0,39.4,0)])
def ears(x,y,z):
 # The forward rim rolls into a deep concha whose floor continues
 # onto the temple. The opening flares outward below the ear tip.
 cx,r2,cz,d2=earPath(y)
 u=x-cx
 flare=.23+.215*remap(y,334,285)+.062*blob((y-313)/17)
 p=z-cz+flare*u
 r2=high(.001,r2)
 e=sqrt(u*u+p*p*r2/high(d2,.001)+.0001)
 profile=(e*e-r2)/high(e+sqrt(r2),19.)
 profile+=high(y-333.5,0)*1.19+high(181-y,0)
 uu=x-54.65+.128*(y-289)
 vv=y-271+.19*(x-55)
 side=29.83-.187*(y-277)
 depth=(p-1.55)/sqrt(high(d2,1))
 blade=abs(uu/high(9,side))**2.18+abs(vv/55.2)**2.05
 hollow=.805-.174*remap(y,304,250)
 bowl=15.7*(blade+abs((depth-1.09)/hollow)**2.-1)
 bowl=-soft(-bowl,-(219+.81*(79-x)+.005*(x-62)**2-y)*.84,12.8)
 pin=minus(profile,bowl,5.1)
 return pin,bowl,depth,uu,profile
# A stack of asymmetric transverse sections. z=front and z=back are
# registered separately so the silhouette does not inherit ellipsoid arcs.
fore=spline([(226,1323),(235,1271),(251,1235),(275,1202),(303,1175),(329,1156),(353,1145),(380,1139),(403,1143),(432,1143),(465,1140),(515,1139),(551,1146),(585,1159),(614,1179),(637,1212),(667,1220),(691,1221),(732,1217),(776,1201)])
# Coronary dome is specified using squared radius at the pole.
widthTop=spline([(226,0),(232,43**2),(247,82**2),(266,110**2),(294,144**2),(320,163**2),(344,174**2),(358,177**2)])
# Half-width at each transverse tangent (mm), constrained by the
# ear tips of AM-056 around 172 and the shell seat around 155.
radius=spline([(30,60),(54,62.2),(75,68.4),(91,73.9),(110,81.4),
 (127,87.9),(141,91.15),(154,92.62),(166,92.22),(178,91.42),
 (193,87.42),(209,83.95),(220,83.46),(234,81.3),(246,77.8),(258,71.4),
 (271,55.0),(285,21.5),(290,2.5)],False)
def skull(x,y,z):
 v=V(y)
 R=radius(y)
 # Front and rear temporal arcs meet at a common lateral tangent
 # behind the eye line. A flatter cheek transitions into the socket.
 C=-7.4+4.8*remap(y,210,263)
 A=zmap(fore(v))-3.75*blob((y-176)/33)
 B=zmap(back(v))-6.2+3.7*remap(v,510,650)
 B-=6*remap(v,626,701)
 B+=6.65*remap(y,100,164)*remap(y,246,205)+3.45*remap(y,68,122)*remap(y,176,136)
 D=high(3,np.where(z>C,A-C,C-B))
 q=(z-C)/D
 base=x*x+q*q*R*R
 h=(base-R*R)/high(sqrt(base+.00001)+R,25.)
 h-=6.3*blob((z-76)/32)*blob((y-138)/38)*remap(x,29,71)
 h+=3.18*blob((z-47)/28.0)*blob((y-179)/42)*remap(x,43,76)
 pole=(x*x+.77*(z+1.8)**2+158*(y-287.55))/158
 return h+(pole-h)*remap(y,251,285)
# Upper muzzle. z measures forward extension, in millimetres.
def local(x,y,z):
 return x*(1+.059*remap(z,166,121)),y,z

bridge=spline([(82,179,34),(94,190,32.1),(103,189,28),(111,173.5,24.6),
 (118,165.4,24.15),(128,158.35,23.5),(142,149.85,23.0),(154,142.72,21.8),
 (166,135.63,20.2),(176,129.85,18.55),(182,126.55,16.7),(187,123.1,12.3)],False)
# Define the shadow line by arc length along the tapering muzzle.
lipcurve=spline([(76,85),(89,89.2),(99,91.95),(109,89.1),(120,83.6),
 (131,80.2),(142,79.5),(152,80.25),(162,82.7),(174,87)],False)
def lips(x,y,z):
 rise=5.2*blob(x/13.35)*remap(z,123,155)
 return y-lipcurve(z)-rise-2.9*remap(x,24,39)*remap(z,108,139)
def muzzle(x,y,z):
 roof,w=bridge(z)
 floor=101.25
 ridge=oval(x,y-(roof+floor)*.5,high(0,high(93-z,z-179)),w,(roof-floor)*.5,10.0)
 k=clip((z-97)/66,0,1)
 wing=oval(x,y-112+10.7*k,high(high(93-z,z-125),0),51.4-16.8*k,36-11*k,34.2)
 # A broad transition above, two distinct convex lip rolls below.
 cx=16.8+.104*(y-105)-.105*(z-144)
 def lobe(t):
  return oval(t,y-104.25+.036*(z-144),z-144.6+.255*t,23.45,29.05,28.6)
 pad=soft(lobe(x-cx),lobe(-x-cx),7.3)
 # Curved underside of the paired upper lips returns to the corner.
 pad+=2.05*remap(x,23,40)*remap(y,99,77)*remap(z,112,142)
 pad+=1.88*blob(x/9.)*remap(z,140,165)
 # Retain a continuous dorsal plane above the leather and return the
 # cheek under its alar wings. No separate spherical cap on the bridge.
 seat=z-174.2-9.1*remap(y,101,129)+.012*x*x
 ridge=-soft(-ridge,-seat,4.6)
 upper=soft(soft(wing,pad,14.7),ridge,11.8)
 recess=lips(x,y,z)
 # The chin sweeps into the underside of the jaw on a shallow shelf.
 jaw=oval(x,y-80.65-.029*(122-z),high(0,high(z-117,88-z)),37.4-.156*(z-112),20.25,38.6)
 upper=-soft(-upper,recess-1.61,6.2)
 lower=-soft(-jaw,-recess-.94,5.5)
 core=oval(x,y-98.4,high(high(89-z,z-114),0),36.4,26,43.1)
 return soft(soft(upper,lower,6.77),core,5.35)
def form(x,y,z):
 v=V(y)
 face=skull(x,y,z)
 t=x-33
 eyeheight=y-176.5-.153*t
 cut,b,U=ocular(x,y,z)
 # Arch from the inner orbital angle to the zygoma, a roll above
 # the eyelid and a shallow valley running diagonally under the eye.
 peak=199.25+.10*t-.0138*t*t
 face+=remap(z,28,79)*(
    -5.25*blob((t+1.5)/24.3)*blob((y-peak)/19.4)
    -3.6*blob((t+5)/17.6)*blob((y-211)/23)
    +2.66*blob(t/23)*blob((eyeheight-1.1)/10.8)
    +3.65*blob((x-49)/15.5)*blob((eyeheight+.6)/12.3)
    -2.65*blob((x-37.3)/22)*blob((eyeheight+13.1)/12.4)
    +4.5*blob((x-51.6-.46*(y-155))/13.95)*blob((y-152)/25)
    -7.05*blob((x-65-.11*(y-148))/17.45)*blob((y-146)/30.5)
    +2.65*blob(x/8.4)*blob((y-199)/22))
 # The outer brow ends in a soft temporal plane.
 face+=2.7*blob((x-64)/15)*blob((y-208)/26)*remap(z,20,49)
 face+=1.05*blob((cut-4.8)/4.3)*remap(z,76,95)*remap(b,1,6)
 face-=1.4*blob((cut-1.05)/3.2)*remap(z,72,94)
 X,Y,Z=local(x,y,z)
 h=soft(face,muzzle(X,Y,Z),22.6)
 gap=lips(X,Y,Z)
 end=blob((Z-102.5)/7.5)
 region=remap(Z,96,104)*remap(Z,171,157)*remap(x,52,43)
 h+=(1.75+2.15*end)*blob((gap+.06)/(1.68+end*.44))*region*remap(h,-7.2,-2.8)
 h-=2.4*blob((gap-7.85)/11.9)*blob((x-33.6)/13.8)*blob((Z-126)/32)
 h+=1.08*blob(x/1.28)*remap(Z,156,167)*remap(Y,81,87)*remap(Y,106,97)
 pin,bowl,d,u,outer=ears(x,y,z)
 h=soft(h,pin,15.4+5.2*remap(z,12,-17))
 h+=1.56*blob((x-39.9)/12.8)*blob((y-275)/19.5)*remap(z,23,46)
 # A sweeping return along the anterior ear root continues onto the
 # side of the skull. Avoid a step where the temple meets the inner rim.
 h+=1.1*blob((x-63)/19)*blob((y-240+.65*(x-65))/13)*remap(z,24,52)
 a,air=nose(X,Y,Z)
 h=soft(h,a,2.6+2.25*remap(y,118,128))
 # Shallow change of curvature at the front edge of the bridge.
 h+=.69*blob((z-180.4)/5.85)*remap(y,121,126)*remap(x,17,5)
 h=minus(h,air,1.49)
 h+=.7*blob(x/1.14)*remap(Z,175,182)*remap(Y,111,102)
 return h
