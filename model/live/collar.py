"""Shared suit/hood section. All coordinates are in the live rest pose, mm."""
import numpy as np
from scipy.interpolate import CubicSpline
from hm_fit import smooth, mix as lerp

# Column 1 is the height of the cut, 2 the intended outside radius and
# 3 the measured S16 lip before fitting. Stations run from front to back.
stations=np.array([
 [1502.5,61.2,59.5],[1503.4,61.5,59.7],[1505.6,62.4,61.2],
 [1509.8,64.1,63.6],[1517.4,66.6,66.7],[1527.9,70.1,70.3],
 [1539.2,73.9,75.8],[1546.5,76.4,80.1],[1548.1,77.1,82.1],
 [1545.5,76.3,81.4],[1541.8,74.2,78.2],[1538.9,72.7,73.5],
 [1537.9,72.1,72.2]])
profile=CubicSpline(np.arange(0,181,15),stations,bc_type='clamped')

def section(v):
 x,y,z=v.T
 theta=np.degrees(np.arctan2(abs(x),z+15))
 edge,radius,raw=profile(theta).T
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
 pull=(radius-raw)*smooth(d,27,0)
 return radial(v,r,pull)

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
