"""Helpers for the Gray Dog sculpt. Right handed, +Y up, +Z forward, millimetres."""
import numpy as np
from scipy.interpolate import PchipInterpolator

PI = np.pi
TAU = 2*PI


def v3(x, y, z):
    return np.stack(np.broadcast_arrays(x,y,z),axis=-1)


def norm(v):
    return v / np.maximum(1.e-12,np.linalg.norm(v,axis=-1,keepdims=True))


def smooth(a, b, t):
    w = np.clip((t-a)/(b-a),0,1)
    return w*w*(3-2*w)


def mix(a, b, t):
    f = np.asarray(t)[...,None]
    return a*(1-f)+b*f


def profile(rows):
    rows=np.array(rows,float)
    return PchipInterpolator(rows[:,0],rows[:,1:])


def binding(t, *anchors):
    out={}
    previous=1
    for (x,k),(end,_) in zip(anchors,anchors[1:]):
        remainder=smooth(x,end,t)
        out[k]=previous-remainder
        previous=remainder
    out[anchors[-1][1]]=previous
    return out


class Patch:
    def __init__(self, cols, rows, surface, reverse=False, closed=True):
        self.cols,self.rows=cols,rows
        self.reverse,self.closed=reverse,closed
        u,v=np.meshgrid(np.linspace(0,1,cols+1),np.linspace(0,1,rows+1))
        self.u,self.v=u.ravel(),v.ravel()
        self.uv=np.stack([self.u,self.v],-1)
        self.p=surface(self.u,self.v)
        i=np.arange(u.size).reshape(u.shape)[:-1,:-1].ravel()
        self.tris=(i[:,None]+[0,1,cols+1,1,cols+2,cols+1]).reshape(-1,3)
        if reverse:
            self.tris=self.tris[:,::-1]
        self.n=self.normals(self.p)

    def poles(self):
        """Join the terminal rings of a closed, tapered loft at two poles."""
        assert self.closed
        stride=self.cols+1
        keep=np.r_[0,np.arange(stride,len(self.p)-stride),len(self.p)-1]
        ids=np.clip(np.arange(len(self.p))-self.cols,0,len(keep)-1)
        f=ids[self.tris]
        self.tris=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,2]!=f[:,0])]
        # The longitude seam has two UV values but one geometric position.
        for values in (self.p,self.n):
            values[stride-1::stride]=values[::stride]
        for a in (self.p,self.n,self.uv):
            a[0]=a[:stride-1].mean(axis=0)
            a[-1]=a[-stride:-1].mean(axis=0)
        self.p,self.n,self.uv=self.p[keep],norm(self.n[keep]),self.uv[keep]
        self.u,self.v=self.uv.T
        return self

    def normals(self,p):
        # A morph on a capped loft has one point at each end. Restore the
        # logical grid to evaluate its tangents, then collapse the caps.
        if self.closed and len(p)==(self.rows-1)*(self.cols+1)+2:
            n=self.normals(np.pad(p,((self.cols,self.cols),(0,0)),mode='edge'))
            return n[self.cols:-self.cols]
        p=p.reshape(self.rows+1,self.cols+1,3)
        dv,du=np.gradient(p,axis=(0,1))
        if self.closed:
            du[:,0]=du[:,-1]=(p[:,1]-p[:,-2])/2
        n=norm(np.cross(du,dv))
        # A tiny terminal ring gives tapered tips a single continuous normal.
        for row,near in [(0,1),(-1,-2)]:
            if self.closed and np.ptp(p[row],axis=0).max()<1:
                n[row]=norm(n[near,:-1].mean(axis=0))
        for col,near in [(0,1),(-1,-2)]:
            i=np.linalg.norm(n[:,col],axis=1)<.1
            n[i,col]=n[i,near]
        return n.reshape(-1,3)*(-1 if self.reverse else 1)


def oval(center, radii, cols=24, rows=16, warp=None):
    def surface(u,v):
        a,b=TAU*u,(v-.5)*PI
        c=np.maximum(.0001,np.cos(b))
        p=v3(c*np.sin(a),np.sin(b),c*np.cos(a))*radii
        return (warp(*p.T) if warp else p)+center
    return Patch(cols,rows,surface)


def sweep(line, width, ref=(0,0,1), cols=16, rows=18):
    def surface(u, v):
        tangent=norm(line(v+.0001)-line(v-.0001))
        U=norm(np.cross(tangent,ref))
        V=np.cross(U,tangent)
        w,h=width(v)
        return line(v)+U*(w*np.sin(TAU*u))[:,None]+V*(h*np.cos(TAU*u))[:,None]
    return Patch(cols,rows,surface)


def lock(root, guide, tip, width, depth, reference=(0,0,1), arc=1.08):
    """Draw a combed, pointed lock. Fixed section axes avoid kinks at the tip."""
    root,guide,tip=[np.asarray(p,float) for p in (root,guide,tip)]
    axis=norm(tip-root)
    U=norm(np.cross(axis,reference))
    V=np.cross(U,axis)
    def surface(u,v):
        a,b=(1-v)[:,None],v[:,None]
        center=root*a*a+2*guide*a*b+tip*b*b
        shrink=(1-v**1.32)**arc*.998+.002
        return center+U*(width*np.sin(TAU*u)*shrink)[:,None]+V*(depth*np.cos(TAU*u)*shrink)[:,None]
    return Patch(14,9,surface)


def ribbon(points, thickness, ref=(0,0,1), rows=24, cols=10):
    points=np.array(points,float)
    path=profile(np.c_[np.linspace(0,1,len(points)),points])
    def section(v):
        r=thickness(v) if callable(thickness) else thickness
        return r,r
    return sweep(path,section,ref,cols,rows)
