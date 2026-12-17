"""Tileable embossed latex grain, independent of the airbrush colour UVs."""

import numpy as np
from scipy.ndimage import gaussian_filter

from geom import Path, png

def texture():
 rng=np.random.default_rng(56)
 height=np.zeros((256,256))
 for sigma,weight in [(1.1,.42),(2.,.34),(3.8,.27),(10.,.12)]:
  h=gaussian_filter(rng.normal(size=height.shape),sigma,mode='wrap')
  height+=weight*h/h.std()
 dy,dx=np.gradient(height)
 n=np.stack([-dx,-dy,np.ones_like(dx)],axis=2)
 n/=np.linalg.norm(n,axis=2,keepdims=True)
 return png(n*.5+.5)

def unwrap(v,f):
 # Blender's smart projection is laid out per face corner. Split only
 # texture seams, retaining the shared smooth normals across islands.
 a=np.load('body.npz')
 uv=a['uv'][~a['sole']].reshape(-1,2)
 unique,ids=np.unique(np.c_[f.ravel(),uv.round(7)],axis=0,return_inverse=True)
 assert len(unique)<65535
 return unique[:,0].astype(int),ids.reshape(-1,3),unique[:,1:]*39

def tangents(v,f,n,uv):
 # glTF viewers can use these tangents directly, even for the second UV set.
 a,b,c=f.T
 u=uv[b]-uv[a];w=uv[c]-uv[a]
 d=u[:,0]*w[:,1]-u[:,1]*w[:,0]
 e=v[b]-v[a];g=v[c]-v[a]
 t=np.zeros_like(n);bit=np.zeros_like(n)
 for i in f.T:
  np.add.at(t,i,(e*w[:,1:]-g*u[:,1:])*np.sign(d[:,None]))
  np.add.at(bit,i,(g*u[:,0:1]-e*w[:,0:1])*np.sign(d[:,None]))
 t-=n*(n*t).sum(1,keepdims=True)
 bad=np.linalg.norm(t,axis=1)<1e-9
 t[bad]=np.cross(n[bad],np.eye(3)[np.argmin(abs(n[bad]),axis=1)])
 t/=np.linalg.norm(t,axis=1,keepdims=True)
 return np.c_[t,np.where((np.cross(n,t)*bit).sum(1)<0,-1.,1.)]
