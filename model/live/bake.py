from geom import *
import xatlas
def build():
 v,f,n,c=source()
 # Decimate the original print shell as a single connected surface, preserving the holes.
 p,g=dec(v,f,42000)
 print('simplified',p.shape,g.shape,flush=True)
 # Tiled UV atlas, then project the original high-resolution paint back to it.
 at=xatlas.Atlas(); at.add_mesh(p.astype('f'),g.astype('uint32'))
 po=xatlas.PackOptions();po.resolution=1536;po.padding=5
 co=xatlas.ChartOptions();co.max_iterations=1
 at.generate(co,po)
 mapping,tri,uv=at[0]
 size=1536
 image=np.zeros((size,size,3),np.float32);mask=np.ones((size,size),bool)
 print('UV',mapping.shape,at.width,at.height,flush=True)
 tree=cKDTree(v)
 a,b,d=(uv[tri].astype(float)*size-.5).transpose(1,0,2)
 t=np.array([a,b,d])
 lo=t.min(0).astype(int).clip(0,size-1);hi=np.ceil(t.max(0)).astype(int).clip(0,size-1)
 sides=hi-lo+1
 v0=p[mapping]
 normals=normal(p,g)[mapping]
 for start in range(0,len(tri),1500):
  ids=np.arange(start,min(len(tri),start+1500))
  counts=sides[ids].prod(1)
  idx=np.repeat(ids,counts)
  pos=np.arange(len(idx))-np.repeat(counts.cumsum()-counts,counts)
  ix,iy=(lo[idx]+np.c_[pos%sides[idx,0],pos//sides[idx,0]]).T
  r=np.c_[ix,iy]-a[idx];u=b[idx]-a[idx];w=d[idx]-a[idx]
  det=u[:,0]*w[:,1]-u[:,1]*w[:,0]
  det[abs(det)<1e-9]=1e-9
  h=(r[:,0]*w[:,1]-r[:,1]*w[:,0])/det
  k=(u[:,0]*r[:,1]-u[:,1]*r[:,0])/det
  valid=(h>=0)&(k>=0)&(h+k<=1)
  h=h[valid];k=k[valid]
  bary=np.c_[1-h-k,h,k]
  xyz=np.einsum('ij,ijk->ik',bary,v0[tri[idx[valid]]])
  dist,neighbors=tree.query(xyz,4,workers=3)
  weights=1/(dist**2+.025)
  color=np.einsum('ij,ijk->ik',weights/weights.sum(1)[:,None],c[neighbors])
  image[iy[valid],ix[valid]]=color
  mask[iy[valid],ix[valid]]=False
 nearest=distance_transform_edt(mask,return_distances=False,return_indices=True)
 image[mask]=image[tuple(nearest[:,mask])]
 # Fill unused texels with a neutral material beyond the gutter.
 yy,xx=np.ogrid[:size,:size]
 image[((nearest[0]-yy)**2+(nearest[1]-xx)**2)>80]=[.068,.064,.068]
 Path('Hood.png').write_bytes(png(linear(image)))
 np.savez_compressed('hood.npz',v=v0,n=normals,f=tri,uv=uv)
if __name__=='__main__':build()
