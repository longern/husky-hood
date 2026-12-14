"""Construct an offset of the AM-056 neck in a polar grid.
Stop before the mandibular shelf and bring the zipper slit to the hem."""
from design import *
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.interpolate import RectBivariateSpline
r=np.load(src/'neck.npz')
az,yy=r['angle'],r['height']
sample=r['radius']
# Compact nape, raised sides above trapezius and short curved throat.
edge=spline([(-90,41.),(-74,43),(-59,47.7),(-42,52.5),(-30,54.2),(-18,53.3),(-7,48.4),(6,40.9),(17,33.5),(29,25.1),(44,16.15),(60,9.8),(74,7.9),(90,7.1)])
# Extend the data away from the shoulder only up to the hem.
# Otherwise, the wide shoulder section would distort the roll at the edge.
coords=np.indices(sample.shape).astype(float)
coords[0]=high(coords[0],edge(az)[None,:]-yy[0]-2)
under=map_coordinates(sample,coords,order=1,mode='nearest')
tab=gaussian_filter(under,(3.45,3.3))
# 4.2 mm nominal shell field plus seating room, increased where the
# normal changes quickly over the shoulder.
offset=8.25+1.48*blob((az[None,:]+17)/27)*remap(yy[:,None],67,37)
radius=tab+offset
def collarXZ(x,z):
 A=np.degrees(np.arctan2(z+15,x))
 a=remap(A,-13,67)
 return A,a,np.hypot(x,z+15),edge(A)
def join(d,x,y,z,angles):
 A,front,rho,hem=angles
 if y.min()>120:return d
 phi=remap(A,17,70)
 # Sampling the high-density section field is independent of z.
 t,k=np.broadcast_arrays((low(y,80)-yy[0]),(A+90)/2)
 R=map_coordinates(radius,[t,k],order=1,mode='nearest',output='f')
 # A very slight flare is the only extra seam allowance at the cut.
 C=rho-R-1.04*blob((y-57)/23)*remap(A,-49,-4)*remap(A,75,45)-.27*blob((y-hem-1)/4.1)
 blend=remap(y,23.+front*18,100-13*front)
 side=C+(d-C)*blend
 # The underside of the chin is retained, the throat turns in under it.
 chin=soft(-soft(-d,y-52.7,6.45),C,13.3)
 chin=chin+(d-chin)*remap(y,59,81)
 return side+(chin-side)*phi
def fastener(x,y,z):
 # A 5 mm wide opening through the rear wall, rounded at the top.
 return high(sqrt(x*x+high(y-246.,0)**2+1.e-6)-2.5,z+34)
