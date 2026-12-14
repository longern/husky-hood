"""Independent fitting surface in the AM-056 head coordinate system.
Fit to the ear envelope and to the front of the orbital area separately.
The cranial vault and nape use the original seating plane and hem."""
from design import *
from scipy.ndimage import gaussian_filter,maximum_filter,map_coordinates
from scipy.spatial import cKDTree
class Carrier:
 def __init__(self,H,ay,ax):
  # Tangent half-planes for the cranial and temporal contact bands.
  a=np.linspace(-np.pi/2,np.pi/2,89)
  self.N=np.array([np.cos(a),np.sin(a)],'f').T
  p=H[H[:,0]>=-0.4]
  r=[]
  for t in ay:
   near=p[abs(p[:,1]-clip(t,28,280))<4.25][:,[0,2]]
   r.append((near@self.N.T).max(0))
  self.r=gaussian_filter1d(np.array(r,'f'),3.65/(ay[1]-ay[0]),axis=0)
  # A nasal tip should not force the full eye socket away from the
  # face. Rasterize the front skin locally in a 0.5 mm tangent map.
  a,b,z=H.T
  sel=(abs(a)<82)&(b>112)&(b<242)&(z>35)
  xx=abs(a[sel]);yy=b[sel]
  grid=np.full((165,265),-1.e3,'f')
  np.maximum.at(grid,(np.rint(2*xx).astype(int),np.rint(2*yy-220).astype(int)),z[sel])
  grid=maximum_filter(grid,9)
  grid=gaussian_filter(grid,(4.2,4.4))
  self.front=map_coordinates(grid,np.broadcast_arrays(2*ax[:,None],2*ay[None,:]-220),order=1,mode='nearest')[:,:,None]
 def band(self,j,x,y,z):
  env=np.full(np.broadcast_shapes(x.shape,y.shape,z.shape),-1e3,'f')
  for (nx,nz),pr in zip(self.N,self.r[j:j+y.shape[1]].T):
   np.maximum(env,nx*x+nz*z-pr[None,:,None],out=env)
  env=high(env,y-282.9+.00345*(x*x+(z-6)**2))
  env=high(env,(28-y)*1.86+13)
  skin=self.front[:,j:j+y.shape[1]]
  # Blend a skin offset through the inner canthus and orbital shelf.
  ring=remap(z,62,86)*remap(x,60,49)*remap(y,150,165)*remap(y,206,190)
  env=env+ring*((z-skin)-env)
  # Inward surface of the shell: seating clearance plus a gradual
  # transition over the concha. All dimensions prior to export in mm.
  taper=remap(z,-51,-20)*remap(z,83,60)*remap(y,105,143)*remap(y,231,185)
  inner=env-(3.45-.43*taper-.8*ring-.66*remap(z,-52,-100)*remap(y,121,175)-.69*remap(y,268,282))
  return inner,ring
def construct(h,liner,x,y,z,angles,ring):
 from collar import join
 # The expression surface wraps around the cranial offset. Permit the
 # front of the cheeks to stand clear, while limiting temple volume.
 k=7.5+4.7*remap(z,73,27)*remap(y,257,211)
 lat=remap(x,50,77)*remap(y,104,150)*remap(y,230,193)
 k=k*(1-.63*lat)*(1-.54*remap(z,-59,-93)*remap(y,125,165))*(1-.64*remap(y,263,285))
 socket=remap(z,65,87)*remap(y,151,165)*remap(y,203,193)*remap(x,62,50)
 hole,b,U=ocular(x,y,z)
 orbit=socket*blob(high(hole,0)/12.)
 # Close fit above and below the holes, tighter near the nose. Let the
 # lateral corner sweep towards the temple at the outside canthus.
 t=4.2-1.04*orbit
 sculpt=h+(liner-t-h)*orbit*(.41+.25*remap(x,17,32)-.15*remap(x,38,49))
 d=soft(sculpt,liner-t,k*(1-.52*orbit))
 roll=3.55*blob((x-48.3)/11.3)*blob((y-177-.2*(x-47))/9.65)*remap(z,74,91)
 # Suppress the small auricular notch on the exterior by using the
 # fair tangent of the sidewall over the high point of each ear.
 lateral=remap(x,70,85)*remap(z,47,4)*remap(z,-52,-29)*remap(y,104,143)*remap(y,224,186)
 d+=.92*lateral*(h-d)
 d=d-roll
 # The nasal fold is independent of the inner return. This widens
 # the apparent lateral opening without shifting the carrier eyes.
 d-=1.64*blob((x-14.25)/10.5)*blob((y-176.8)/14.4)*remap(z,82,97)
 d=h+(d-h)*remap(y,35,52)
 d=join(d,x,y,z,angles)
 # The inner seat is specified independently. The cheeks have a thin
 # return and the eye edges sweep onto the actual facial support map.
 cavity=d+t+roll
 mid=remap(x,57,42)*remap(x,2,10)*remap(z,65,87)*remap(y,148,168)*remap(y,205,187)
 cavity=cavity+mid*(liner-cavity)
 cavity+=1.03*blob((x-16)/7.)*blob((y-177)/9.5)*remap(z,79,95)
 cavity=high(cavity,y-285.83)
 return d,cavity,hole
