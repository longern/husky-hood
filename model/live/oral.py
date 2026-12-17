"""Live mouth in local millimetres. The printable S16 shell stays intact."""
import numpy as np
from geom import smooth, lerp, spline, normal, tr, Path, png, linear

# Outer crease sampled from the S16 shell about the mouth corners.
LIP_PROFILE = [
 (0,79.6,153.1), (3,79.0,152.9), (6,77.55,152.6), (9,75.92,152.2),
 (14,74.05,149.25), (17,73.28,145.9), (22,72.45,135.85),
 (25,73.92,128.7), (28,76.2,122.2), (31,79.55,114.3),
 (34,83.32,107.9), (37,86.85,102.3), (40,90.05,92.1)
]
LIP_AXIS = [(np.degrees(np.arctan2(u,z-92)),y) for u,y,z in LIP_PROFILE]

def lip_coords(v):
 x,y,z=v.T
 angle=np.degrees(np.arctan2(x,z-92))
 return angle,y-spline(abs(angle),LIP_AXIS)[0]

def split_lips(v,f,uv,n):
 # Intersect both walls with the crease. Keep the original UVs, including
 # chart boundaries. Duplicate only the cut line, one copy per moving lip.
 angle,h=lip_coords(v)
 crossing=((h[f].min(1)<0)&(h[f].max(1)>=0)&(v[f,2].max(1)>96))
 data=np.column_stack([v,uv,n])
 added=[];index={};tri=[]
 def cut(i,j,upper):
  i,j=sorted((i,j))
  key=(i,j,upper)
  if key not in index:
   index[key]=len(v)+len(added)
   added.append(lerp(data[i],data[j],h[i]/(h[i]-h[j])))
  return index[key]
 for face in f[crossing]:
  for upper in (True,False):
   loop=[]
   for i,j in zip(face,np.roll(face,-1)):
    if (h[i]>=0)==upper:loop.append(i)
    if (h[i]>=0)!=(h[j]>=0):
     k=cut(i,j,upper)
     loop.append(k)
   for j in range(1,len(loop)-1):tri.append([loop[0],loop[j],loop[j+1]])

 d=np.vstack([data,added])
 outer=[];inner=[]
 for upper in [True,False]:
  ids=np.array([k for (i,j,up),k in index.items() if up==upper])
  which=(d[ids,0]*d[ids,5]+(d[ids,2]-92)*d[ids,7])>0
  outer.append(ids[which]);inner.append(ids[~which])
 seam=np.zeros(len(d),int)
 seam[:len(v)]=np.where(h<0,-2,2)
 for side,ids in zip([1,-1],map(np.concatenate,zip(outer,inner))):seam[ids]=side
 normals=d[:,5:].copy()
 normals/=np.linalg.norm(normals,axis=1)[:,None]
 # Slightly fuller jaw on the live version to house the lower arch.
 x,y,z=d[:,:3].T
 chin=smooth(y,78,62)*smooth(z,90,122)*smooth(z,155,145)*smooth(abs(x),31,19)
 d[:,1]-=3.8*chin
 d[:,0]+=x*.08*chin
 return d[:,:3],np.vstack([f[~crossing],tri]),d[:,3:5],normals,seam,outer

def rotate_jaw(v):
 # Rotation about the mandibular hinge. The same rigid transform is
 # applied to the dentition, gums, and the underside of the muzzle.
 x,y,z=v.T
 theta=.395
 c=np.cos(theta);s=np.sin(theta)
 return np.c_[0*x,(c-1)*(y-85)-s*(z-85),s*(y-85)+(c-1)*(z-85)]

def relax(v,f,d,side,seam):
 # Offline position-based membrane solve. Weld the UV copies on each
 # side before projecting edge length constraints. Soft attachment to
 # the jaw allows local strain to spread into the cheeks. The two sides
 # of the slit never share a constraint except at the commissures.
 active=(v[:,2]>60)&(v[:,1]<145)
 selected=f[active[f].all(1)]
 ids,link=np.unique(selected,return_inverse=True)
 _,representative,join=np.unique(np.c_[v[ids].round(5),side[ids]],axis=0,
                                return_index=True,return_inverse=True)
 q=ids[representative]
 tri=join[link].reshape(-1,3)
 edges=np.unique(np.sort(np.vstack([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]),axis=1),axis=0)
 a,b=edges.T
 rest=np.linalg.norm(v[q[a]]-v[q[b]],axis=1)
 count=np.maximum(1,np.bincount(edges.ravel(),minlength=len(q)))[:,None]
 follow=np.where(abs(seam[q])==1,.23,.037)[:,None]
 amount=(smooth(v[q,2],68,104)*smooth(v[q,1],136,110))[:,None]
 target=v[q]+d[q]
 p=target.copy()
 for _ in range(32):
  e=p[b]-p[a]
  correction=e*(1-rest/np.maximum(1e-8,np.linalg.norm(e,axis=1)))[:,None]
  residual=np.zeros_like(p)
  np.add.at(residual,a,correction)
  np.add.at(residual,b,-correction)
  p=target+amount*((p-target)*(1-follow)+.72*residual/count)
 d[ids]=(p-v[q])[join]
 return d

def lip_motion(v,f,seam):
 x,y,z=v.T
 angle,h=lip_coords(v)
 side=np.sign(seam)
 lower=side<0
 # The load is carried by both corners and the front of the chin.
 jaw=smooth(z,63,115)*smooth(abs(x),50,29)
 tension=smooth(abs(angle),68,25)
 hinge=np.where(lower,jaw,0.)
 lift=np.exp(-((y-78)/16)**2)*smooth(z,100,141)
 open_delta=rotate_jaw(v)*hinge[:,None]
 open_delta[:,1]+=np.where(lower,0,2.35*lift)
 open_delta[:,0]-=x*.049*lift*tension
 open_delta[:,2]-=1.65*lift
 # Close the ends of the cut exactly and taper smile/pucker loads.
 end=lerp(np.ones(len(v)),smooth(abs(angle),73,48),smooth(y,60,78)*smooth(abs(x),17,31))
 open_delta[:,1]-=2.3*lift*lower*np.exp(-(x/7.5)**2)
 move=relax(v,f,open_delta,side,seam)*end[:,None]
 lips=smooth(z,102,147)*np.exp(-((y-80)/15)**2)*smooth(abs(x),44,24)
 corner=np.exp(-((y-90)/13)**2-((z-100)/21)**2)*smooth(abs(x),18,34)
 return {'open':move,'round':np.c_[-.135*x*lips,0*x,4.6*lips],
         'wide':np.c_[.095*x*lips,3*corner,-lips]}

def surface(rows,cols):
 i=np.arange((rows-1)*cols)
 i=i[i%cols<cols-1]
 return np.r_[np.c_[i,i+cols,i+1],np.c_[i+1,i+cols,i+cols+1]]

def lining(mesh,v,outer,keys):
 # Construct a deep oral cavity directly from the actual section, not
 # a flat panel at the teeth. Both cut edges return to a rolled dark rim.
 angle,_=lip_coords(v)
 hi,lo=outer
 order=np.argsort(angle[hi])
 keep=np.diff(angle[hi[order]],prepend=-180)>.00001
 order=order[keep]
 hi,lo=hi[order],lo[order]
 assert np.allclose(v[hi],v[lo])
 edge=v[hi]
 a=np.radians(angle[hi])
 inward=-np.c_[np.sin(a),a*0,np.cos(a)]
 apex=np.c_[edge[:,0]*.42,81+0*edge[:,0],93+2*np.cos(a)]
 lines=[];strength=[]
 offsets={k:[] for k in keys}
 steps=[(0,0,0,.24),(.55,.25,0,.39),(1.45,.42,0,.35),
        (3.3,1.25,0,.15),(5.1,4,0,.08),(6.5,8,0,.04),
        (6,10,.35,.02),(4,9,.76,.015),(0,7,1,.012)]
 for ids,sign in [(hi,1),(lo,-1)]:
  for dep,dy,t,c in (steps if sign==1 else reversed(steps)):
   line=lerp(edge+dep*inward,apex,t)
   if sign<0:
    # Stay clear of the floor of the jaw at the sides of the muzzle.
    line[:,0]*=1-.19*smooth(dep,0,5.1)*(1-t)
    line[:,1]-=np.minimum(dy,np.maximum(0,line[:,1]-68.7))
   else:line[:,1]+=dy
   lines.append(line)
   strength.append(np.full(len(edge),c))
   for key,delta in keys.items():
    offsets[key].append(delta[ids]*(1-.8*t))
 n=len(lines);m=len(edge)
 xyz=np.vstack(lines)
 faces=surface(n,m)
 uv=np.c_[np.concatenate(strength),np.full(n*m,.1)]
 # Discard zero-displacement eye and brow keys after sampling the rim.
 deformations={k:np.vstack(w) for k,w in offsets.items()}
 mesh('Mouth',xyz,faces,'Oral',uv,keys={k:d for k,d in deformations.items() if d.any()})

def mouth_parts(mesh):
 # A tiny colour ramp gives the palate, gingiva, tongue and enamel
 # separate depth shading even in VRM viewers without contact shadows.
 pal=np.array([[.037,.010,.011],[.171,.044,.045],[.475,.096,.115],
               [.86,.74,.55],[.012,.003,.004]])
 shades=np.linspace(.06,1,128)
 tex=pal[:,None,:]*shades[None,:,None]
 Path('Oral.png').write_bytes(png(linear(np.repeat(tex,16,axis=0))))
 def emit(name,v,f,tone,band,lower=False,extra=None,shapes=None):
  uv=np.c_[np.clip(tone,0,1),np.full(len(v),band)]
  delta=rotate_jaw(v) if lower else 0*v
  if extra is not None:delta+=extra
  mesh(name,v,f,'Enamel' if band==.7 else 'Oral',uv,keys={'open':delta,**(shapes or {})} if lower else None)
 # Each tooth is a distinct rounded crown. The canines taper toward a
 # swept tip and overlap the shorter lower teeth in depth when shut.
 for lower in (False,True):
  teeth=[];values=[]
  for side in (-1,1):
   if lower:
    arch=[(1.7,138.6,1.62,2.05,74.4),(5.1,138,1.7,2.2,74.4),
          (8.7,137.1,1.81,2.25,74.6),(11.1,131.2,2.3,3.3,77.4),
          (14.3,123,2.35,4.1,74.2),(16.6,114.5,2.4,4.1,75.1)]
   else:
    arch=[(1.97,144.,1.9,2.3,76.6),(5.93,143.5,1.95,2.4,76.1),
          (10.,142,2.13,2.75,75.5),(14.8,135.5,3.1,3.75,69.5),
          (18.6,127.2,2.62,4.2,74.8),(21.7,118.2,2.8,4.2,75.8),
          (24.6,109.2,3,4.3,78.3)]
   for j,(x,z,w,d,tip) in enumerate(arch):
    tooth=tr.creation.icosphere(subdivisions=2)
    u,t,r=tooth.vertices.T.copy()
    t*=1 if lower else -1
    h=(t+1)*.5
    length=(9.2 if lower else 14) if j==3 else (6.4 if lower else 8)
    taper=(1-.56*t-.06*t*t) if j==3 else (1-.09*t)
    if j!=3:
     u*=np.maximum(1e-4,1-t*t)**(-.18)
    xx=x+w*u*taper
    yy=tip+(length*(1-h))*(-1 if lower else 1)
    zz=z+d*r*taper - (2.65*h*h if j==3 else .58*h*h)
    tooth.vertices=np.c_[xx*side,yy,zz]
    if side<0:tooth.invert()
    teeth.append(tooth)
    values.append((.33+.56*smooth(h,.14,.87))*(.28+.62*smooth(zz,107,144))*(.68+.32*smooth(r,-.42,.57)))
  teeth=tr.util.concatenate(teeth)
  prefix='Lower' if lower else 'Upper'
  emit(prefix+' teeth',np.asarray(teeth.vertices),teeth.faces,np.concatenate(values),.7,lower)
  # Arched gum ridge tucked behind the lip.
  a,b=np.mgrid[-1:1:49j,0:2*np.pi:15j]
  x=a*(16.7 if lower else 23);z=(138.5 if lower else 142)-27*a**2
  y=(68.1 if lower else 85)+3.4*a**2
  xyz=np.c_[(x+(2.6 if lower else 4)*np.cos(b)*a).ravel(),(y+(2.55 if lower else 4.4)*np.sin(b)).ravel(),(z+(3.1 if lower else 4.8)*np.cos(b)).ravel()]
  tri=surface(*a.shape)
  emit(prefix+' gums',xyz,tri,(.37+.27*np.cos(b)).ravel(),.3,lower)
 # Rounded tongue tip and a central sulcus on the upper surface. The root
 # follows the mandible while the mobile tip lifts slightly on opening.
 tongue=tr.creation.icosphere(subdivisions=4)
 u,h,t=tongue.vertices.T.copy()
 x=u*13.7*(1-.19*t)
 z=115+21.0*t
 groove=1.17*np.exp(-(x/1.67)**2)*smooth(h,0,.7)*smooth(t,.97,.45)
 y=70.1+5.4*h-1.1*t-groove
 v=np.c_[x,y,z]
 lift=smooth(z,99,137)
 extra=np.c_[0*x,1.95*lift,3.2*lift]
 tone=(.23+.65*smooth(z,105,137))*(.55+.45*smooth(h,-.37,.59))*(1-.17*groove)
 # Tongue body raises for a front vowel and draws back for a rounded
 # one. Keep the mobile tip behind the mandibular incisors.
 arch=np.exp(-((z-118)/11)**2)*smooth(h,-.95,.48)
 shapes={'wide':np.c_[0*x,2.45*arch,-.55*lift],
         'round':np.c_[-.07*x*lift,1.35*arch,-2.1*lift]}
 emit('Tongue',v,tongue.faces,tone,.5,True,extra,shapes)
