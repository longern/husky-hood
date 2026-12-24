"""Face-local construction planes in the 1280-square head design.
X and Y are silhouette landmarks. Depth is authored in physical millimetres.
"""
import numpy as np

from contours import Shell, inside, trace

from geometry import v3, mix, norm
from avatar import COAT, GOLD

EYE=1622.
UNIT=.432


def world(x,y,z):
    return v3((x-640)*UNIT, EYE+(780-y)*UNIT,z)


def mirror(x,sign):
    return 640+sign*(x-640)


def shell(loop,z,depth=0,back=0,rounding=48,spacing=16):
    def mapper(x,y,d):
        base=z(x,y) if callable(z) else np.broadcast_to(z,x.shape)
        if not depth and not back:return world(x,y,base)
        t=np.minimum(d/rounding,1)
        relief=np.sqrt(t*(2-t))
        return world(x,y,base+depth*relief),world(x,y,base-back*relief)
    return Shell(loop,mapper,spacing)


def reflected(loop,side):
    return np.c_[mirror(loop[:,0],side),loop[:,1]]


def enamel(m,name,loop,z,depth,back,rounding,base,accents=(),spacing=16,resolution=.78,pressure=None,material=None):
    g=shell(loop,z,depth,back,rounding,spacing)
    # At the tangent the side normals lie in the design plane. The VRM
    # renderer expands them for MToon outlines only on visible silhouettes.
    rim=g.p[:g.rim]
    tangent=sum((np.roll(rim,-i,0)-np.roll(rim,i,0))*weight
                for i,weight in [(1,1.0),(2,.64),(3,.23)])
    normal=norm(np.cross(tangent,[0,0,1]))
    if (normal*g.n[:g.rim]).sum()<0:normal*=-1
    g.n[:g.rim]=normal
    # Relax normals inside the bevel, keeping its outer tangent intact.
    count=(g.rim+len(g.p))//2
    for sl,sign in [(slice(g.rim,count),1),(slice(count,None),-1)]:
        g.n[sl]=norm(g.n[sl]+[0,0,.82*sign])
    if not accents and pressure is None:
        shade="Fur" if np.array_equal(COAT,base) else "Citrine" if np.array_equal(GOLD,base) else "Snow tuft"
        m.add(name,material or shade,g)
        return g
    # Split UVs at the tangency ring, sharing its normals between both sides.
    # The reverse is plain even if the front is decorated all the way to the edge.
    n,gap=g.rim,len(g.xy)
    count=(gap+n)//2
    g.p=np.vstack([g.p,g.p[:n]])
    g.n=np.vstack([g.n,g.n[:n]])
    g.uv=np.vstack([g.uv,np.zeros((n,2))])
    if pressure is not None:
        g.uv[-n:]=g.uv[:n]
        if loop[:,0].mean()>640:g.uv[:,0]=1-g.uv[:,0]
        g.uv[:,0]=g.uv[:,0]*.487+.006
        g.uv[count:,0]+=.50
    else:
        g.uv[count:]=0
    back_faces=g.tris[len(g.tris)//2:]
    back_faces[back_faces<n]+=gap
    w,h=np.maximum(np.ceil(np.ptp(loop,axis=0)*resolution).astype(int),26)
    def point(u,v):
        if pressure is not None:u=(np.remainder(u,.5)-.006)/.487
        return np.stack([u,v],axis=1)*np.ptp(loop,axis=0)+loop.min(0)
    def texture(u,v):
        xy=point(u,v)
        c=np.broadcast_to(base,(len(u),3)).copy()
        for path,tint in accents:
            c=mix(c,tint,inside(path,xy)&((u<.5) if pressure is not None else True))
        # Allocate a swatch for the solid back at a guaranteed unused UV.
        c[(u<.015)&(v<.015)]=base
        return c
    if pressure is None:
        m.panel(g,texture,(w,h),"head",name)
    else:
        m.panel(g,texture,(2*w,h),"head",name,pressure=lambda u,v:pressure(*point(u,v).T))
    return g
