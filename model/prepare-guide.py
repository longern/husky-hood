from design import *
from pathlib import Path
g=np.load('build/outer.npz')
m=tr.Trimesh(g['v'],g['f'],process=False)
region=np.load('build/regions.npz')
colors=np.c_[region['dark'],region['black'],np.load('build/ao.npy')]
with open('build/guide.bin','wb') as output:
 np.array([len(m.vertices),len(m.faces)],'<u4').tofile(output)
 np.hstack([m.vertices,m.vertex_normals,colors]).astype('<f4').tofile(output)
 m.faces.astype('<u4').tofile(output)
