"""Triangle pair separating-axis test after a broad phase using radial bounds."""
import argparse
import numpy as np
import trimesh as tr
from scipy.spatial import cKDTree
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('hood',nargs='?',default='docs/Husky-S4.glb',help='Hood-only GLB in metres')
args=parser.parse_args()
m=tr.load(args.hood,force='mesh',process=False)
a=m.triangles*1000

def bound(t):
 c=t.mean(axis=1)
 r=np.linalg.norm(t-c[:,None,:],axis=2).max(1)
 return c,r
ca,ra=bound(a)
tree=cKDTree(ca)
def check(o):
 b=o.triangles*1000
 cb,rb=bound(b)
 count=0
 for start in range(0,len(b),6000):
  p=cb[start:start+6000]
  near=tree.query_ball_point(p,rb[start:start+6000]+ra.max(),return_sorted=False)
  j=np.repeat(np.arange(start,start+len(p)),[len(v) for v in near])
  if not len(j):continue
  i=np.concatenate(near).astype(int)
  keep=np.linalg.norm(ca[i]-cb[j],axis=1)<=ra[i]+rb[j]+1.e-4
  if not keep.any():continue
  A,B=a[i[keep]],b[j[keep]]
  keep=((A.min(1)<B.max(1)+.0001)&(B.min(1)<A.max(1)+.0001)).all(1)
  A,B=A[keep],B[keep]
  if not len(A):continue
  da=(A[:,1]-A[:,0],A[:,2]-A[:,1],A[:,0]-A[:,2])
  db=(B[:,1]-B[:,0],B[:,2]-B[:,1],B[:,0]-B[:,2])
  na=np.cross(da[0],da[1]);nb=np.cross(db[0],db[1])
  keep=np.ones(len(A),bool)
  for axis in [na,nb]+[np.cross(u,v) for u in da for v in db]+[np.cross(na,v) for v in da]+[np.cross(nb,v) for v in db]:
   a1,b1=[(x*axis[:,None,:]).sum(2) for x in (A,B)]
   keep &= (a1.min(1)<=b1.max(1)+1.e-8)&(b1.min(1)<=a1.max(1)+1.e-8)
   if not keep.any():break
  if keep.any():
   print('locations',A[keep].mean(1)[:2],flush=True)
   count+=keep.sum()
 print('intersecting pairs:',count,flush=True)
 return count
print('original head, shoulders')
if check(tr.load('docs/AM-056-tinted.glb',force='mesh',process=False)):
 raise ValueError('Static intersection with AM-056')
