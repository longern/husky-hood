"""I – traced guides in the coordinate system of Husky-F.png.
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
lid=spline([(40,423.2,0),(43,418.8,6.2),(51,415.2,12.3),(60,412,16.1),(71,409.9,17.1),(83,406.8,15.6),(93,403.1,11.75),(100,401.5,5.8),(102,400,0)],False)
def ocular(x,y,z):
 # Register the central portion to the carrier's pupils, IPD 58.3 mm.
 # Flared, rolled opening through the wall. The inner edge remains
 # clear at the canthi and aligned with the fixed AM-056 eye line.
 U=(x-32.65)/(.502+.021*remap(z,95,104))+71
 c,b=lid(U)
 gap=(y-(176.5+(407-c)*.502+.66))
 q=(U-71)/31.
 # Extensions allow the falloff to follow both tapered ends.
 dx=high(abs(q)-1,0)*15.5
 d=abs(gap)-b*.478-(5.42*blob((U-44.8)/11.)*remap(U,40,43.2)+1.06*blob((U-65)/19.))*remap(gap,0,4)
 cut=low(d,0)+sqrt(dx*dx+high(d,0)**2+1e-5)
 return cut,gap,U
# Nasal leather, sloping in towards the philtrum. Recessed paired
# nares open towards the front, then turn into short lateral alar folds.
def nose(x,y,z):
 y=y+3.1
 a=y-115.9
 b=z-175.6-.26*a
 w=x/(20.9*(1-.205*remap(y,114,98)))
 n=2.32
 root=(abs(w)**n+abs(a/15.95)**n+abs(b/12.65)**n+1e-8)**(1/n)
 d=(root-1)*13.7
 d=soft(d,oval(x,y-104.95,z-170.9-.28*(y-105),11.,7.35,8.6),5.2)
 t=x-8.94
 u=y-112.2-.153*t
 v=z-182.95+.43*t-.31*u
 hole=oval(t-.07*v,u,v,4.03,4.38,9.34)
 # At the lateral tip both arcs turn upward around the rolled edge.
 q=clip(x-10,0,9.7)
 h=y-107.94+.27*q-.097*q*q
 k=z-182.96+.31*q+.089*q*q-.16*h
 fold=oval(x-13.5,h,k,6.,1.14,3.97)
 return d,soft(hole,fold,1.43)
# Pinna sections, front and side tangencies independent.
# Use squared radii through the apex to avoid a flat, dark end cap.
earPath=spline([(186,59,6**2,4,9**2),(204,57,23**2,6,25**2),
 (222,54,32**2,9,37**2),(246,54,39.7**2,12,46**2),
 (264,53,41.6**2,12,46**2),(278,52.8,40.4**2,13,42**2),
 (290,54,36.8**2,15,37**2),(301,55.8,30.7**2,20,31**2),
 (312,57.8,23.3**2,26,24**2),(322,59.1,16.6**2,31,16.6**2),
 (330,60,9.7**2,35.5,9.6**2),(334.7,60.3,0,37.7,0)])
# Independent fore and aft shaping from the visible ear in profile.
# The upper pole and the frontal half-widths stay registered to AM-056.
earSection=spline([(186,1,0),(221,1,0),(241,.907,0),(265,.78,.1),
 (280,.754,.5),(290,.766,1.),(300,.776,.83),(311,.82,.82),
 (321,.886,.71),(328,.949,.34),(334,1,0)],False)
def ears(x,y,z):
 x=x/.915
 cx,r2,cz,d2=earPath(y)
 thick,shift=earSection(y)
 z=cz+((z-8-shift)*1.115+4.5-cz)/thick
 u=x-cx
 # The inner rim turns outward a little farther than the original at
 # the upper third, gradually relaxing towards the root.
 flare=.231+.144*remap(y,333,291)+.092*blob((y-312)/16)
 p=z-cz+flare*u
 r2=high(.001,r2)
 e=sqrt(u*u+p*p*r2/high(d2,.001)+.0001)
 profile=(e*e-r2)/high(e+sqrt(r2),19.)
 profile+=high(y-334.7,0)*1.19+high(186-y,0)
 # Hollow behind the roll. Rounding the two lower corners avoids
 # the previous horizontal shelf where the ear meets the skull.
 uu=x-61.4+.08*(y-295)
 vv=y-276+.14*(x-61)
 side=30.8-.212*(y-280)
 depth=(p-2)/sqrt(high(d2,1))
 blade=abs(uu/high(8,side))**2.08+abs(vv/53.7)**2.1
 # Lift the floor of the concha towards its root, transitioning to
 # the forehead on a longer curve, with a distinct rim all around.
 hollow=.855-.23*remap(y,311,265)
 bowl=14.4*(blade+abs((depth-1.108)/hollow)**2.-1)
 bowl=-soft(-bowl,-(232+.66*(73-x)+.013*(x-58)**2-y)*.77,13.)
 pin=minus(profile,bowl,5.65)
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
 (193,88.52),(213,85.4),(234,82.8),(246,79.4),(258,71.4),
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
 h-=5.1*blob((z-77)/30)*blob((y-132)/34)*remap(x,29,71)
 h+=3.18*blob((z-47)/28.0)*blob((y-179)/42)*remap(x,43,76)
 pole=(x*x+.77*(z+1.8)**2+158*(y-287.55))/158
 return h+(pole-h)*remap(y,251,285)
# The nose shares H's physical coordinates and analytic surface. Blend
# the width of the cheeks into the full width of the nasal leather.
def local(x,y,z):
 return x*(1+.071*remap(z,166,121)),y,z
# Nose stop, bridge and the paired upper lips.
# Stations running forward along z in mm. The width is a half-width.
bridge=spline([(78,179,33),(94,189,31),(103,188.5,27),(111,172,24),
 (118,161.5,23),(130,152.8,22),(146,142.3,20.9),(158,135,20.0),
 (168,129,18.4),(174,126.1,17.4),(179,121.8,14.9)],False)
# The mouth seam is independent from the end of the muzzle.
lipcurve=spline([(74,82),(86,86.7),(96,88.4),(103,87.2),(118,81.6),(132,78.1),
 (146,77.6),(154,78.2),(164,80.3),(175,85)],False)
def lips(x,y,z):
 rise=5.15*blob(x/13.7)*remap(z,122,155)
 return y-lipcurve(z)-rise
def muzzle(x,y,z):
 roof,w=bridge(z)
 floor=102.
 ridge=oval(x,y-(roof+floor)*.5,high(0,high(93-z,z-166)),w,(roof-floor)*.5,16.5)
 # Oblique cheek-to-nose plane. Cross-sections taper continuously.
 k=clip((z-97)/66,0,1)
 wing=oval(x,y-111+11*k,high(high(96-z,z-127),0),52-16*k,35-12*k,33)
 # Roll each upper lip down and back under itself around a separate
 # centre. The two ellipses turn inwards towards the philtrum.
 cx=17.45-.073*(y-100)-.103*(z-141)
 t=x-cx
 pad=oval(t, y-101.65+.019*(z-140),z-141.5+.129*t,23.3,29.5,28.45)
 pad+=2.5*blob(x/9.05)*remap(z,137,164)
 # Mirror smoothly at the philtrum.
 pad=soft(pad,oval(x+cx,y-101.65+.019*(z-140),z-141.5-.129*(x+cx),23.3,29.5,28.45),6.7)
 upper=soft(soft(wing,pad,10.7),ridge,12.6)
 # Lower jaw recedes under the lips. A smooth intersection forms the
 # upper and lower returns at the mouth, with a recessed centre seam.
 recess=lips(x,y,z)
 jaw=oval(x,y-79.2-.048*(120-z),high(0,high(z-114,85-z)),37.5-.156*(z-112),19.6,37.94)
 upper=-soft(-upper,recess-1.53,5.9)
 lower=-soft(-jaw,-recess-1.1,5.35)
 core=oval(x,y-97.4,high(high(90-z,z-112),0),36.5,26.8,43.3)
 return soft(soft(upper,lower,6.15),core,5.7)
def form(x,y,z):
 v=V(y)
 face=skull(x,y,z)
 t=x-33
 eyeheight=y-176.5-.153*t
 cut,b,U=ocular(x,y,z)
 # Arch from the inner orbital angle to the zygoma, a roll above
 # the eyelid and a shallow valley running diagonally under the eye.
 peak=195.1+.053*t-.0099*t*t
 face+=remap(z,34,76)*(
    -4.75*blob((t+1.1)/22.8)*blob((y-peak)/19.4)
    -2.75*blob((t+6)/17.2)*blob((y-203)/21)
    +2.8*blob(t/21)*blob((eyeheight-.5)/10.8)
    +3.55*blob((x-49)/14.5)*blob((eyeheight+1)/12.6)
    -2.77*blob((x-38)/21)*blob((eyeheight+14)/12.5)
    +5.75*blob((x-51-.46*(y-155))/11.35)*blob((y-152)/24.5)
    -7.5*blob((x-65-.115*(y-148))/16.5)*blob((y-146)/27.5)
    +2.7*blob(x/7.3)*blob((y-194)/20))
 face+=.74*blob((cut-4.9)/4.1)*remap(z,78,95)*remap(b,1,6)
 face-=1.28*blob((cut-1.05)/2.9)*remap(z,72,94)
 X,Y,Z=local(x,y,z)
 h=soft(face,muzzle(X,Y,Z),20.55)
 # Sculpt the commissure at rest. The visible crease tapers away
 # underneath the padded front rather than continuing across the face.
 gap=lips(X,Y,Z)
 end=blob((Z-98)/7.65)
 region=remap(Z,89,98)*remap(Z,169,157)*remap(x,54,44)
 h+=(1.41+1.55*end)*blob((gap+.06)/(1.54+end*.41))*region*remap(h,-6.95,-2.8)
 h-=2.24*blob((gap-6.5)/9.9)*blob((x-33.6)/13.5)*blob((Z-124)/30)
 h+=1.06*blob(x/1.31)*remap(Z,153,165)*remap(Y,79,86)*remap(Y,104,98)
 pin,bowl,d,u,outer=ears(x,y,z)
 h=soft(h,pin,15.3+4.9*remap(z,12,-17))
 h+=2.19*blob((x-39.9)/11.55)*blob((y-275)/19.5)*remap(z,23,46)
 a,air=nose(X,Y,Z)
 h=soft(h,a,3.2)
 h=minus(h,air,1.53)
 h+=.84*blob(x/1.1)*remap(Z,175,182)*remap(Y,112,100)
 return h
