"""Local quasi-static soft tissue and sliding surface contact inside the elbow.

Coordinates in mm. X runs from biceps to forearm across the fold, Y runs
along the hinge, Z points out from the crease. The projected surfaces are
piecewise linear, so the gap extrema occur at a vertex or an edge crossing.
"""
import numpy as np
from scipy.optimize import minimize
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

from elbow_psd import OFFSET, ramp, weights


def cross(u,v):
    return u[:,0]*v[:,1]-u[:,1]*v[:,0]


def contacts(p, faces, t):
    """Linear gap rows on the current contact plane, positive towards forearm."""
    edges = []
    rows, coeff = [], []
    for sign in [1,-1]:
        f = faces[(sign*t[faces]<0).all(1)]
        edges.append(np.unique(np.sort(f[:,[[0,1],[1,2],[2,0]]].reshape(-1,2)),axis=0))
        a,b,c = p[f,1:].transpose(1,0,2)
        u,v = b-a,c-a
        div = cross(u,v)
        # Point versus opposing triangle, including the projected boundary.
        ids = np.flatnonzero(sign*t>0)
        i,j = np.where((abs(p[ids,None,1:]-a)<28).all(2)&(abs(div)>1e-7))
        i = ids[i]
        r = p[i,1:]-a[j]
        s,h = cross(r,v[j])/div[j],cross(u[j],r)/div[j]
        keep = (s>=0)&(h>=0)&(s+h<=1)
        rows.append(np.column_stack([i,f[j]])[keep])
        coeff.append(sign*np.column_stack([np.ones(len(i)),s+h-1,-s,-h])[keep])
    # Edge versus edge. First group is the upper arm, second the forearm.
    e,l = edges
    a,b = p[e,1:].transpose(1,0,2)
    c,d = p[l,1:].transpose(1,0,2)
    pairs = cKDTree((a+b)/2).sparse_distance_matrix(cKDTree((c+d)/2),26,output_type='coo_matrix')
    i,j = pairs.row,pairs.col
    r,m,n = c[j]-a[i],b[i]-a[i],d[j]-c[j]
    den = cross(m,n)
    den[abs(den)<1e-8] = np.nan
    s,h = cross(r,n)/den,cross(r,m)/den
    hit = (s>0)&(s<1)&(h>0)&(h<1)
    rows.append(np.column_stack([e[i],l[j]])[hit])
    coeff.append(np.column_stack([s-1,-s,1-h,h])[hit])
    ids,k = np.vstack(rows),np.vstack(coeff)
    # The rings that actually join the lips are one continuous piece.
    valid = np.ptp(t[ids],axis=1)>24
    return ids[valid],k[valid]


def layer(rig,side,sign,angle,point):
    pivot = -rig.ib[rig.names.index(side+'LowerArm'),:3,3]
    t,h,f = ((rig.rest-pivot)*[sign,1,1]).T
    mask = (abs(t)<156)&(abs(h)<58)&(f>-7)
    faces = rig.tri[mask[rig.tri].all(1)]
    idx,tri = np.unique(faces,return_inverse=True)
    tri = tri.reshape(-1,3)
    pose = {side+'LowerArm':[0,-sign*angle,0]}
    mat = rig.skin(pose)[idx]
    rot = Rotation.from_rotvec([0,angle/2,0]).as_matrix()@np.diag([sign,1,1])
    skin = rot@mat[:,:,:3]
    p = np.einsum('ijk,ik->ij',skin,point[idx])+(mat[:,:,3]-pivot)@rot.T
    return idx,tri,p,skin,t[idx]+4


def solve(rig,side,sign,degrees,fields):
    a = OFFSET+np.radians(degrees)
    point = rig.rest+fields['ArmContours']
    for k,w in weights(side,a).items():
        point += w*fields[k]
    idx,f,p,skin,t = layer(rig,side,sign,a,point)
    # A reduced tetrahedral layer is attached beneath the garment. The deep
    # surface advances on flexion while the two skins can slide in Y and Z.
    tri = p[f]
    ab,ac = tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]
    normal = np.cross(ab,ac)
    area = np.linalg.norm(normal,axis=1)
    normal *= sign/area[:,None]
    anchor = tri.mean(1)-normal*22.
    inv = np.linalg.inv(tri-anchor[:,None,:])
    volume = area*22/6
    u,v,w = (rig.rest[idx]-np.array([428*sign,1419,24])).T
    gate = ramp(14,30,w)*ramp(49,19,abs(v))*ramp(146,96,abs(t))*ramp(3,22,abs(t))
    edges,counts = np.unique(np.sort(f[:,[[0,1],[1,2],[2,0]]].reshape(-1,2)),axis=0,return_counts=True)
    free = gate>.003
    free[edges[counts==1].ravel()] = False
    drive = np.zeros_like(p)
    drive[:,0] = -np.sign(t)*gate*(8.1*ramp(91,118,degrees)+1.3*ramp(110,125,degrees))
    deep = anchor+drive[f].mean(1)
    i,j = edges.T
    support = (1.+12*(1.-gate)**2)[:,None]

    # Leave slightly more room on first contact for inter-sample skin shear.
    clearance = .49-.10*ramp(110,124,degrees)
    def energy(x):
        disp = np.zeros_like(p)
        disp[free] = x.reshape(-1,3)
        current = p+disp
        # Stable Neo-Hookean elastic energy and light surface tension.
        F = inv@(current[f]-deep[:,None,:])
        a,b,c = F.transpose(1,0,2)
        cof = np.stack([np.cross(b,c),np.cross(c,a),np.cross(a,b)],axis=1)
        J = np.sum(a*cof[:,0],axis=1)
        strain = J-1
        val = volume@(.5*((F*F).sum((1,2))-3)-strain+5*strain**2)
        G = F+(10*strain-1)[:,None,None]*cof
        force = (inv.transpose(0,2,1)@G)*volume[:,None,None]
        grad = np.zeros_like(p)
        np.add.at(grad,f.ravel(),force.reshape(-1,3))
        diff = disp-drive
        edge = disp[i]-disp[j]
        val += .5*np.sum(support*diff**2)+.5*np.sum(edge**2)
        grad += support*diff
        np.add.at(grad,i,edge)
        np.add.at(grad,j,-edge)
        gap = np.sum(current[ids,0]*coeff,axis=1)
        compression = np.minimum(0.,gap-clearance)
        val += .5*stiff*(compression@compression)
        np.add.at(grad[:,0],ids.ravel(),(stiff*coeff*compression[:,None]).ravel())
        return val,grad[free].ravel()

    disp = np.zeros_like(p)
    for stiff in [15,90,460,1700]:
        ids,coeff = contacts(p+disp,f,t)
        sol = minimize(energy,disp[free].ravel(),jac=True,method='L-BFGS-B',
                       options=dict(maxiter=85,maxcor=10,ftol=2e-9))
        disp[free] = sol.x.reshape(-1,3)
    J = np.linalg.det(inv@((p+disp)[f]-deep[:,None,:]))
    if J.min()<=0 or not np.isfinite(sol.fun):
        raise ValueError(f'Invalid {side} elbow tissue at {degrees} degrees')
    result = np.zeros_like(rig.rest)
    result[idx] = np.linalg.solve(skin,disp[:,:,None])[:,:,0]
    return result
