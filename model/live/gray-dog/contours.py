"""Curved silhouettes in a local design plane. Triangulate both skins of each solid
so the forward, tangential and reverse views see the same relief and ink border.
"""
import numpy as np
from scipy.spatial import Delaunay, cKDTree

from geometry import norm


def trace(start,*segments,step=9,rounded=1.0,closed=True):
    """Sample lines, quadratic and cubic spans at a near-uniform chord spacing."""
    spans=[]
    a=np.array(start,dtype=float)
    for seg in segments:
        p=np.vstack([a,np.reshape(seg,(-1,2))])
        length=np.linalg.norm(np.diff(p,axis=0),axis=1).sum()
        t=np.linspace(0,1,2+int(length/2))[:,None,None]
        while p.shape[-2]>1:
            p=p[...,:-1,:]*(1-t)+t*p[...,1:,:]
        spans.extend(p[:-1,0])
        a=p[-1,0]
    spans.append(a)
    if closed:spans.append(start)
    edges=np.array(spans)
    length=np.r_[0,np.cumsum(np.linalg.norm(np.diff(edges,axis=0),axis=1))]
    d=np.linspace(0,length[-1],max(6,int(np.ceil(length[-1]/step))),endpoint=not closed)
    xy=np.stack([np.interp(d,length,p) for p in edges.T],axis=1)
    for i in range(int(np.ceil(rounded))):
        s=min(rounded-i,1)*.235
        p=np.roll(xy,1,axis=0)+np.roll(xy,-1,axis=0)-2*xy
        if not closed:p[[0,-1]]=0
        xy+=s*p
    return xy


def fillet(loop,radius):
    """Round the insides of a tuft so the MToon envelope clears a notch."""
    x,y=loop.T
    sign=np.sign((x*np.roll(y,-1)-y*np.roll(x,-1)).sum())
    dist=np.linalg.norm(np.roll(loop,-1,axis=0)-loop,axis=1).mean()
    for _ in range(int((radius/dist)**2)+1):
        a=loop-np.roll(loop,1,axis=0)
        b=np.roll(loop,-1,axis=0)-loop
        negative=sign*(a[:,0]*b[:,1]-a[:,1]*b[:,0])<-.005
        loop=loop+negative[:,None]*(b-a)*.232
        edges=np.vstack((loop,loop[0]))
        arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(edges,axis=0),axis=1))]
        t=np.linspace(0,arc[-1],len(loop),endpoint=False)
        loop=np.stack([np.interp(t,arc,p) for p in edges.T],axis=1)
    return loop


def inside(loop,pts):
    x,y=pts.T
    hit=np.zeros(len(pts),bool)
    a,b=loop[-1]
    for c,d in loop:
        if b!=d:
            between=(y>b)!=(y>d)
            hit[between]^=x[between]<(y[between]-b)*(c-a)/(d-b)+a
        a,b=c,d
    return hit


def fill(loop,spacing):
    """A constrained triangulation. Bisect any absent contour edges."""
    lo,hi=loop.min(0),loop.max(0)
    x,y=np.meshgrid(np.arange(lo[0],hi[0],spacing),np.arange(lo[1],hi[1],spacing*.866))
    x[1::2]+=spacing*.5
    grid=np.column_stack([x.ravel(),y.ravel()])
    grid=grid[inside(loop,grid)]
    tree=cKDTree(loop)
    if len(grid):grid=grid[tree.query(grid)[0]>.51*spacing]
    for _ in range(9):
        xy=np.vstack([loop,grid])
        faces=Delaunay(xy).simplices
        n=len(loop)
        edges=faces[:,[0,1,1,2,2,0]].reshape(-1,2)
        test=np.abs(edges[:,0]-edges[:,1])
        adjacent=edges[(test==1)&(edges.max(1)<n)].min(1)
        missing=np.ones(n,bool)
        missing[adjacent]=False
        missing[-1]=not np.any((edges.min(1)==0)&(edges.max(1)==n-1))
        if not missing.any():break
        half=(np.roll(loop,-1,axis=0)+loop)*.5
        loop=np.insert(loop,np.nonzero(missing)[0]+1,half[missing],axis=0)
    else:
        raise ValueError("Folded contour or intersecting spans")
    # Nearly collinear samples along a straight edge may produce zero-area
    # triangles. Drop them before lifting the contour into a curved surface.
    a,b,c=xy[faces].swapaxes(0,1)
    u,v=b-a,c-a
    faces=faces[abs(u[:,0]*v[:,1]-u[:,1]*v[:,0])>1e-8]
    centers=xy[faces].mean(axis=1)
    faces=faces[inside(loop,centers)]
    distance=cKDTree(loop).query(xy)[0]
    return xy,faces,distance,n


def round_tips(xy,faces,d,n):
    """Separate the skins at pointed tips. Only consecutive rim vertices
    may share an edge between the front and back of a tuft.
    """
    edges=faces[:,[0,1,1,2,2,0]].reshape(-1,3,2)
    span=np.abs(edges[:,:,0]-edges[:,:,1])
    cuts=(edges.max(axis=2)<n)&(span>1)&(span<n-1)
    if not cuts.any():return xy,faces,d
    keep=~cuts.any(axis=1)
    split={}
    added=[]
    rebuilt=[]
    for tri,flags in zip(faces[~keep],cuts[~keep]):
        ring=[]
        for i,(a,b) in enumerate(zip(tri,np.roll(tri,-1))):
            ring.append(a)
            if not flags[i]:continue
            key=(min(a,b),max(a,b))
            if key not in split:
                split[key]=len(xy)+len(added)
                added.append((xy[a]+xy[b])*.5)
            ring.append(split[key])
        center=len(xy)+len(added)
        added.append(xy[tri].mean(axis=0))
        rebuilt.extend((a,b,center) for a,b in zip(ring,ring[1:]+ring[:1]))
    # Use the closest edge, not the closest sample, for the new bevel.
    rim=xy[:n]
    tangent=np.roll(rim,-1,axis=0)-rim
    offset=np.asarray(added)[:,None,:]-rim
    t=(offset*tangent).sum(axis=2)/np.maximum(1e-10,(tangent*tangent).sum(axis=1))
    gap=np.linalg.norm(offset-np.clip(t,0,1)[:,:,None]*tangent,axis=2).min(axis=1)
    return np.vstack([xy,added]),np.vstack([faces[keep],rebuilt]),np.r_[d,gap]


class Shell:
    """Triangular freeform patch, optionally closed by a second, curved back."""
    def __init__(self,loop,project,spacing=16):
        xy,tri,d,n=fill(loop,spacing)
        xy,tri,d=round_tips(xy,tri,d,n)
        self.xy=xy
        self.rim=n
        xyz=project(xy[:,0],xy[:,1],d)
        self.tris=tri[:,::-1]
        if isinstance(xyz,tuple):
            front,back=xyz
            self.p=np.vstack([front,back[n:]])
            self.tris=np.vstack([self.tris,np.where(tri<n,tri,tri+len(xy)-n)])
            self.xy=np.vstack([xy,xy[n:]])
        else:
            self.p=xyz
        self.uv=(self.xy-xy.min(0))/np.maximum(np.ptp(xy,axis=0),1)
        self.n=self.normals(self.p)

    def normals(self,p):
        a,b,c=p[self.tris].swapaxes(0,1)
        f=np.cross(b-a,c-a)
        n=np.zeros_like(p)
        for k in self.tris.T:np.add.at(n,k,f)
        small=np.linalg.norm(n,axis=1)<1e-8
        n[small]=[0,0,1]
        return norm(n)
