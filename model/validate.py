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

# Keep the head and the most anterior point tied to the approved meshes.
import json
from pathlib import Path
base=tr.load('docs/AM-056-tinted.glb',force='mesh',process=False)
assert np.array_equal(base.vertices, head.vertices)
assert np.array_equal(base.faces, head.faces)
points=np.array(json.loads(Path('ring.json').read_text())['points'])
assert np.isclose(np.linalg.norm(np.diff(points,axis=0,append=points[:1]),axis=1).sum(),.560)
old=tr.load('docs/Husky-I.glb',process=False).geometry['Latex']
new=m.geometry['Latex']
def nose_tip(mesh):
 return mesh.vertices[np.argmax(mesh.vertices[:,2])]
assert np.allclose(nose_tip(old),nose_tip(new),rtol=0,atol=1e-7)
assert new.is_volume and new.is_watertight and new.body_count==1 and new.euler_number==-2

def dorsal_rise(mesh):
 # At each depth sample intersect every projected edge crossing
 # that station. The maximum Y gives the dorsal envelope.
 vertices=mesh.vertices*1000
 edges=mesh.edges_unique
 points=vertices[edges,1:]
 points=points[np.all((points[:,:,1]>110)&(points[:,:,0]<175),axis=1)]
 y,z=points.transpose(2,1,0)
 left,right=z.min(axis=0),z.max(axis=0)
 roof=[]
 for depth in np.arange(121,vertices[:,2].max(),.1):
  sel=(left<=depth)&(right>=depth)&(right>left)
  a,b=z[:,sel]
  c,d=y[:,sel]
  roof.append(np.max(c+(d-c)*(depth-a)/(b-a)))
 return np.max(roof-np.minimum.accumulate(roof))
rise=dorsal_rise(new)
print('AM-056 560 mm, nose tip (mm)',nose_tip(new)*1000,'dorsal rise (mm)',rise)
assert rise<.05
