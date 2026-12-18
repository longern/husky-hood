from avatar import *
# Project a soft dark folded lip into the animated crease in UV space.
a=np.load('hood.npz');v=a['v'];f=a['f'];uv=a['uv']
x,y,z=v.T
# Keep the paint independent of the speech amplitudes in the animated rig.
angle,h=oral.lip_coords(v)
mask=(z>85)&(abs(x)<48)&(abs(h)<29)
fs=f[mask[f].any(1)]
tex=np.asarray(Image.open('Hood.png')).copy().astype(float)/255
st=uv*len(tex)-.5
texMask=np.zeros(tex.shape[:2])
covered=np.zeros_like(texMask,dtype=bool)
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
  # The lips reveal a charcoal rolled edge at the new split.
  q=bary@h[fi]
  dark=smooth(abs(q),1.2,.33)*smooth(zz,oral.CORNER_Z-2,104)*smooth(abs(uu),45,39)
  shade=np.array([.064,.042,.046])
  tex[iy,ix]=lerp(tex[iy,ix],shade,dark[:,None])
  # Darken the cavity side of the two shell walls only.
  nn=bary@a['n'][fi]
  dot=nn[:,0]*uu+nn[:,2]*(zz-92)+nn[:,1]*(yy-87)
  interior=smooth(dot,0,-14)*smooth(zz,85,108)*smooth(abs(yy-86),24,12)*smooth(abs(uu),45,33)
  tex[iy,ix]=lerp(tex[iy,ix],np.array([.066,.026,.032]),interior[:,None])
  texMask[iy,ix]=dark
  covered[iy,ix]=True
 # Pad the re-painted seam into the UV gutters just as the shell
 # bake does. Bilinear filtering must not sample the old crease colour.
 from scipy.ndimage import gaussian_filter, distance_transform_edt
 dist,nearest=distance_transform_edt(~covered,return_indices=True)
 pad=(dist>0)&(dist<=3)&(texMask[tuple(nearest)]>.02)
 tex[pad]=tex[tuple(nearest[:,pad])]
 ids=np.where(texMask>.02)
 for col in range(3):
  blurred=gaussian_filter(tex[:,:,col],.7)
  tex[:,:,col][ids]=lerp(tex[:,:,col][ids],blurred[ids],.55)
 # Bring the black rubber up to the charcoal of the suit, leaving the
 # nostrils, mouth and mask shadows deep.
 floor=np.array([.082,.081,.078])
 tex[:]+=floor*smooth(tex,.018,.19)*smooth(tex,.5,.2)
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
