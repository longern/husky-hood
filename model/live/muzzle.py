from avatar import *
# Project a soft dark folded lip into the animated crease in UV space.
a=np.load('hood.npz');v=a['v'];f=a['f'];uv=a['uv']
x,y,z=v.T
# Keep the paint independent of the speech amplitudes in the animated rig.
h,_=lip_fields(v)
mask=(z>122)&(abs(x)<37)&(y>65)&(y<99)
fs=f[mask[f].any(1)]
tex=np.asarray(Image.open('Hood.png')).copy().astype(float)/255
st=uv*len(tex)-.5
texMask=np.zeros(tex.shape[:2])
def finish():
 for fi in fs:
  p=st[fi];A=p[:2]-p[2]
  if abs(np.linalg.det(A))<1e-6:continue
  x0,y0=p.min(0).astype(int);x1,y1=np.ceil(p.max(0)).astype(int)
  jj,ii=np.mgrid[y0:y1+1,x0:x1+1]
  bary=(np.c_[ii.ravel(),jj.ravel()]-p[2])@np.linalg.inv(A)
  bary=np.c_[bary,1-bary.sum(1)]
  test=bary.min(1)>=-.002
  bary=bary[test];iy=jj.ravel()[test];ix=ii.ravel()[test]
  uu,yy,zz=(bary@v[fi]).T
  t=smooth(zz,125,142)*smooth(abs(uu),35,25)
  q=(bary@h[fi])/np.maximum(.05,bary@smooth(z[fi],87,142))
  dark=smooth(q,.015,.19)*smooth(q,.985,.82)*t
  shade=lerp(np.array([.074,.041,.044]),np.array([.31,.123,.144]),(smooth(q,.45,.9)*np.exp(-(uu/19)**2))[:,None])
  tex[iy,ix]=lerp(tex[iy,ix],shade,dark[:,None])
  texMask[iy,ix]=dark
 from scipy.ndimage import gaussian_filter
 ids=np.where(texMask>.02)
 for col in range(3):
  blurred=gaussian_filter(tex[:,:,col],.7)
  tex[:,:,col][ids]=lerp(tex[:,:,col][ids],blurred[ids],.55)
 Path('Hood-Live.png').write_bytes(png(tex))
 # Restore the high-density mask normals around the edge of the latex and eyeholes.
 P,G,N,C=source()
 tree=cKDTree(P)
 ds,ids=tree.query(v,6,workers=3)
 w=1/(ds**2+.023)
 nn=(w[:,:,None]*N[ids]).sum(1)
 nn/=np.linalg.norm(nn,axis=1)[:,None]
 mix=np.maximum.reduce([smooth(y,62,52),smooth(z,118,146),smooth(abs(y-176),16,5)*smooth(z,79,94)])
 nn=lerp(a['n'],nn,mix[:,None])
 nn/=np.linalg.norm(nn,axis=1)[:,None]
 np.save('custom.npy',nn.astype('f'))
finish()
