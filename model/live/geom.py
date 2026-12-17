import numpy as np, struct,json,sys,io
from pathlib import Path
import trimesh as tr, fast_simplification as fs
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt
from PIL import Image
from skimage.measure import marching_cubes

def source(file='Husky-S11',k=0):
 root=Path(__file__).resolve().parents[2]
 folder=root/'build'/'live' if file=='Husky-S11' else root/'docs'
 b=(folder/(file+'.glb')).read_bytes()
 l=struct.unpack_from('<I',b,12)[0]
 d=json.loads(b[20:20+l]); m=d['meshes'][k]['primitives'][0]
 def get(i):
  a=d['accessors'][i]; start=l+28+d['bufferViews'][a['bufferView']].get('byteOffset',0)+a.get('byteOffset',0)
  return np.frombuffer(b,{5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']],a['count']*{'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']],start).reshape(a['count'],-1)
 a=m['attributes']
 return get(a['POSITION'])*1000,get(m['indices']).reshape(-1,3),get(a['NORMAL']),get(a['COLOR_0'])[:,:3]/255 if 'COLOR_0' in a else None
def smooth(t,a,b):
 t=np.clip((t-a)/(b-a),0,1)
 return t*t*(3-2*t)
def lerp(a,b,t): return a+(b-a)*t
def spline(t,points):
 p=np.array(points)
 return CubicSpline(p[:,0],p[:,1:],bc_type='natural')(np.clip(t,p[0,0],p[-1,0])).astype('f').T
def dec(v,f,faces):
 q,g=fs.simplify(v.copy().astype('d'),f.copy().astype('i'),target_count=faces,agg=7)
 return q,g
def normal(v,f):
 return np.array(tr.Trimesh(v,f,process=False).vertex_normals)
def linear(rgb):
 return np.clip(1.055*np.maximum(rgb,0)**(1/2.4)-.055,0,1)
def png(rgb):
 b=io.BytesIO();Image.fromarray((np.clip(rgb,0,1)*255+.5).astype('uint8')).save(b,format='PNG');return b.getvalue()
