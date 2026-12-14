import sys
import numpy as np,trimesh as tr
from scipy.spatial import cKDTree
m=tr.load('build/Husky-AM056.glb',process=False)
print(m.geometry.keys())
head=m.geometry['AM-056']
p=head.vertices[head.vertices[:,1]>.036]
b=tr.util.concatenate([o for k,o in m.geometry.items() if k!='AM-056'])
d,i=cKDTree(b.vertices).query(p)
s=((p-b.vertices[i])*b.vertex_normals[i]).sum(1)
print('nearest vertex',1000*d.min(),1000*p[d.argmin()],'negative',sum(s<0))
t=b.triangles*1000
for side in (-1,1):
 a=t[(t[:,:,2].max(1)>93)&(t[:,:,1].min(1)<184)&(t[:,:,1].max(1)>170)]
 b,c,d=a.transpose(1,0,2)[:,:,:2]
 def cross(a,b):return a[:,0]*b[:,1]-a[:,1]*b[:,0]
 for x in np.arange(19,40,1):
  for y in np.arange(174,180,1):
   p=[side*x,y]
   tests=np.array([cross(q-p,r-p) for q,r in [(b,c),(c,d),(d,b)]])
   assert not np.any((tests.min(0)>=0)|(tests.max(0)<=0)),(p,side)
 print(side,'open')
