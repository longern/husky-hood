"""Reprofile the bottom of the S11 shell, in millimetres, without changing indices."""
from pathlib import Path
import hashlib
import json
import struct
import sys
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import CubicSpline
import trimesh

ROOT = Path(__file__).resolve().parents[1]
SOURCE = "e5f45089e780ea581a994266d104b806ade9d26a2c668596f4e30bb497bac2c8"

def fade(x, a, b):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*t*(10+t*(6*t-15))


def profile(v, f):
    # Each meridian has its own height. Use the two existing side walls above
    # the bulb to recover their neutral surface and tangent along the neck.
    x, y, z = v.T
    near = (y < 70) & (np.hypot(x,z+15)<84) & (x>=-4)
    f = f[near[f].all(1)]
    angle = np.degrees(np.arctan2(x, z+15))[f]
    lo, hi = angle.min(1), angle.max(1)
    grid = np.arange(0, 175.51, .25)
    sections = []
    for az in grid:
        a = np.deg2rad(az+.0001)
        s, c = np.sin(a), np.cos(a)
        tri = v[f[(lo<=az+.0001)&(hi>az+.0001)]]
        d = tri[:,:,0]*c-(tri[:,:,2]+15)*s
        i, j = np.where((d>0)!=(np.roll(d,-1,axis=1)>0))
        k = (j+1)%3
        w = d[i,j]/(d[i,j]-d[i,k])
        p = tri[i,j]+w[:,None]*(tri[i,k]-tri[i,j])
        lines = np.c_[p[:,0]*s+(p[:,2]+15)*c,p[:,1]].reshape(-1,2,2)
        sections.append(lines[lines[:,:,0].min(1)>25])
    def smooth(arr, sigma):
        return gaussian_filter1d(arr,sigma/.25,axis=0,mode="mirror")
    bottom = smooth([p[:,:,1].min() for p in sections],1.05)
    walls = []
    for lines, base in zip(sections,bottom):
        p,q = lines.transpose(1,0,2)
        levels = base+np.array([2.,5.6,7.3,9.0])[:,None]
        j,i = np.where((p[:,1]<levels)!=(q[:,1]<levels))
        r = p[i,0]+(q[i,0]-p[i,0])*(levels[j,0]-p[i,1])/(q[i,1]-p[i,1])
        walls.append([[r[j==k].min(),r[j==k].max()] for k in range(len(levels))])
    walls=smooth(walls,.98)
    mid=walls.mean(2)
    slope=smooth((mid[:,3]-mid[:,1])/3.4,1.24)
    center=mid[:,2]
    dr=np.gradient(center, np.deg2rad(grid))-slope*np.gradient(bottom,np.deg2rad(grid))
    half=1.51*np.sqrt(1+slope*slope+(dr/center)**2)
    # Preserve the reinforced landing of the zip and blend into the same
    # radius on both sides. Do not modify zipper tape, teeth or slider.
    half += fade(grid,167,174)*(np.diff(walls[:,2]).ravel()*.5-half)
    return CubicSpline(grid,np.c_[bottom,mid[:,0],center,slope,half],bc_type="clamped")


def shape(points, curve):
    x, y, z = points.T
    r=np.hypot(x,z+15)
    t=np.abs(np.degrees(np.arctan2(x,z+15)))
    base,pivot,center,slope,half=curve(t.clip(0,175.5)).T
    h=y-base
    ids=np.flatnonzero((h<12)&(r>25)&(r<84)&(y<69))
    h=h[ids]
    radius=half[ids]
    # Unroll the old return along its arc, then compress it to a narrow
    # eased corner on either side of a nearly flat, full-thickness cut face.
    delta=r[ids]-np.where(h<2,pivot[ids],center[ids]+slope[ids]*(h-7.3))
    s=np.where(h<2,1.91*np.arctan2(np.abs(delta),2-h),
               1.91*np.pi/2+h-2)
    bevel=.295+.057*fade(t[ids],40,0)
    rise=bevel*np.logaddexp(0,(s-radius)/bevel)
    lifted=.37*fade(t[ids],173,151)+rise
    lateral=np.sign(delta)*(s-rise)
    goal=center[ids]+slope[ids]*(lifted-7.3)+lateral
    w=fade(h,11.5,4.5)
    w*=fade(t[ids],175.55,170.5)
    dr=w*(goal-r[ids])
    dy=w*(lifted-h)
    moved=points.copy()
    moved[ids]+=np.c_[x[ids]*dr/r[ids],dy,(z[ids]+15)*dr/r[ids]]
    return moved


def normals(p,q,f,n):
    changed=np.any(p!=q,axis=1)
    region=np.unique(f[changed[f].any(axis=1)])
    mesh=trimesh.Trimesh(q,f,process=False)
    n[region]=mesh.vertex_normals[region]
    idx=f[changed[f].any(axis=1)]
    def vectors(v):
        a,b,c=v[idx].transpose(1,0,2)
        return np.cross(b-a,c-a)
    u,v=vectors(p),vectors(q)
    ratio=np.linalg.norm(v,axis=1)/np.linalg.norm(u,axis=1)
    cos=(u*v).sum(1)/np.linalg.norm(v,axis=1)/np.linalg.norm(u,axis=1)
    print('changed',changed.sum(),'area ratio',np.percentile(ratio,[0,1,50,99,100]),
          'angles',np.percentile(np.degrees(np.arccos(cos.clip(-1,1))),[95,99,100]))
    print('largest movement',np.max(np.linalg.norm(q-p,axis=1)))
    return mesh


def graphite(v):
    # Continue the rear cap down through the entire hem. The hand-sprayed
    # fade remains on the sides, away from the centre of the nape.
    x,y,z=v.T
    theta=np.degrees(np.arctan2(np.abs(x),z+15))
    return fade(theta,94,124)*fade(y,76,63)


def main(src):
    dst = ROOT / "docs"
    buf = bytearray(src.read_bytes())
    if hashlib.sha256(buf).hexdigest() != SOURCE:
        raise ValueError("Expected the original S11 GLB with rolled hem from d42bc7a")
    (ROOT / "build").mkdir(exist_ok=True)
    size=struct.unpack_from('<I',buf,12)[0]
    doc=json.loads(buf[20:20+size])
    m=doc['meshes'][0]['primitives'][0]
    def att(idx,dtype,n):
        a=doc['accessors'][idx]
        start=28+size+doc['bufferViews'][a['bufferView']]['byteOffset']+a.get('byteOffset',0)
        return np.frombuffer(buf,dtype,a['count']*n,start).reshape(-1,n)
    pos=att(m['attributes']['POSITION'],'<f4',3)
    norm=att(m['attributes']['NORMAL'],'<f4',3)
    color=att(m['attributes']['COLOR_0'],'u1',4)
    f=att(m['indices'],'<u4',1).reshape(-1,3)
    p=pos.astype(float)*1000
    curve=profile(p,f)
    q=shape(p,curve)
    mesh=normals(p,q,f,norm)
    assert mesh.is_volume and mesh.euler_number==-2
    pos[:]=q/1000
    weight=graphite(q)
    # Match the colour of the existing graphite above the neck.
    rgb=color[:,:3].astype(float)
    color[:,:3]=np.rint(rgb+weight[:,None]*(np.minimum(rgb,[17,16,17])-rgb))
    hardware={}
    palette={"Zipper tape": [13,12,13], "Zipper teeth":[15,14,15], "Zipper slider":[15,14,15]}
    for mesh_part in doc['meshes'][1:]:
        name=mesh_part['name']
        attrs=mesh_part['primitives'][0]['attributes']
        heights=att(attrs['POSITION'],'<f4',3)[:,1]*1000
        rgba=att(attrs['COLOR_0'],'u1',4)
        rgb=rgba[:,:3].astype(float)
        rgba[:,:3]=np.rint(rgb+fade(heights,69,63)[:,None]*(palette[name]-rgb))
        hardware[name]=rgba.copy()
    info=doc['accessors'][m['attributes']['POSITION']]
    info['min']=pos.min(0).tolist()
    info['max']=pos.max(0).tolist()
    txt=json.dumps(doc,separators=(',',':')).encode()
    txt+=b' '*(-len(txt)%4)
    head=struct.pack('<4sIII4s',b'glTF',2,len(buf)+len(txt)-size,len(txt),b'JSON')
    (dst/'Husky-S11.glb').write_bytes(head+txt+buf[20+size:])
    np.savez_compressed(ROOT / 'build' / 'hem.npz',v=q-p,c=color,**hardware)


if __name__=='__main__':
    if len(sys.argv) != 2:
        sys.exit("Usage: python model/trim_hem.py build/rolled.glb")
    main(Path(sys.argv[1]))
