from design import *
from fairing import fair
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter
import time,os
start=time.time()
def info(*args):print(round(time.time()-start,2),*args,flush=True)
step=float(os.environ.get('PITCH','.92'))
ax=np.arange(0,127,step,dtype='f')
ay=np.arange(-12,362,step,dtype='f')
az=np.arange(-136,215,step,dtype='f')
F=np.empty((len(ax),len(ay),len(az)),'f')
H=tr.load('docs/AM-056-tinted.glb',force='mesh',process=False).vertices*1000
from liner import Carrier,construct
carrier=Carrier(H,ay,ax)
Q=np.empty_like(F)
from collar import join, collarXZ, fastener
x=ax[:,None,None];z=az[None,None,:]
angles=collarXZ(x,z)
lipY=angles[-1]

info(F.shape)
for j in range(0,len(ay),10):
 F[:,j:j+10]=form(x,ay[None,j:j+10,None],z)
# Blend curvature across ear and dome stations before hollowing the
# casting, so the roll around the concha has no seams.
above=ay>199
head=F[:,above]
smooth=gaussian_filter(head,(1.38/step,3.35/step,1.7/step))
band=remap(ay[None,above,None],218,250)
F[:,above]=head+(smooth-head)*band
# Fair the surfaces under the jaw and over the temporal bones. Work
# on the full outer field before making the apertures and slit.
under=ay<137
part=F[:,under]
blend=remap(ay[None,under,None],126,85)*remap(z,114,85)
F[:,under]=part+(gaussian_filter(part,3.2/step)-part)*blend
for j in range(0,len(ay),10):
 y=ay[None,j:j+10,None]
 h=F[:,j:j+10]
 liner,ring=carrier.band(j,x,y,z)
 d,inner,eye=construct(h,liner,x,y,z,angles,ring)
 F[:,j:j+10]=d
 Q[:,j:j+10]=inner
# Fair the final surface before perforation. A longer wavelength
# follows the lateral skull and a shorter one follows the orbit.
zone=(ay>63)&(ay<277)
t=F[:,zone]
u=ay[None,zone,None]
short=gaussian_filter(t,2.68/step)
long=gaussian_filter(t,5.85/step)
wt=remap(z,94,34)*remap(x,39,75)*remap(u,88,142)
sm=short+(long-short)*wt
delta=(sm-t)*remap(u,69,95)*remap(u,276,245)*remap(z,132,96)
F[:,zone]+=delta
Q[:,zone]+=clip(delta,-2.,.38)
# The interior follows a smooth return behind the lip undercut.
# Keep it continuous at the medial junction of the two pads.
jaw=(ay>45)&(ay<133)
patch=Q[:,jaw]
Q[:,jaw]=patch+remap(z,112,132)*remap(z,161,152)*remap(ay[None,jaw,None],123,108)*remap(ay[None,jaw,None],52,63)*high(gaussian_filter(patch,2.55/step)-patch,0)
for j in range(0,len(ay),10):
 y=ay[None,j:j+10,None]
 d=F[:,j:j+10]
 inner=Q[:,j:j+10]
 # Trim only the exterior roll at the outer canthus. Budget the
 # relief against the local wall field and leave the cavity untouched.
 lateral=remap(x,35,47)*remap(x,67,51)*remap(z,67,86)
 relief=6.27*blob((y-176.4-.083*(x-48))/11.48)*lateral
 d=d+low(relief,high(0,inner-d-3.22))
 eye=ocular(x,y,z)[0]
 above=high(eye,66-z)
 shell=high(high(d,-inner),lipY-y)
 F[:,j:j+10]=minus(minus(shell,above,1.23),fastener(x,y,z),.86)
 if j%100==0:info(j,inner.min(),d.min())
F=gaussian_filter(F,.70/step)
info('edges', F[-1].min(), F[:,0].min(),F[:,-1].min(),F[:,:,0].min(),F[:,:,-1].min())
P,T,_,_=marching_cubes(np.concatenate((F[:0:-1],F)),0,allow_degenerate=False)
P=P*step+[float(-ax[-1]),float(ay[0]),float(az[0])]
m=tr.Trimesh(P,T[:,::-1],process=False)
if m.volume<0:m.invert()
def check(m):info(len(m.faces),m.is_volume,m.is_watertight,m.is_winding_consistent,m.body_count,m.euler_number,m.bounds)
check(m)
if m.body_count!=1:
 pieces=sorted(m.split(only_watertight=False,repair=False),key=lambda o:-len(o.faces))
 for o in pieces[:8]:check(o)
 m=pieces[0]
np.savez('build/gfull.npz',v=m.vertices,f=m.faces)
# An isosurface can pass exactly through a voxel corner. Weld the
# resulting nearly coincident samples before quadric simplification.
# Only discard triangles whose endpoints actually coalesced.
# A very narrow triangle with three distinct endpoints may still
# close an edge in the level set.
for digits in (4,3,5):
 candidate=m.copy()
 candidate.merge_vertices(digits_vertex=digits)
 i,j,k=candidate.faces.T
 candidate.update_faces((i!=j)&(j!=k)&(k!=i)&candidate.unique_faces())
 candidate.remove_unreferenced_vertices()
 if candidate.is_volume and candidate.euler_number==-2 and candidate.body_count==1:
  m=candidate
  break
check(m)
assert m.is_volume and m.euler_number==-2 and m.body_count==1
original=m
for budget in (780000,890000,1000000):
 m=original.simplify_quadric_decimation(face_count=min(budget,int(len(original.faces)*.9)),aggression=5)
 if m.is_volume and m.is_watertight and m.euler_number==-2 and m.body_count==1:break
 info('Invalid decimation, increase budget',budget)
else:m=original
assert m.is_volume and m.is_watertight and m.euler_number==-2 and m.body_count==1
tr.smoothing.filter_taubin(m,iterations=5)
# Fair both walls together after reduction, with the orbital rims,
# lateral tangencies and zipper outside the deformation.
before = m.vertices.copy()
m.vertices = fair(before, m.faces)
x, y, z = before.T
fixed = ((z <= -68) | (z >= 145) | (abs(x) >= 85) | (y >= 318) |
         ((abs(x) <= 55) & (y >= 164) & (y < 245)))
assert np.array_equal(before[fixed], m.vertices[fixed])
# Pin the very front of the nose in all three axes to I after meshing.
# The local translation damps to zero well before the bridge or mouth.
ref=tr.load('docs/Husky-I.glb',process=False).geometry['Latex']
target=ref.vertices[ref.vertices[:,2].argmax()]*1000
i=m.vertices[:,2].argmax()
offset=target-m.vertices[i]
info("Submillimetre registration, xyz (mm)",offset)
assert np.linalg.norm(offset)<1.25
m.vertices=m.vertices+remap(m.vertices[:,2],174,187)[:,None]*offset
assert np.allclose(m.vertices[m.vertices[:,2].argmax()],target,rtol=0,atol=.0001)
check(m)
np.savez('build/outer.npz',v=m.vertices,f=m.faces)
