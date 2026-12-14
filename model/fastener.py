"""Draped rear closure with separate tapes, interlocking elements and pendant.
Units in the local frame are lateral mm, arclength mm and outward relief mm.
"""
from design import *
from scipy.ndimage import gaussian_filter1d
def attach(sc,m,rgb):
 x,y,z=m.vertices.T*1000
 band=(abs(x)>3.6)&(abs(x)<8)&(z<-65)
 ya=np.arange(41.35,255,.5)
 # Fit the surface of the outside of the roll, not its inner return.
 ids=np.where(band)[0]
 Z=[];tint=[]
 for q in ya:
  j=ids[abs(y[ids]-q)<1.05]
  ext=j[z[j]<np.min(z[j])+.79]
  Z.append(np.mean(z[ext])-.08)
  tint.append(np.median(rgb[ext],axis=0))
 Z=gaussian_filter1d(Z,4.5,mode='nearest')
 shade=gaussian_filter1d(np.array(tint),5,axis=0)
 S=np.r_[0,np.cumsum(np.hypot(np.diff(ya),np.diff(Z)))]
 curve=CubicSpline(S,np.c_[ya,Z]);top=np.interp(248.,ya,S)
 print('Rear closure along centre, mm',round(top,2),flush=True)
 ramp=CubicSpline(S,shade)
 def embed(piece,light):
  u,s,h=piece.vertices.T.copy()
  Y,Z=curve(s).T
  dy,dz=curve(s,1).T
  piece.vertices=np.column_stack((u,Y+h*dz,Z-h*dy))
  # The local basis has reversed winding due to its outward coordinate.
  if piece.volume<0:piece.invert()
  return piece, ramp(s)*light
 # Rounded end cross-section swept along arclength. These are solid parts.
 def ribbon(base,end,x0,x1,zc,rx0,rx1,rz,light,bevel=.26,step=1.05,n=12):
  r=min(bevel,(end-base)*.38,rz*.77,min(rx0,rx1)*.78)
  phi=np.arange(n)*np.pi*2/n+np.pi/n
  u=np.cos(phi);h=np.sin(phi)
  rows=np.r_[base,base+.22*r,np.linspace(base+r,end-r,int((end-base)/step)+2),end-.22*r,end]
  fillet=np.array([r,.27*r]+[0]*(len(rows)-4)+[.27*r,r])
  rings=[]
  for k,b in zip(rows,fillet):
   t=(k-base)/(end-base)
   w=rx0+t*(rx1-rx0)
   center=x0+t*(x1-x0)
   # rounded rectangle in section, rounded edges along the length
   local=np.array([center+(w-b)*np.sign(u)*abs(u)**.5,np.ones(n)*k,zc+(rz-b)*np.sign(h)*abs(h)**.5]).T
   rings.append(local)
  points=np.vstack(rings)
  faces=[]
  for j in range(len(rows)-1):
   for i in range(n):
    a=j*n+i;b=j*n+(i+1)%n
    faces.extend([(a,b,b+n),(a,b+n,a+n)])
  endrow=(len(rows)-1)*n
  for j in range(1,n-1):
   faces.extend([(0,j+1,j),(endrow,endrow+j,endrow+j+1)])
  return embed(tr.Trimesh(points,faces,process=False),light)
 cloth=[];elements=[];hardware=[]
 for k in [-1,1]:
  cloth.append(ribbon(.2,top+1,3.42*k,3.42*k,.065,3.44,3.44,.61,.77))
  cloth.append(ribbon(.4,top+.9,6.46*k,6.46*k,.40,.52,.52,.37,1))
  cloth.append(ribbon(.4,top-.36,3.12*k,3.12*k,.64,.45,.45,.36,.86))
  # The tapes seat along both sides of the actual slot.
  cloth.append(ribbon(.48,top,1.90*k,1.90*k,-.75,.55,.55,1.21,.64))
 # Alternating cast teeth with finer heads and broader heels.
 pitch=2.56
 for i,k in enumerate(np.arange(3.15,top-9.4,pitch/2)):
  sign=1 if i%2 else -1
  elements.append(ribbon(k-1.,k+1.,2.03*sign,2.03*sign,1.10,.98,.98,.58,.91,.26,.71,8))
  elements.append(ribbon(k-.56,k+.56,.29*sign,.29*sign,1.15,1.01,1.01,.57,1.03,.21,.68,8))
 # Bottom box, slider, bail and a flat tab with two real open windows.
 hardware.append(ribbon(.27,3.5,0,0,1.13,3.68,3.68,1.02,.89,.56))
 top-=.42
 hardware.append(ribbon(top-11.9,top+.66,0,0,1.53,3.35,5.20,1.55,.94,.82))
 hardware.append(ribbon(top-10.7,top-1.1,0,0,3.51,1.09,1.58,1.43,.91,.51))
 hardware.append(ribbon(top-3.4,top-1.5,0,0,4.58,3.52,3.52,.98,1.14,.5))
 for k in (-1,1):
  hardware.append(ribbon(top-26.9,top-2,3.42*k,2.54*k,4.22,1.08,.86,.92,.99,.56))
 hardware.append(ribbon(top-28.1,top-24.9,0,0,4.22,3.62,4.38,.92,1.01,.58))
 hardware.append(ribbon(top-19.8,top-9.35,0,0,4.22,3.82,3.40,.91,1,.62))
 hardware.append(ribbon(top-12.,top-10.85,0,0,5.14,2.50,2.5,.24,1.14,.2))
 for name,parts,matte in [('Zipper tape',cloth,.68),('Zipper teeth',elements,.47),('Zipper slider',hardware,.38)]:
  obj=tr.util.concatenate([o for o,c in parts])
  color=np.vstack([c for o,c in parts])
  assert obj.is_watertight and obj.is_winding_consistent and obj.is_volume
  obj.apply_scale(.001)
  obj.visual=tr.visual.TextureVisuals(material=tr.visual.material.PBRMaterial(name=name,baseColorFactor=[255]*4,roughnessFactor=matte,metallicFactor=.025))
  obj.visual.vertex_attributes['color']=np.column_stack([np.clip(color*255,0,255).astype('uint8'),np.full(len(color),255,'uint8')])
  sc.add_geometry(obj,geom_name=name,node_name=name)
  print(name,len(parts),len(obj.faces))
