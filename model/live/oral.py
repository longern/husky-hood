"""Live mouth in local millimetres. The printable S18 shell stays intact."""
import numpy as np
from jaw import CORNER_Y, CORNER_Z, SAMPLES, travel
from geom import smooth, lerp, spline, normal, tr, Path, png, linear

# Outer crease sampled from the S18 shell about the mouth corners.
LIP_PROFILE = [
 (0,82.37,161.5), (2.1,82.12,161.67), (4.8,81.44,161.08), (7.9,80.98,159.97),
 (12.15,80.29,157.96), (15.84,78.99,154.76), (20.31,77.06,147.96),
 (22.33,76.37,142.83), (24.28,76.98,138.06), (26.96,79.15,128.33),
 (29.20,82.36,117.58), (31.54,85.56,111.41), (34.46,87.72,107.46),
 (37.17,89.43,104.53), (40.05,91.24,98.8), (41.87,CORNER_Y,CORNER_Z)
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
 crossing=((h[f].min(1)<0)&(h[f].max(1)>=0)&(v[f,2].max(1)>CORNER_Z-3))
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
 chin=smooth(y,79,64)*smooth(z,90,122)*smooth(z,165,154)*smooth(abs(x),31,19)
 d[:,1]-=2.8*chin
 d[:,0]+=x*.08*chin
 return d[:,:3],np.vstack([f[~crossing],tri]),d[:,3:5],normals,seam,outer

def membrane(v,f,side,seam):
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
 x,y,z=v[q].T
 # High attachment on the chin, lower at the cheek. A stiffer edge
 # band keeps the latex from thinning at the underside of the lip.
 chin=smooth(z,87,120)*smooth(abs(x),46,24)*smooth(y,82,59)
 rim=smooth(abs(lip_coords(v[q])[1]),11,2)
 follow=(.025+.30*chin+.17*(abs(seam[q])==1))[:,None]
 stiffness=.54+.23*rim+.13*chin
 stiffness=.5*(stiffness[a]+stiffness[b])[:,None]
 amount=(smooth(z,68,104)*smooth(y,136,110))[:,None]
 def solve(d):
  target=v[q]+d[q]
  p=target.copy()
  for _ in range(32):
   e=p[b]-p[a]
   correction=stiffness*e*(1-rest/np.maximum(1e-8,np.linalg.norm(e,axis=1)))[:,None]
   residual=np.zeros_like(p)
   np.add.at(residual,a,correction)
   np.add.at(residual,b,-correction)
   p=target+amount*((p-target)*(1-follow)+residual/count)
  out=d.copy()
  out[ids]=(p-v[q])[join]
  return out
 return solve


def lip_motion(v,f,seam):
 x,y,z=v.T
 angle,h=lip_coords(v)
 lower=(seam<0)
 solve=membrane(v,f,np.sign(seam),seam)
 # Keep the visible end of the cut together, independently of the
 # mechanical pivot. Both rims take the same small cheek displacement.
 corner=np.exp(-((y-91)/15)**2-((z-96)/18)**2)*smooth(abs(x),20,38)
 cheek=np.c_[.018*x*corner,-1.25*corner,-1.35*corner]
 # Use the original surface, not a newly posed position, to locate
 # the lip/chin bands. Fade out the hinge behind the mouth corner.
 edge=smooth(abs(h),15,2)
 anchor=smooth(z,CORNER_Z,CORNER_Z+17)
 support=smooth(z,68,111)*smooth(abs(x),62,30)
 follow=lower*lerp(support,anchor,edge)
 lift=np.exp(-((y-83)/16)**2)*smooth(z,102,141)
 tension=smooth(abs(angle),68,25)
 # Roll the lower V into a rounded pad. Share the displacement with
 # the supporting tissue behind it, so only the free edge turns in.
 pad=np.exp(-(x/12.8)**2)*smooth(z,126,151)*smooth(y,51,78)
 roll=pad*smooth(y,68,82)
 dip=pad*np.exp(-(x/6.8)**2)*smooth(y,62,80)
 # Round the front of the lower lip in profile. Keep the undercut
 # local to the rim, and support the pad just below it.
 front=lower*smooth(z,143,155)*smooth(abs(x),24,15)
 curve=front*(.85*np.exp(-((h+6)/4)**2)-1.55*smooth(h,-4,.55))
 keys={}
 for name,t in SAMPLES.items():
  d=travel(v,t)*follow[:,None] + cheek*t
  d[:,1]+=2.18*t*lift*(~lower)
  d[:,0]-=x*.045*t*lift*tension
  d[:,2]-=1.48*t*lift
  d[:,1]-=lower*pad*(4.4*t+2.4*t*(1-t))
  # Let the centre of the lower rim unfold first. Otherwise the
  # closed philtrum leaves a pointed triangular flap at half gape.
  d[:,1]-=lower*dip*(2.2*t+7.4*t*(1-t))
  d[:,2]+=curve*t*(1.85-.85*t)-lower*roll*1.8*t
  # Keep the cut exact even on the tiny triangles made by the split.
  keys[name]=lerp(d,solve(d),.65*smooth(abs(h),2.2,11)[:,None])
 lips=smooth(z,102,147)*np.exp(-((y-83)/15)**2)*smooth(abs(x),44,24)
 corner=np.exp(-((y-92)/13)**2-((z-100)/21)**2)*smooth(abs(x),18,34)
 keys.update(round=np.c_[-.135*x*lips,0*x,4.6*lips],
             wide=np.c_[.095*x*lips,3*corner,-lips])
 return keys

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
 # Side walls return around the molars. Keep the inside of the
 # cheeks between the tooth rows and the outer hood when seen in profile.
 side=smooth(abs(a),.6,1.12)
 apex=np.c_[lerp(edge[:,0]*.42,np.sign(a)*18+edge[:,0]*.145,side),86-2*side,95+side*(12+5*np.cos(a))]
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
    # Roll the liner behind the curved pad, including the narrow
    # return under each side of the lower lip.
    line[:,2]-=1.8*smooth(dep,0,1.7)*smooth(edge[:,2],130,145)*(1-t)
    line[:,1]-=np.minimum(dy*smooth(dep,0,2.5),np.maximum(0,line[:,1]-72.5))
   else:line[:,1]+=dy
   lines.append(line)
   strength.append(np.full(len(edge),c))
   for key,delta in keys.items():
    motion=delta[ids]*(1-.8*t)
    if sign<0 and key=="round":
     # The lower roll follows the pout at the seam only. Keep the
     # floor behind the chin even when the lips purse at rest.
     motion[:,2]*=1-smooth(dep,1.45,5.1)*smooth(edge[:,2],136,151)
    if sign<0 and key in SAMPLES:
     # Only the outer edge stretches with the lip. The floor follows
     # the nearer jaw radius so it stays inside the chin at full gape.
     weight=smooth(dep,0,4.2)*smooth(edge[:,2],115,139)*(1-t)
     motion=lerp(motion,travel(line,SAMPLES[key]),weight[:,None])
     # Blend the inner roll into the floor rather than leaving a
     # free-standing ridge when the V unfolds at the front.
     if t==0:
      limit=edge[:,1]+delta[ids,1]+.35*smooth(dep,0,1.4)-.5*smooth(dep,1.6,5.1)
      depth=edge[:,2]+delta[ids,2]-dep
      motion[:,2]-=smooth(edge[:,2],141,147)*np.maximum(line[:,2]+motion[:,2]-depth,0)
      motion[:,1]-=smooth(edge[:,2],141,147)*np.maximum(line[:,1]+motion[:,1]-limit,0)
    offsets[key].append(motion)
 n=len(lines);m=len(edge)
 xyz=np.vstack(lines)
 faces=surface(n,m)
 # Seal the two ends of the liner behind the visible slit. Its first
 # and last rim vertices coincide at each end, including in every pose.
 cap=[]
 for i in range(8):
  j=n-1-i
  if i:cap.append([i+1,i,j])
  cap.append([i+1,j,j-1])
 cap=np.array(cap)*m
 faces=np.vstack([faces,cap,cap[:,::-1]+m-1])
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
  # Follow the longer front fold without moving the rear molars. Apply
  # the fit in rest space so each dental arch stays rigid in motion.
  v=v.copy()
  front=smooth(v[:,2],104,145)
  v[:,1]+=5.1-1.25*front
  v[:,2]+=2.5+1.9*front
  v[:,0]*=.96
  uv=np.c_[np.clip(tone,0,1),np.full(len(v),band)]
  keys={}
  if lower:
   for name_key,t in SAMPLES.items():
    delta=travel(v,t)
    if extra is not None: delta+=extra(t)
    keys[name_key]=delta
   keys.update(shapes or {})
  mesh(name,v,f,'Enamel' if band==.7 else 'Oral',uv,keys=keys)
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
 x=u*11.8*(1-.32*t)+u*1.25*smooth(t,.28,-.2)
 z=110+21.0*t
 groove=1.17*np.exp(-(x/1.67)**2)*smooth(h,0,.7)*smooth(t,.97,.45)
 y=71.3+5.25*h-.62*t-groove
 v=np.c_[x,y,z]
 lift=smooth(z,94,131)
 def extra(t):
  # Root rides the mandible. Mid-body arches during speech and the
  # free tip lifts progressively behind the lower incisors.
  belly=np.exp(-((z-117)/12)**2)
  return np.c_[0*x,2.8*t*lift+2.6*t*(1-t)*belly,.18*t*lift]
 tone=(.23+.65*smooth(z,100,131))*(.55+.45*smooth(h,-.37,.59))*(1-.17*groove)
 # Tongue body raises for a front vowel and draws back for a rounded
 # one. Keep the mobile tip behind the mandibular incisors.
 arch=np.exp(-((z-118)/11)**2)*smooth(h,-.95,.48)
 shapes={'wide':np.c_[0*x,2.45*arch,-.55*lift],
         'round':np.c_[-.07*x*lift,1.35*arch,-2.1*lift]}
 emit('Tongue',v,tongue.faces,tone,.5,True,extra,shapes)
