import sys
import numpy as np, trimesh as tr
from scipy.spatial.transform import Rotation
from scipy.ndimage import maximum_filter
from scipy.sparse import coo_matrix
b=np.load('build/outer.npz')
m=tr.Trimesh(b['v'],b['f'],process=False)
p=m.vertices.astype('f');n=m.vertex_normals.astype('f')
pts=np.vstack([p,m.triangles_center.astype('f')])
ambient=np.zeros(len(p));total=ambient.copy()
for R in Rotation.random(24,random_state=155).as_matrix().astype('f'):
 x,y,z=(pts@R).T
 i,j=np.rint(np.array([x,y])*1.6+640).astype(int)
 buf=np.full((1280,1280),-1e4,'f')
 np.maximum.at(buf,(i,j),z)
 D=maximum_filter(buf,7)[i[:len(p)],j[:len(p)]]-z[:len(p)]
 w=(n@R[:,2]).clip(0)
 ambient+=w*np.clip((D-2.8)*.28,0,1)
 total+=w
i,j=m.edges.T
A=coo_matrix((np.ones(len(i)),(i,j)),shape=(len(p),len(p))).tocsr()
ao=ambient/total
for _ in range(6):ao=(ao+A@ao/A.sum(1).A1)/2
np.save('build/ao',ao)
