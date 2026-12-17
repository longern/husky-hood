from body import *
from collections import OrderedDict
from scipy.spatial.transform import Rotation
from scipy.ndimage import gaussian_filter1d
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from eye_print import print_eye
H=1488.
bones=OrderedDict()
def bone(name,parent,p):
 bones[name]=(parent,np.array(p,float))
bone('hips',None,[0,915,-5])
for n,par,y,z in [('spine','hips',1050,0),('chest','spine',1185,0),('upperChest','chest',1313,-6),('neck','upperChest',1463,-14),('head','neck',1580,-13)]:
 bone(n,par,[0,y,z])
sides=[(1,'left'),(-1,'right')]
tips={}
for s,L in sides:
 def pair(name,p,x,y,z):bone(L+name,p,[s*x,y,z])
 pair('Shoulder','upperChest',56,1398,-10)
 pair('UpperArm',L+'Shoulder',192,1394,-7)
 pair('LowerArm',L+'UpperArm',465,1384,1)
 pair('Hand',L+'LowerArm',724,1389,9)
 pair('UpperLeg','hips',86,902,-5)
 pair('LowerLeg',L+'UpperLeg',99,482,12)
 pair('Foot',L+'LowerLeg',113,77,-11)
 pair('Toes',L+'Foot',113,36,121)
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
tailpts=np.array([[0,966,-95],[4,913,-161],[29,843,-230],[82,803,-292],[143,818,-341],[173,878,-368],[157,931,-369]],float)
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
 elif part in ['Hood','ZipTop','Eyes','Mouth']:
  chain(['neck','head'],y,1,[(H+40,H+102)])
 else:
  arm=smooth(u,125,245)*smooth(y,1245,1350)
  leg=smooth(y,982,819)
  for s,L in sides:
   test=(x*s>=0) if s==1 else (x<0)
   chain([L+q for q in ['UpperLeg','LowerLeg','Foot','Toes']],y,test*leg,[(559,407),(143,31),(0,-1)])
   toe=smooth(z,85,157)*smooth(y,85,42)*test
   W[:,names.index(L+'Toes')]=toe*W[:,names.index(L+'Foot')]
   W[:,names.index(L+'Foot')]*=1-toe
   a=arm*test
   # Blend armpit, clavicle and deltoid across the shoulder rotation.
   bind=smooth(u,148-0.35*(y-1390),241-0.23*(y-1390))
   add(L+'Shoulder',a*(1-bind))
   chain([L+'UpperArm',L+'LowerArm',L+'Hand'],u,a*bind,[(417,514),(689,757)])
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
  chain(['hips','spine','chest','upperChest','neck','head'],y,(1-arm-leg).clip(0,1),[(953,1115),(1084,1245),(1210,1350),(1420,1518),(H+40,H+102)])
 J=np.argsort(-W,axis=1)[:,:4];A=np.take_along_axis(W,J,axis=1)
 assert A.sum(1).min()>.9
 A[A<1e-6]=0
 J[A==0]=0
 return J,A/A.sum(1,keepdims=True)

parts=[]
def mesh(name,v,f,mat,uv=None,n=None,keys=None,part=None):
 if n is None:n=normal(v,f)
 if uv is None:uv=np.zeros((len(v),2))
 j,w=weight(v,part or name)
 parts.append((name,v,f,n,mat,uv,j,w,keys or {}))
def body():
 a=np.load('body.npz');v=a['v'];f=a['f']
 x,y,z=v.T;u=abs(x)
 # Fur-free, airbrushed ivory bib, stockings and glove pattern
 width=spline(y,[(813,-61),(875,-7),(903,14),(982,58),(1095,86),(1170,93),(1245,115),(1325,139),(1385,123),(1440,100),(1495,80),(1540,80)])[0]
 bib=np.clip(.5+(width-u)/140,-.32,1.32)*smooth(z,0,58)
 throat=np.clip(.5+(105-np.degrees(np.arctan2(u,z+15)))/105,-.32,1.32)
 bib=lerp(bib,throat,smooth(y,1440,1508))
 arm=np.clip(.5+(u+.87*(z-4)-.35*(y-1388)-589)/236,0,1)*smooth(y,1220,1290)
 socks=np.clip(.5+(295-y-1.55*(u-106)-.18*z)/374,0,1)
 w=np.clip(np.maximum.reduce([bib,arm,socks]),0,1)
 edge=H+np.interp(np.degrees(np.arctan2(u,z+15)),np.arange(0,181,15),[14.6,15.3,17.1,20.9,27.3,36.3,45.9,52.6,54.2,52.,48.8,46.2,45.])
 shade=.99-.76*smooth(y-edge,-18,2)
 # Sole-integrated black grip surface
 ramp=.5+w/4
 # Split the outsole along the real perimeter. Dark sidewall and flat grip.
 m=tr.Trimesh(vertices=v,faces=f,process=False)
 top=tr.intersections.slice_mesh_plane(m,[0,1,0],[0,10.7,0])
 top.merge_vertices(digits_vertex=5)
 mat=tr.intersections.slice_mesh_plane(m,[0,-1,0],[0,10.7,0])
 mat.merge_vertices(digits_vertex=5)
 ii=cKDTree(v).query(top.vertices)[1]
 uv=np.c_[ramp[ii],shade[ii]]
 uv[top.vertices[:,1]<30]=[.75,.97]
 mesh('Suit',np.array(top.vertices),top.faces,'Bicolor',uv)
 mesh('Outsole',np.array(mat.vertices),mat.faces,'Ink',part='Suit')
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
 r=PchipInterpolator([0,1,2,3,4,5,5.7,5.92,6],[32,43,52,54,46,30,14,7,.35])(t)
 p=tailcurve(t)
 v,f=tube(p,r,24)
 q=np.repeat(t,24)
 # pale underside of the curling sickle, with a solid ivory tip
 val=(v-tailcurve(q))
 sign=np.sum(val*np.c_[.65*smooth(q,0,2),-smooth(q,0,2)+.82*smooth(q,3,5),.7-smooth(q,1,4)],1)
 w=np.maximum(smooth(q,3.94,5.62),smooth(sign,-17,47))
 mesh('Tail',v,f,'Bicolor',np.c_[.5+.25*w,np.ones(len(q))])
def pads():
 from scipy.interpolate import LinearNDInterpolator
 raw=np.load('body.npz')['v'];x,y,z=raw.T
 objects=[]
 for s,L in sides:
  ix=(x*s>720)&(y<1383)
  surf=LinearNDInterpolator(np.c_[s*x[ix],z[ix]],y[ix])
  def cushion(cx,cz,a,b,depth,main=False):
   # Soft raised toe bean following the scanned palm instead of intersecting it.
   m=tr.creation.icosphere(subdivisions=3 if main else 2)
   xx,yy,zz=m.vertices.T
   r=1+.24*np.cos(3*np.arctan2(zz,xx))*np.hypot(xx,zz)**2 if main else 1.
   xq=cx+xx*a*r;zq=cz+zz*b*r
   yq=surf(xq,zq)
   assert np.isfinite(yq).all()
   yq+=yy*depth-1.
   m.vertices=np.c_[xq*s,yq,zq]
   if s<0:m.invert()
   objects.append(m)
  for a,b,c,d,r in fingers:cushion(c-14,d,12.6,r*.68,4.)
  cushion(811,82,10.8,6.6,4.4)
  cushion(776,10,20.5,25,5,True)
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
   y=np.arange(977,H+50,3.)
   sub=v[(abs(v[:,0])<19)&(v[:,2]<0)]
   from scipy.interpolate import LinearNDInterpolator
   z=LinearNDInterpolator(sub[:,:2],sub[:,2])(np.zeros(len(y)),y)
   z=np.interp(y,y[np.isfinite(z)],z[np.isfinite(z)])
  z=gaussian_filter1d(z.astype(float),1.)-.8
  def put(p,g):F.append(g+sum(len(o) for o in V));V.append(p)
  for dx,r in [(-5,1.6),(5,1.6),(0,2.25)]:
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

def lip_fields(v):
 x,y,z=v.T;u=abs(x)
 angle=np.degrees(np.arctan2(u,z-92))
 chinY=spline(angle,[(0,84.45),(5,83.15),(10,81.55),(15,80.17),(23,78.82),(29,79.1),(35,80.5),(43,82.2),(50,84.2),(60,86),(75,89),(90,90.1)])[0]
 hinge=smooth(z,87,142)*smooth(y-chinY,1.05,-1.45)*smooth(y,37,61)*smooth(u,44,30)
 lips=smooth(z,107,149)*np.exp(-((y-89)/12)**2)*smooth(u,42,22)
 return hinge,lips

def expression(v,eye=False):
 x,y,z=v.T;u=abs(x)
 dy=y-175.45-.14*(u-32)
 def sl(a,b,c):
  return np.column_stack(np.broadcast_arrays(a,b,c))
 d={}
 for s,side in sides:
  a=smooth(abs(dy),28,8.6)*smooth(abs(u-32),28,14)*smooth(z,77,92)*(s*x>0)
  if eye:a=np.where(s*x>0,1.,0.)
  d['blink'+side.title()]=sl(0,-.975*dy*a,.16*a)
 if eye:
  # Move the painted iris behind the stationary eye aperture.
  center=smooth(abs(u-32.55),16.9,7.5)*smooth(abs(dy),10.9,4.5)
  for label,dx,dy0 in [('Left',3.4,0),('Right',-3.4,0),('Up',0,2.15),('Down',0,-2.15)]:
   d['look'+label]=sl(dx*center,dy0*center,(-.064*(u-28)*np.sign(x)*dx-.092*(y-176)*dy0)*center)
  return d
 brow=np.exp(-((y-194)/15)**2-((u-33)/19)**2)*smooth(z,60,90)
 corner=np.exp(-((y-90)/12)**2-((z-100)/17)**2)*smooth(u,18,34)
 hinge,lips=lip_fields(v)
 d['open']=sl(0,-(11.9+5.5*np.exp(-(x/11.6)**2))*hinge+1.2*lips,-2.8*hinge-3.1*np.sin(np.pi*hinge))
 d['round']=sl(-.12*x*lips,0,5*lips)
 d['wide']=sl(x*.09*lips,3*corner,-1*lips)
 d['joy']=sl(x*.035*corner,6.3*corner+1.6*brow,1.3*corner)
 d['browsUp']=sl(0,6*brow,1.8*brow)
 d['frown']=sl(-x*.045*brow,(u-34)*.29*brow-4.8*corner,2.5*brow)
 return d
def face():
 a=np.load('hood.npz');v=a['v']
 nn=np.load('custom.npy')
 x,y,z=v.T
 axis=np.degrees(np.arctan2(abs(x),z+15))
 base=np.interp(axis,np.arange(0,181,15),[14.6,15.3,17.1,20.9,27.3,36.3,45.9,52.6,54.2,52.,48.8,46.2,45.])
 r=np.hypot(x,z+15)
 rad=np.interp(axis,np.arange(0,181,15),[48.3,48.4,49.3,50.9,53.,55.7,60.,64.,64.8,65.1,62.9,59.4,59.4])
 iy=np.interp(axis,[0,55,90,125,180],[-.25,.045,.3,.39,.05])
 direct=np.c_[x/1.09,iy*r,z+15]
 direct/=np.linalg.norm(direct,axis=1)[:,None]
 blend=smooth(y-base,7,2)*smooth(r-rad,.12,1.15)
 nn=lerp(nn,direct,blend[:,None]);nn/=np.linalg.norm(nn,axis=1)[:,None]
 mesh('Hood',v+[0,H,0],a['f'],'Hood',a['uv'],nn,expression(v))
 # Fit two low-poly convex inserts under the existing openings. Retain
 # the original eye illustration without thousands of subpixel holes.
 def patch(n,m,s):
  row,col=np.mgrid[0:m,0:n]
  u=col.ravel()/(n-1);t=row.ravel()/(m-1)
  x=32.55+34*(u-.5)
  y=176+.14*(x-32)+19*(.5-t)
  z=101.5-.032*(x-28)**2-.046*(y-176)**2
  return np.c_[x*s,y,z],np.c_[u*.5+(s>0)*.5,t]
 eye=[patch(41,25,s) for s in [-1,1]]
 a=np.arange(41*24);a=a[(a%41)!=40]
 f=np.r_[np.c_[a,a+41,a+1],np.c_[a+1,a+41,a+42]]
 v=np.vstack([p for p,t in eye])
 mesh('Eyes',v+[0,H,0],np.r_[f[:,::-1],f+1025],'Eyes',np.vstack([t for p,t in eye]),keys=expression(v,True))
 colors=[]
 for s in [-1,1]:
  pts=patch(384,240,1)[0]
  cols=print_eye(pts,s)
  colors.append(linear(cols.reshape(240,384,3)))
 Path('Iris.png').write_bytes(png(np.hstack(colors)))
 # An extensible lining between the lip creases. The top and bottom
 # edges tuck under the latex and stretch with the jaw controls.
 t,u=np.mgrid[0:1:13j,-1:1:49j]
 u=u.ravel();t=t.ravel()
 x=30*u
 y0,z0=spline(abs(x),[(0,84.3,148.9),(4,83.4,148.4),(9,81.8,147.7),(13,80.5,144.9),(18,79.2,138.8),(22,79.3,133.7),(26,81.2,125.3),(30,84.8,114.7)])
 w=smooth(z0,90,142)
 roundness=np.maximum(0,np.sin(t*np.pi))**.74
 xyz=np.c_[x,y0+.25-.5*t,z0-1.9-2.6*(1-roundness)]
 delta=np.c_[0*x,w*(1-(12.9+5.5*np.exp(-(x/11.6)**2))*t),1.32*roundness-2.6*w*t]
 # Flat middle of the cavity with a warm reflected edge toward the jaw.
 idx=np.arange(49*12)
 idx=idx[idx%49<48]
 tri=np.r_[np.c_[idx,idx+49,idx+1],np.c_[idx+1,idx+49,idx+50]]
 c=np.linspace(-1,1,128)[None,:];b=np.linspace(0,1,80)[:,None]
 shine=np.exp(-((b-.765)/.205)**2-(c/.55)**4)
 rgb=np.array([.005,.0017,.0025])+shine[:,:,None]*[.083,.017,.02]
 Path('Lip.png').write_bytes(png(linear(rgb)))
 mesh('Mouth',xyz+[0,H,0],tri,'Lip',np.c_[u*.5+.5,t],keys={'open':delta,'round':np.c_[-.12*x,0*x,0*x+4.7],'wide':np.c_[.09*x,0*x,0*x-.9]})
def materials():
 gradient=np.array([[.013,.011,.012],[.016,.013,.014],[.077,.075,.081],[.826,.768,.709],[.826,.768,.709]])
 u=np.arange(257)/64
 pal=np.array([np.interp(np.where(u<2,u,2+smooth(u,2.29,2.71)),np.arange(5),c) for c in gradient.T]).T
 Path('Paint.png').write_bytes(png(linear(np.tile(pal,(64,1,1))*np.linspace(.45,1.,64)[:,None,None])))
 return {'Hood':('Hood-Live.png',.49,[1]*3),'Eyes':('Iris.png',.38,[1]*3),'Lip':('Lip.png',.97,[1,1,1]),'Bicolor':('Paint.png',.48,[1]*3),'Ink':(None,.61,[.025,.021,.020]),'Metal':(None,.51,[.052,.050,.055])}
def makeall():
 parts.clear();body();pads();tail();zipper();face()
 return materials()
