from geom import *
from hm_fit import fingers,thumb
from jaw import FIT as HOOD_FIT
import oral, collar, eyelids
from collections import OrderedDict
from scipy.spatial.transform import Rotation
from scipy.ndimage import gaussian_filter1d
from iris import print_eye
H=1488.
# Fit the wearable hood to the character sheet about the front cut edge.
# The input GLB, print measurements and all local lip/iris coordinates stay in mm.
COLLAR=np.array([0,H+15,-15])
def fit_hood(v):
 return COLLAR+(v-COLLAR)*HOOD_FIT

def align_landmarks(v,n=None):
 # Match the relaxed glove tips and knees in the front elevation. The
 # same smooth rest-space map applies to the rig and mesh after UV layout.
 x,y,z=v.T
 out=v.copy()
 arm=smooth(abs(x),246,728)
 rise=smooth(y,143,568)*smooth(y,937,568)
 out[:,0]-=30*np.sign(x)*arm
 lift=smooth(abs(x),53,164)*smooth(y,1100,1340)
 out[:,1]+=46*rise+23*lift
 if n is None:return out
 # Inverse-transpose of the diagonal Jacobian for the shading normals.
 def rate(u,a,b):
  t=np.clip((u-a)/(b-a),0,1)
  return 6*t*(1-t)/(b-a)
 nn=n.copy()
 nn[:,0]/=1-30*rate(abs(x),246,728)
 nn[:,1]/=1+46*(rate(y,143,568)-rate(y,568,937))
 nn[:,1]/=1+23*rate(y,1100,1340)*smooth(abs(x),53,164)
 nn[:,0]-=23*np.sign(x)*rate(abs(x),53,164)*smooth(y,1100,1340)*nn[:,1]
 nn/=np.linalg.norm(nn,axis=1)[:,None]
 return out,nn

bones=OrderedDict()
def bone(name,parent,p):
 bones[name]=(parent,np.array(p,float))
bone('hips',None,[0,915,-5])
for n,par,y,z in [('spine','hips',1050,0),('chest','spine',1185,0),('upperChest','chest',1313,-6),('neck','upperChest',1463,-14),('head','neck',1592,-13)]:
 bone(n,par,[0,y,z])
sides=[(1,'left'),(-1,'right')]
tips={}
for s,L in sides:
 def pair(name,p,x,y,z):bone(L+name,p,[s*x,y,z])
 pair('Shoulder','upperChest',56,1398,-10)
 pair('UpperArm',L+'Shoulder',192,1384,-7)
 pair('LowerArm',L+'UpperArm',465,1384,1)
 pair('Hand',L+'LowerArm',724,1389,9)
 pair('UpperLeg','hips',86,902,-5)
 pair('LowerLeg',L+'UpperLeg',117,499,12)
 pair('Foot',L+'LowerLeg',149,77,-11)
 pair('Toes',L+'Foot',164,36,121)
 for j,(a,b,c,d,r) in enumerate(fingers):
  fn=['Index','Middle','Ring','Little'][j]
  p=L+'Hand'
  for q,t in zip(['Proximal','Intermediate','Distal'],[0,.44,.75]):
   pair(fn+q,p,lerp(a,b*0+c,t),lerp(1388,1384,t),lerp(b,d,t));p=L+fn+q
  tips[p]=[s*c,1384,d]
 p=L+'Hand'
 for q,point in zip(['Proximal','Intermediate','Distal'],thumb):
  pair('Thumb'+q,p,*point);p=L+'Thumb'+q
 tips[p]=np.array(thumb[-1])*[s,1,1]
tailpts=np.array([[0,997,-78],[-8,859,-190],[-40,776,-282],[-94,749,-392],[-133,789,-465],[-148,875,-465],[-145,967,-392]],float)
tailcurve=CubicSpline(np.arange(len(tailpts)),tailpts)
for i,p in enumerate(tailpts):bone('Tail%02d'%i,'hips' if not i else 'Tail%02d'%(i-1),p)
names=list(bones)
def weight(v,part):
 x,y,z=v.T;u=np.abs(x)
 W=np.zeros((len(v),len(names)))
 def add(name,value):W[:,names.index(name)]+=value
 def chain(seq,t,scale,bands):
  for b,(a,c) in zip(seq,bands):
   f=smooth(t,a,c)
   add(b,scale*(1-f));scale=scale*f
  add(seq[-1],scale)
 if part=='Tail':
  t=np.linspace(0,6,len(v)//24).repeat(24)
  for i in range(7):add('Tail%02d'%i,np.maximum(0,1-abs(t-i)))
 elif part in ['Eyes','Mouth']:
  add('head',1.)
 elif part in ['Hood','ZipTop']:
  # The collar and zipper share the same neck ramp as the suit. Shift
  # the transition down in front of the throat, well behind the jaw.
  skull=smooth(y,H+18,H+138)
  jaw=smooth(z,42,98)*smooth(y,H+22,H+60)
  follow=lerp(skull,1.,jaw)
  add('head',follow)
  add('neck',1-follow)
 else:
  arm=smooth(u,125,245)*smooth(y,1245,1350)
  leg=smooth(y+80*smooth(u,78,0),971,761)
  for s,L in sides:
   test=(x*s>=0) if s==1 else (x<0)
   chain([L+q for q in ['UpperLeg','LowerLeg','Foot','Toes']],y,test*leg,[(573+np.maximum(12-z,0)*.85,415-np.maximum(12-z,0)*.85),(143,31),(0,-1)])
   toe=smooth(z,85,157)*smooth(y,85,42)*test
   W[:,names.index(L+'Toes')]=toe*W[:,names.index(L+'Foot')]
   W[:,names.index(L+'Foot')]*=1-toe
   a=arm*test
   # Blend armpit, clavicle and deltoid across the shoulder rotation.
   # Let the inner side of a flexing joint compress over a longer
   # distance than its outer side. VRM uses linear blend skinning.
   under=1394-y
   center=215+.17*under
   span=310+1.02*np.clip(under,-60,95)
   bind=smooth((u-center)/span,-.5,.5)
   # The extensor side wraps close to the olecranon. The flexor
   # surface travels over the larger radius between biceps and wrist.
   inside=smooth(np.maximum.reduce([y-1384,z-1,(y-1384+z-1)*.7071]),-22,51)
   elbow=smooth((u-465)/(98+365*inside),-.5,.5)
   add(L+'Shoulder',a*(1-bind))
   add(L+'UpperArm',a*bind*(1-elbow))
   chain([L+'LowerArm',L+'Hand'],u,a*bind*elbow,[(628,769)])
   mask=(u>744)&test
   inds=np.where(mask)[0]
   pt=np.c_[u[mask],y[mask],z[mask]]
   dist=[]
   fs=['Index','Middle','Ring','Little','Thumb']
   for fn in fs:
    p=bones[L+fn+'Proximal'][1]*[s,1,1];q=np.array(tips[L+fn+'Distal'])*[s,1,1]
    k=np.clip((pt-p)@(q-p)/sum((q-p)**2),0,1)
    dist.append(np.linalg.norm(pt-p-k[:,None]*(q-p),axis=1))
   for j,fn in enumerate(fs):
    ii=inds[np.argmin(dist,axis=0)==j]
    keys=[L+fn+n for n in ['Proximal','Intermediate','Distal']]
    xx=np.array([bones[k][1][0]*s for k in keys])
    alpha=smooth(u[ii],xx[0]-9,xx[0]+16)
    if j==4:alpha*=smooth(z[ii],29,56)
    W[ii,names.index(L+'Hand')]-=alpha*W[ii,names.index(L+'Hand')]
    for i,key in enumerate(keys):
     k=smooth(u[ii],xx[i+1]-9,xx[i+1]+9) if i<2 else 0.
     W[ii,names.index(key)]=alpha*(1-k)
     alpha=alpha*k
  chain(['hips','spine','chest','upperChest','neck','head'],y,(1-arm-leg).clip(0,1),[(953,1115),(1084,1245),(1210,1350),(1420,1502),(H+18,H+138)])
 J=np.argsort(-W,axis=1)[:,:4];A=np.take_along_axis(W,J,axis=1)
 assert A.sum(1).min()>.9
 A[A<1e-6]=0
 J[A==0]=0
 return J,A/A.sum(1,keepdims=True)

parts=[]
def mesh(name,v,f,mat,uv=None,n=None,keys=None,part=None):
 if (part or name) in ('Hood','Mouth','Eyes','ZipTop'):
  v=fit_hood(v)
  if name in ('Hood','ZipTop'):
   # The hood and zipper move together at the shared fitted collar.
   v=collar.shell(v)
  if keys:keys={key:d*HOOD_FIT for key,d in keys.items()}
  if n is not None:
   n=n/HOOD_FIT
   n/=np.linalg.norm(n,axis=1)[:,None]
   if name=='Hood':
    theta,d,r,rad,raw=collar.section(v)
    slope=.045+.24*smooth(theta,22,108)-.17*smooth(theta,122,177)
    surf=np.c_[v[:,0],slope*r,v[:,2]+15]
    surf/=np.maximum(np.linalg.norm(surf,axis=1)[:,None],1.)
    n=lerp(n,surf,(smooth(d,22,1)*smooth(r-rad,-2,-.6))[:,None])
    n/=np.linalg.norm(n,axis=1)[:,None]
 if n is None:n=normal(v,f)
 if uv is None:uv=np.zeros((len(v),2))
 j,w=weight(v,part or name)
 parts.append((name,v,f,n,mat,uv,j,w,keys or {}))
def paint(v):
 x,y,z=v.T;u=abs(x)
 # Fur-free, airbrushed ivory bib, stockings and glove pattern
 width=spline(y,[(813,-61),(883,-12),(910,10),(982,49),(1075,80),(1155,87),(1245,109),(1325,150),(1375,154),(1432,125),(1495,93),(1540,80)])[0]
 bib=np.clip(.5+(width-u)/84,-.32,1.32)*smooth(z,0,58)
 throat=np.clip(.5+(84-np.degrees(np.arctan2(u,z+15)))/85,-.32,1.32)
 bib=lerp(bib,throat,smooth(y,1440,1508))
 arm=np.clip(.5+(u+.44*(z-4)-1.34*(y-1388)-605)/116,0,1)*smooth(y,1220,1290)
 socks=np.clip(.5+(300-y-2.26*(u-145)-.15*z)/172,0,1)
 w=np.clip(np.maximum.reduce([bib,arm,socks]),0,1)
 _,d,_,_,_=collar.section(v)
 shade=1.-.82*smooth(d,-6,1)
 # Ambient occlusion in the shadow of the chin, pectoral folds and axillae.
 shade*=1-.29*np.exp(-((y-1508)/50)**2-(x/94)**2)*smooth(z,-18,36)
 shade*=1-.18*np.exp(-((y-1285-.005*(u-60)**2)/20)**2-((u-69)/74)**4)*smooth(z,16,89)
 shade*=1-.15*np.exp(-(x/18)**2-((y-1340)/58)**2)*smooth(z,44,93)
 for band in [1071,1150,1221]:
  shade*=1-.068*np.exp(-((y-band)/19)**2-((u-43)/47)**2)*smooth(z,45,90)
 # Subtle contact shade below the arm, between the legs, and at the toes.
 shade*=1-.75*np.exp(-((u-188)/43)**2-((y-1326)/78)**2-(z/89)**2)
 shade*=1-.43*np.exp(-(x/54)**2-((y-807)/146)**2-(z/74)**2)
 # Soft ambient occlusion between toes, kept out of the white instep.
 toe=u-149-.076*(z+8)
 for crease in [-36,0,36]:
  shade*=1-.36*np.exp(-((toe-crease)/4.3)**2)*smooth(z,115,161)*smooth(y,68,47)
 shade*=1-.51*smooth(y,35,8)
 return np.c_[.5+w/4,shade]


def body():
 a=np.load('body.npz')
 v,f,sole=a['v'],a['f'],a['sole']
 nn=normal(v,f)
 sole_ids,sole_tri=np.unique(f[sole],return_inverse=True)
 ids,tri=np.unique(f[~sole],return_inverse=True)
 mesh('Suit',v[ids],tri.reshape(-1,3),'Bicolor',paint(v[ids]),nn[ids])
 mesh('Outsole',v[sole_ids],sole_tri.reshape(-1,3),'Ink',n=nn[sole_ids],part='Suit')
 # Store skinning and the cut pattern for the low-resolution Blender
 # object as well. Controls stay on the original MakeHuman edge loops.
 cage=a['cage']
 joints,weights=weight(cage,'Suit')
 np.savez('cage.npz',v=align_landmarks(cage),uv=paint(cage),joints=joints,weights=weights,names=names)

def tube(points,radius,n=14,offset=0):
 p=np.array(points);a=np.gradient(p,axis=0)
 a/=np.linalg.norm(a,axis=1)[:,None]
 b=np.tile([1.,0,0],(len(p),1))
 for i,k in enumerate(a):
  m=b[max(0,i-1)]
  b[i]=m-k*(m@k);b[i]/=np.linalg.norm(b[i])
 c=np.cross(a,b);ang=np.arange(n)*2*np.pi/n+offset
 q=p[:,None,:]+np.asarray(radius).reshape(-1,1,1)*(np.cos(ang)[None,:,None]*b[:,None,:]+np.sin(ang)[None,:,None]*c[:,None,:])
 o=np.arange(n*(len(p)-1));l=o//n*n+(o+1)%n
 faces=np.r_[np.c_[o,l,o+n],np.c_[o+n,l,l+n]]
 return q.reshape(-1,3),faces
def tail():
 t=np.linspace(0,6,60)
 r=PchipInterpolator([0,1,2,3,4,5,5.7,5.92,6],[25,44,57,61,54,38,15,8,.52])(t)
 p=tailcurve(t)
 v,f=tube(p,r,24)
 q=np.repeat(t,24)
 f=np.vstack([f,[[len(v)-24,len(v)-24+i,len(v)-23+i] for i in range(1,23)]])
 # pale underside of the curling sickle, with a solid ivory tip
 val=(v-tailcurve(q))
 sign=np.sum(val*np.c_[-.63*smooth(q,0,2),-smooth(q,0,2)+.74*smooth(q,3,5),.75-1.34*smooth(q,2,4)],1)
 w=np.maximum(smooth(q,3.3,5.12),smooth(sign,-10,36))
 mesh('Tail',v,f,'Bicolor',np.c_[.5+.25*w,np.ones(len(q))])
def pads():
 raw=np.load('body.npz')
 x,y,z=raw['v'].T
 objects=[]
 for s,L in sides:
  # Ray cast from the palm side. A 2-D interpolator can accidentally
  # pick the back of a curved thumb or bridge the space between digits.
  faces=raw['f']
  faces=faces[(s*x[faces]>712).all(1)]
  pts=np.stack([s*x[faces],z[faces]],axis=-1)
  def surf(xx,zz):
   q=np.c_[xx,zz]
   keep=((pts.max(1)>=q.min(0))&(pts.min(1)<=q.max(0))).all(1)
   a,b,c=pts[keep].transpose(1,0,2)
   u=b-a;v=c-a;w=q[:,None]-a
   det=u[:,0]*v[:,1]-u[:,1]*v[:,0]
   det[abs(det)<1e-10]=np.nan
   i=(w[:,:,0]*v[:,1]-w[:,:,1]*v[:,0])/det
   j=(w[:,:,1]*u[:,0]-w[:,:,0]*u[:,1])/det
   h,l,r=y[faces[keep]].T
   return np.where((i>=0)&(j>=0)&(i+j<=1),h+(l-h)*i+(r-h)*j,np.inf).min(1)
  def cushion(cx,cz,a,b,depth,main=False):
   # Soft raised toe bean following the scanned palm instead of intersecting it.
   m=tr.creation.icosphere(subdivisions=3 if main else 2)
   xx,yy,zz=m.vertices.T
   r=1+.24*np.cos(3*np.arctan2(zz,xx))*np.hypot(xx,zz)**2 if main else 1.
   xq=cx+xx*a*r;zq=cz+zz*b*r
   if cz>60:zq+=.29*(xq-cx)
   yq=surf(xq,zq)
   assert np.isfinite(yq).all(), (cx,cz,(~np.isfinite(yq)).sum())
   yq+=yy*depth-.65
   m.vertices=np.c_[xq*s,yq,zq]
   if s<0:m.invert()
   objects.append(m)
  for cx,cz,rx,rz in [(875,47,13.6,7.1),(888,20,13.7,7.1),
                      (878,-7.8,13.6,7.1),(855,-33,12.1,6.7)]:
   cushion(cx,cz,rx,rz,4.2)
  cushion(815,65.5,11.5,5.85,4.5)
  cushion(769,9,22,20,6,True)
 h=tr.util.concatenate(objects)
 mesh('Paw pads',np.array(h.vertices),h.faces,'Ink',part='Suit')

def zipper():
 for top in [True,False]:
  V=[];F=[]
  if top:
   v,f,n,c=source(k=1)
   y=np.arange(46,246,2)
   z=np.array([v[abs(v[:,1]-h)<2.2,2].min() for h in y]);y=y+H
  else:
   v=np.load('body.npz')['v']
   y=np.arange(992,H+56,3.)
   sub=v[(abs(v[:,0])<19)&(v[:,2]<0)]
   from scipy.interpolate import LinearNDInterpolator
   z=LinearNDInterpolator(sub[:,:2],sub[:,2])(np.zeros(len(y)),y)
   z=np.interp(y,y[np.isfinite(z)],z[np.isfinite(z)])
  z=gaussian_filter1d(z.astype(float),1.)-.8
  if not top:
   # The suit dives inside the hood at the nape. Continue its zipper
   # along the outside radius up to the start of the hood zipper.
   z=lerp(z,-88.15-.07*(y-1538),smooth(y,1512,1538))
  def put(p,g):F.append(g+sum(len(o) for o in V));V.append(p)
  for dx,r in [(-6.2,1.9),(6.2,1.9),(0,3.25)]:
   put(*tube(np.c_[np.full(len(y),dx),y,z],r,6))
  for yy in np.arange(y.min(),y.max(),5):
   zz=np.interp(yy,y,z)
   block=tr.creation.box(extents=[7,2.85,2.4])
   put(block.vertices+[0,yy,zz-1.5],block.faces)
  if top:
   p,g,_,_=source(k=3)
   p,g=dec(p,g,540)
   put(p+[0,H,0],g)
  mesh('ZipTop' if top else 'ZipBack',np.vstack(V),np.vstack(F),'Metal')

def eye_surface(x,y):
 # Match the S18 sheet's outside cylinder. Continue along its tangent
 # under the outer canthus, beyond the visible print.
 a,b,r=-.135,.132,29.52
 u=(x-25.1)*np.cos(a)+(y-175.03)*np.sin(a)
 h=(y-175.03)*np.cos(a)-(x-25.1)*np.sin(a)
 limit=27.2
 arc=np.sqrt(r*r-np.minimum(u,limit)**2)-r
 arc-=limit/np.sqrt(r*r-limit*limit)*np.maximum(u-limit,0)
 # Recess the moving stack behind the bevel so the upper lid stays
 # inside the shell at rest and through the full blink.
 return 102.76-2.2+b*h+np.hypot(1,b)*arc

def expression(v,eye=False):
 x,y,z=v.T;u=abs(x)
 dy=y-eyelids.axis(u)
 def sl(a,b,c):
  return np.column_stack(np.broadcast_arrays(a,b,c))
 d={}
 for s,side in sides:
  if eye:
   d['blink'+side.title()]=sl(0,0,-.55*(s*x>0))
  else:
   # A small compression over the centre of the lid. The white surround
   # spans the rest of the blink, keeping the shell and both corners stable.
   top,low,seam=eyelids.closure(u)
   a=smooth(abs(dy),30,10)*smooth(z,69,88)*(s*x>0)
   travel=lerp(seam-low,seam-top,smooth(dy,-3,3))*a*.035
   d['blink'+side.title()]=sl(0,travel,.18*travel)
 if eye:
  center=smooth(abs(u-eyelids.CENTER),19.1,8.6)*smooth(abs(dy),15,7)
  for label,dx,dy0 in [('Left',4.75,0),('Right',-4.75,0),('Up',0,3.15),('Down',0,-3.15)]:
   tx,ty=dx*center,dy0*center
   d['look'+label]=sl(tx,ty,eye_surface(abs(x+tx),y+ty)-eye_surface(u,y))
  return d
 brow=np.exp(-((y-194)/15)**2-((u-eyelids.CENTER)/19)**2)*smooth(z,60,90)*smooth(dy,7,17)
 corner=np.exp(-((y-90)/12)**2-((z-100)/17)**2)*smooth(u,18,34)
 d['joy']=sl(x*.035*corner,6.3*corner+1.6*brow,1.3*corner)
 d['browsUp']=sl(0,6*brow,1.8*brow)
 d['frown']=sl(-x*.045*brow,(u-eyelids.CENTER)*.29*brow-4.8*corner,2.5*brow)
 return d
def face():
 a=np.load('hood.npz');v=a['v']
 nn=np.load('custom.npy')
 x,y,z=v.T
 axis=np.degrees(np.arctan2(abs(x),z+15))
 base=np.interp(axis,np.arange(0,181,15),[10.24,10.6,13.5,18.9,26.9,38.3,49.2,56.,56.1,51.9,48.8,46.2,45.])
 r=np.hypot(x,z+15)
 rad=np.interp(axis,np.arange(0,181,15),[45.2,45.5,47.2,49.4,52.2,54.1,57.3,61.6,64.7,65.6,63.8,59.8,59.4])
 iy=np.interp(axis,[0,55,90,125,180],[-.25,.045,.3,.39,.05])
 direct=np.c_[x/1.09,iy*r,z+15]
 direct/=np.linalg.norm(direct,axis=1)[:,None]
 blend=smooth(y-base,7,2)*smooth(r-rad,.12,1.15)
 nn=lerp(nn,direct,blend[:,None]);nn/=np.linalg.norm(nn,axis=1)[:,None]
 v,f,uv,nn,seam,rims=oral.split_lips(v,a['f'],a['uv'],nn)
 keys=expression(v)
 keys.update(oral.lip_motion(v,f,seam))
 mesh('Hood',v+[0,H,0],f,'Hood',uv,nn,keys)
 def inside(name,v,f,material,uv,keys):
  mesh(name,v+[0,H,0],f,material,uv,keys=keys,part='Mouth')
 oral.lining(inside,v,rims,keys)
 oral.mouth_parts(inside)

def eyes():
 # Fit two low-poly convex inserts under the existing openings. Retain
 # the original eye illustration without thousands of subpixel holes.
 def patch(n,m,s):
  row,col=np.mgrid[0:m,0:n]
  u=col.ravel()/(n-1);t=row.ravel()/(m-1)
  x=eyelids.CENTER+39*(u-.5)
  y=eyelids.axis(x)+30*(.5-t)
  z=eye_surface(x,y)-.48
  return np.c_[x*s,y,z],np.c_[u*.5+(s>0)*.5,t]
 eye=[patch(41,25,s) for s in [-1,1]]
 a=np.arange(41*24);a=a[(a%41)!=40]
 f=np.r_[np.c_[a,a+41,a+1],np.c_[a+1,a+41,a+42]]
 v=np.vstack([p for p,t in eye])
 mesh('Eyes',v+[0,H,0],np.r_[f[:,::-1],f+1025],'Eyes',np.vstack([t for p,t in eye]),keys=expression(v,True))
 eyelids.build(mesh,eye_surface,H,sides)
 colors=[]
 for s in [-1,1]:
  pts=patch(384,240,1)[0]
  cols=print_eye(pts,s)
  colors.append(linear(cols.reshape(240,384,3)))
 Path('Iris.png').write_bytes(png(np.hstack(colors)))
def materials():
 gradient=np.array([[.025,.024,.026],[.028,.026,.029],[.119,.106,.105],[.749,.673,.611],[.749,.673,.611]])
 u=np.arange(257)/64
 pal=np.array([np.interp(np.where(u<2,u,2+smooth(u,2.29,2.71)),np.arange(5),c) for c in gradient.T]).T
 Path('Paint.png').write_bytes(png(linear(np.tile(pal,(64,1,1))*np.linspace(.085,1.,64)[:,None,None])))
 return {'Lids':('Lids.png',.48,[1]*3),'Hood':('Hood-Live.png',.43,[1]*3),'Eyes':('Iris.png',.31,[1]*3),'Oral':('Oral.png',.62,[1,1,1]),'Enamel':('Oral.png',.43,[1,1,1]),'Bicolor':('Paint.png',.398,[1]*3),'Ink':(None,.46,[.028,.024,.022]),'Metal':(None,.51,[.052,.050,.055])}
def makeall():
 parts.clear();body();pads();tail();zipper();face();eyes()
 return materials()
