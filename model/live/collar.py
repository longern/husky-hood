"""Shared suit/hood section. All coordinates are in the live rest pose, mm."""
import json
from pathlib import Path
import numpy as np
from scipy.interpolate import CubicSpline
from hm_fit import smooth, mix as lerp

# Column 1 is the height of the cut, 2 the intended outside radius and
# 3 and 4 the S18 edge radius and height before fitting. Stations run from front to back.
stations=np.array([
 [1502.5,61.2,55.9,1497.5],[1503.4,61.5,56.3,1498.0],[1505.6,62.4,58.6,1501.4],
 [1509.8,64.1,61.3,1507.5],[1517.4,66.6,65.1,1516.5],[1527.9,70.1,67.7,1530.0],
 [1539.2,73.9,71.8,1543.0],[1546.5,76.4,76.8,1550.5],[1548.1,77.1,80.1,1550.0],
 [1545.5,76.3,80.7,1545.4],[1541.8,74.2,77.8,1541.8],[1538.9,72.7,73.0,1538.9],
 [1537.9,72.1,72.2,1537.9]])
profile=CubicSpline(np.arange(0,181,15),stations,bc_type='clamped')
pattern=json.loads((Path(__file__).resolve().parents[1]/'husky-pattern.json').read_text())

def section(v):
 x,y,z=v.T
 theta=np.degrees(np.arctan2(abs(x),z+15))
 edge,radius,raw,_=profile(theta).T
 return theta, y-edge, np.hypot(x,z+15), radius, raw

def radial(v,r,amount):
 out=v.copy()
 scale=1+amount/np.maximum(1,r)
 out[:,0]*=scale
 out[:,2]=(v[:,2]+15)*scale-15
 return out

def shell(v):
 theta,d,r,radius,raw=section(v)
 # Fair out the flare at the nape without folding the wall toward the
 # centre. Rise into the original occipital curve over the next 30 mm.
 edge,_,_,height=profile(theta).T
 blend=smooth(v[:,1]-height,30,0)
 out=radial(v,r,(radius-raw)*blend)
 out[:,1]+=(edge-height)*blend
 return out

def suit(v):
 theta,d,r,radius,_=section(v)
 # The suit surface slips just inside the hem instead of standing clear
 # of it. Match its tangent, then flare gently toward the trapezius.
 slope=.045+.24*smooth(theta,22,108)-.17*smooth(theta,122,177)
 q=np.minimum(d,0)
 target=radius-1.25-slope*q+(.0044+.0018*smooth(theta,35,89))*q*q
 target-=12*smooth(d,-.2,12)
 w=smooth(d,-57,-7)*smooth(d,65,30)*smooth(r,143,93)
 return radial(v,r,w*(target-r)*smooth(r,26,48))

def paint_bib(v, uv):
 """Join the ivory bib to the hood in fitted body coordinates (mm, +Z forward)."""
 x,y,z = v.T
 u = abs(x)
 # At the hem the mask is almost cylindrical, |X| = 72.7 mm. Continue
 # Z = 17 + |X| cot(theta) down the suit with the same first derivative.
 level, angle, slope = next(p for p in pattern['sideHeightMmAngleDegSlope'] if p[0]==1540)
 theta = np.radians(angle)
 depth = 17 + 72.7/np.tan(theta)
 tangent = 72.7*np.radians(slope)/np.sin(theta)**2
 h = level-y
 edge = depth + h*(tangent + h*(.0087 - .000065*h))
 # Fade into the chest below the collarbone. V still stores occlusion.
 coverage = smooth(y,1454,1478)*smooth(u,27,51)*smooth(u,138,104)
 coverage *= smooth(z,-51,-20)*smooth(z,95,68)
 # The linear-reflectance palette looks too light at the arithmetic UV
 # midpoint. Match the hood's visible midpoint and spray width at the
 # hem, relaxing into the broader chest gradient below the neck.
 scale = .003 + .00185*smooth(y,1470,1520)
 pigment = np.clip(pattern['bibMidpointU'] + (z-edge)*scale, .5, .75)
 uv[:,0] += coverage*(pigment-uv[:,0])
