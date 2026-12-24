"""Inset the triangular pink panel into the moving white muzzle at a shared edge."""
from types import SimpleNamespace

import numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.spatial import Delaunay, cKDTree

from mesh import Grid, xyz, unit, ease, PI
from head import H

WING = 28.68
HEIGHT = 14.0
CENTRE = -63.83
TIP = 271.50
COUNT = 112


def edge(t):
    s, c = np.sin(t), np.cos(t)
    x = WING*c*(1+.60*s+.115*s*s)
    y = CENTRE+HEIGHT*s-.56*c*c
    z = 252.75 + 1.25*s*s + 5.55*np.minimum(s,0)**2
    return xyz(x, y, z)


def sample_edge(n):
    ts = np.linspace(0, 2*PI, 4097)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(edge(ts)[:,:2],axis=0),axis=1))]
    return np.interp(np.arange(n)*d[-1]/n,d,ts)


def closest(x,y):
    # Find the closest stitch in the image plane and its outward normal.
    pt = np.column_stack((x,y))
    # Project onto a local segment first. Unbounded tangent updates
    # would overshoot at the tight turn of the wings on distant points.
    t = np.linspace(0,2*PI,2048,endpoint=False)
    nodes = edge(t)[:,:2]
    nearest = cKDTree(nodes).query(pt)[1]
    seg = nodes[(nearest+1)%len(nodes)]-nodes[nearest-1]
    f = np.sum(seg*(pt-nodes[nearest]),axis=1)/np.sum(seg*seg,axis=1)
    t = t[nearest] + np.clip(f,-.25,.25)*(4*PI/len(nodes))
    tangent = unit((edge(t+1e-4)-edge(t-1e-4))[:,:2])
    normal = np.c_[tangent[:,1],-tangent[:,0]]
    stitch = edge(t)
    return stitch,normal,np.sum((pt-stitch[:,:2])*normal,axis=1)


def pad_uv(x,y):
    from muzzle import lip, HALF
    v = (y-lip(x))/(-18-54*ease(0,107,abs(x))-lip(x))
    return np.column_stack((.5+.5*x/(HALF+20*v),v))


def support(points):
    from muzzle import pads
    x, y = points[:, :2].T
    _, normal, d = closest(x, y-H)
    # Fair the old pad, rim and crown as a single thin-plate spline.
    # Constrain the outer position and slope on two parallel contours.
    t = sample_edge(92)
    S = edge(t)
    tangent = unit((edge(t+1e-4)-edge(t-1e-4))[:,:2])
    outward = np.c_[tangent[:,1],-tangent[:,0]]
    controls = [np.array([[0.,CENTRE,TIP]])]
    for r,count in [(.38,16),(.64,32),(.86,48),(1.,72)]:
        ring = edge(sample_edge(count))
        h = r*r*(.53+.47*r*r)
        controls.append(xyz(r*ring[:,0],CENTRE+r*(ring[:,1]-CENTRE),TIP+(ring[:,2]-TIP)*h))
    for extra in (0.,2.8):
        xy = S[:,:2]+(16+7*outward[:,0]**2+extra)[:,None]*outward
        q = pads(*pad_uv(*xy.T).T)
        controls.append(xyz(q[:,0],q[:,1]-H,q[:,2]))
    # Let the upper white padding follow the underside, keeping a short
    # indentation in the middle and subduing any overhang at each wing.
    roll = np.array([[0,-83.,254.6],[5,-82.35,255.25],[10,-80.45,256.65],
                     [15,-78,256.86],[20,-76,255.38],[25,-73,252.30],
                     [29,-70,248.68],[32.5,-68.3,245.5]])
    controls.extend((roll,roll[1:]*[-1,1,1]))
    xyz0 = np.concatenate(controls)
    surface = RBFInterpolator(xyz0[:,:2],xyz0[:,2],kernel="thin_plate_spline")
    radius = 16+7*normal[:,0]**2
    weight = ease(0.,3.4,radius-d)
    mask = weight>0
    points[mask,2] += (surface(points[mask,:2]-[0,H])-points[mask,2])*weight[mask]
    return np.maximum(d,0),surface


def topology_normals(p, tri):
    a,b,c = p[tri].swapaxes(0,1)
    fn = np.cross(b-a,c-a)
    sums = np.zeros_like(p)
    for ids in tri.T:
        np.add.at(sums,ids,fn)
    return unit(sums)


def panel(steps):
    from muzzle import pads
    # Keep the outer pad's existing vertex order, including the entire lip.
    base = Grid(steps,34,pads,wrap=False)
    grid = np.arange(len(base.u)).reshape(35,-1)
    retile = grid[2:32,20:-20]
    ix = retile.ravel()
    remove = np.zeros(len(base.u),dtype=bool)
    remove[retile[1:-1,1:-1].ravel()] = True
    z = base.p[ix]
    _, _, distance = closest(z[:,0], z[:,1]-H)
    keep = (~remove[ix])|(distance>5.1)
    remove[ix[keep]]=False
    remap = np.cumsum(~remove)-1
    tri = base.tri[~np.all(np.isin(base.tri,ix),axis=1)]
    assert not np.any(remove[tri])
    outer = remap[tri]
    seam = edge(sample_edge(COUNT))
    a,normal,_ = closest(seam[:,0],seam[:,1])
    bands = np.concatenate([seam[:,:2]+width*normal for width in [3.97,2.42,1.18,.50,0.]])
    sewing = pad_uv(*bands.T)
    uv = np.concatenate([np.column_stack((base.u,base.v))[~remove],sewing])
    u,v = uv.T
    p = pads(u,v)
    p[-len(bands):,:2] = bands+[0,H]
    dist,surface = support(p)
    p[-COUNT:] = seam+[0,H,0]
    dist[-COUNT:] = 0
    ids = np.r_[remap[ix[keep]], np.arange(len(p)-len(bands),len(p))]
    inside = ids[Delaunay(uv[ids]*[202,79]).simplices]
    inside = inside[~np.all(inside>=len(p)-COUNT,axis=1)]
    tri = np.r_[outer,inside]
    # The visible nose is a convex fabric cap. Its last ring shares all
    # samples with the pad. There is no sphere or hidden back wall.
    rings = [np.array([[0.,CENTRE,TIP]])]
    for r in np.r_[np.arange(1,15)/16,.926,.965,1.]:
        rim = edge(sample_edge(4*round(COUNT*r/4)))
        h = (.53+.47*r*r)*r*r
        rings.append(xyz(rim[:,0]*r,CENTRE+(rim[:,1]-CENTRE)*r,TIP+(rim[:,2]-TIP)*h))
    n = np.concatenate(rings)+[0,H,0]
    n[:,2] = surface(n[:,:2]-[0,H])
    n[-COUNT:]=p[-COUNT:]
    nt = Delaunay(n[:,:2]).simplices
    # Smooth the normal across the material split and keep that join
    # fixed to the skull. Lip and whisker deformation falls off below it.
    allp = np.r_[p,n[:-COUNT]]
    cap_ids = np.r_[np.arange(len(n)-COUNT)+len(p),np.arange(len(p)-COUNT,len(p))]
    faces = np.r_[tri, cap_ids[nt]]
    def normals(q):
        return topology_normals(np.r_[q,n[:-COUNT]],faces)
    joint = normals(p)
    assert np.array_equal(np.unique(faces),np.arange(len(allp)))
    lines = np.sort(np.vstack([faces[:,[j,(j+1)%3]] for j in range(3)]),axis=1)
    tags,counts = np.unique(lines,axis=0,return_counts=True)
    assert np.max(counts)==2 and np.count_nonzero(counts==1)==2*(steps+34)
    assert not np.any(np.isin(tags[counts==1],np.arange(len(p)-COUNT,len(p))))
    uv0 = pad_uv(n[:,0],n[:,1]-H)
    cap = SimpleNamespace(p=n,tri=nt,n=np.r_[joint[len(p):],joint[len(p)-COUNT:len(p)]],
                          u=uv0[:,0],v=uv0[:,1])
    pad = SimpleNamespace(p=p,u=u,v=v,tri=tri,n=joint[:len(p)],dist=dist,
                          normals_at=lambda q:normals(q)[:len(p)])
    assert np.isfinite(pad.p).all() and np.isfinite(cap.p).all()
    return pad,cap
