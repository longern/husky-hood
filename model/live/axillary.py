"""Quasi-static axillary compression for the relaxed and fully adducted S18 poses."""
import numpy as np
from scipy.optimize import minimize
from scipy.sparse import csr_matrix, diags
from scipy.spatial import cKDTree

from softbody import arm_pose, smooth, unit as units


def compression(down):
    """Fraction of the two contact shapes retained under pressure (elbow.js)."""
    u = np.clip((down-1.30)/.006,0,1)
    return max(0,1-10.8*u*(down-1.30-.003*u))


def flank_support(v):
    """Fade the lateral wrap below the anterior axillary fold.

    The unposed ribcage already includes the latissimus contour. Keep
    the sleeve side and the top of the fold, without filling the space
    between the lower flank and a relaxed arm.
    """
    x,y,_ = v.T
    return 1-smooth(221,192,abs(x))*smooth(1310,1230,y)


def fold_inset(v):
    """Round the upper end of the anterior fold, preserving the lower flank."""
    x,y,z = v.T
    band = smooth(146,176,abs(x))*smooth(222,197,abs(x))*smooth(-6,13,z)*smooth(64,35,z)
    return -6*np.sign(x)*band*smooth(1272,1311,y)*smooth(1335,1314,y)


def latissimus(v):
    """Sculpt the posterior axillary fold on the unposed S18, in mm."""
    x,y,z = v.T
    u,side = abs(x),np.sign(x)
    d = np.zeros_like(v)
    # Sweep the broad sheet from the ribs towards the posterior insertion.
    ridge = smooth(1100,1225,y)*smooth(1355,1302,y)
    sweep = 125+.36*(y-1180)
    back = ridge*np.exp(-((u-sweep)/41)**2-((z+57-.166*(y-1200))/34)**2)
    edge = np.exp(-((y-1270)/28)**2-((u-166)/27)**2-((z+38)/22)**2)
    d[:,0] = side*(1.3*back+.58*edge)
    d[:,2] = -4.4*back-2.3*edge

    # Flatten the lateral apex and blend into the humeral end of the fold.
    belly = np.exp(-((y-1276)/27)**2-((z-7)/31)**2)*smooth(146,171,u)*smooth(202,184,u)
    crest = np.exp(-((u-185.5)/10.5)**2-((z+2)/16)**2-((y-1286)/18)**2)
    band = np.exp(-((u-201)/22)**2-((y-1310)/30)**2-((z+26)/22)**2)
    d[:,0] += side*(1.35*band*smooth(212,193,u)-2.6*belly-1.06*crest)
    d[:,1] -= .6*band
    d[:,2] -= .9*band
    mask = smooth(78,108,u)*smooth(275,245,u)*smooth(1400,1368,y)*smooth(65,38,z)*smooth(-132,-92,z)
    return d*mask[:,None]


def fold_path(pos, skin):
    """Curve both sides of the left crease together in the lowered pose.

    Bend the common path in depth without squeezing the two walls together.
    Invert the blended bone transforms to store the result in the Axilla key.
    """
    x,y,z = pos.T
    band = smooth(1238,1306,y)*smooth(1350,1312,y)*smooth(55,18,abs(x-170))*smooth(55,30,abs(z))
    dx = -5.6*np.exp(-((z+22)/23)**2)*band
    dx += .65*np.exp(-((y-1302)/10.5)**2-((z-3)/18)**2)*smooth(35,15,abs(x-170))
    move = np.zeros_like(pos)
    move[:,0] = dx
    active = dx!=0
    move[active] = np.linalg.solve(skin[active],move[active,:,None])[:,:,0]
    return move


def axillary_contact(rig):
    weight = compression(1.303)
    s, skin = rig.pose(arm_pose(1), {'leftAxilla':weight})
    return _solve(rig,s,skin)


def axillary_press(rig):
    """Solve the second load case on the actual fitted, skinned surface.

    At first contact the broad fold and the local patch are both fully
    developed. Carry this shape into the deeper pose without releasing it.
    The unconstrained sleeve now intersects the flank. Its two tissue layers
    share a frictionless contact solve with independent deep attachments.
    """
    full = {'leftAxilla':1., 'leftArmContact':1., 'ArmContours':1.}
    onset,_ = rig.pose(arm_pose(1,1.30),full)
    loaded,skin = rig.pose(arm_pose(1,1.36),full)
    # Release the free edges of the sleeve before solving. Doing it after
    # the solve moves the triangles away from their contact constraints.
    x,y,z=onset.T
    rx=rig.rest[:,0]
    window=smooth(54,16,abs(x-170))*smooth(58,22,abs(z))*smooth(1195,1238,y)*smooth(1310,1288,y)
    window*=1-smooth(240,270,rx)*smooth(1290,1240,y)*smooth(16,42,-z)
    restored=(1-compression(1.36))*(rig.keys['leftAxilla']+rig.keys['leftArmContact'])
    load=loaded-np.einsum('ijk,ik->ij',skin,restored*(1-window[:,None]))
    return _solve(rig,onset,skin,load,restored*window[:,None])


def contact_rows(U,f,ed,ux,*,spatial=False):
    """Return barycentric separation constraints for a projected contact patch."""
    # Both sides of crease sample common yz projection on their triangles.
    # Use surface vertices + edge crossings, recalculated outside each solve.
    i,j=ed.T
    d=U[j,1:]-U[i,1:]
    def cross(a,b):return a[...,0]*b[...,1]-a[...,1]*b[...,0]
    a,b,c=U[f].transpose(1,0,2)
    N=units(np.cross(b-a,c-a))
    A=(b-a)[:,1:]
    B=(c-a)[:,1:]
    P=a[:,1:]
    dist=cross(A,B)
    if spatial:
        # Avoid quadratic arrays when fitting a complete sequence of poses.
        p,l=cKDTree(U[:,1:]).sparse_distance_matrix(cKDTree(P),23,output_type="coo_matrix").nonzero()
    else:
        p,l=np.where((abs(U[:,None,1:]-P[None,:,:])<23).all(2))
    keep=(p[:,None]!=f[l]).all(1)&(abs(dist[l])>.5)
    p,l=p[keep],l[keep]
    D=U[p,1:]-P[l]
    u=cross(D,B[l])/dist[l]
    v=cross(A[l],D)/dist[l]
    k=(u>=-1e-7)&(v>=-1e-7)&(u+v<1.0000001)&(abs(ux[p]-ux[f[l]].mean(1))>8)
    p,l,u,v=p[k],l[k],u[k],v[k]
    idx=np.column_stack([p,f[l]])
    nn=N[l]*np.sign(N[l,0,None])
    coeff=np.stack([np.ones(len(u)),u+v-1,-u,-v],1)*np.sign(N[l,0,None])
    cent=(U[i,1:]+U[j,1:])/2
    tree=cKDTree(cent)
    pairs=tree.query_pairs(20,output_type="ndarray") if spatial else np.array(list(tree.query_pairs(20)))
    p,l=pairs.T
    k=(abs(ux[ed[p]].mean(1)-ux[ed[l]].mean(1))>10)&(i[p]!=i[l])&(i[p]!=j[l])&(j[p]!=i[l])&(j[p]!=j[l])
    p,l=p[k],l[k]
    D=U[i[l],1:]-U[i[p],1:]
    det=cross(d[p],d[l])
    det[abs(det)<1.e-9]=np.nan
    u=cross(D,d[l])/det
    v=cross(D,d[p])/det
    k=(u>0)&(v>0)&(u<1)&(v<1)
    p,l,u,v=p[k],l[k],u[k],v[k]
    edges=np.column_stack([ed[p],ed[l]])
    orient=np.sign(ux[ed[p]].mean(1)-ux[ed[l]].mean(1))
    ne=units(np.cross(U[j[p]]-U[i[p]],U[j[l]]-U[i[l]]))
    ne*=np.sign(ne[:,0,None])
    weights=np.stack([1-u,u,v-1,-v],1)*orient[:,None]
    return np.vstack([idx,edges]),np.vstack([coeff,weights]),np.vstack([nn,ne])


def _solve(rig, s, skin, loaded=None, restore=None):
    x,y,z = s.T
    rx = rig.rest[:,0]
    h = rig.tri
    mask=(abs(x-174)<48)&(abs(y-1251)<78)&(abs(z)<55)
    if loaded is not None:
        mask=(abs(x-174)<55)&(abs(y-1251)<85)&(abs(z)<64)
    faces=h[mask[h].all(1)]
    ii,f=np.unique(faces,return_inverse=True)
    f=f.reshape(faces.shape)
    r=s[ii]
    n=len(ii)
    a,b,c=r[f].transpose(1,0,2)
    norm=np.cross(b-a,c-a)
    norm/=np.linalg.norm(norm,axis=1)[:,None]
    ed,cnt=np.unique(np.sort(np.vstack([f[:,(0,1)],f[:,(1,2)],f[:,(2,0)]]),axis=1),axis=0,return_counts=True)
    bounds=np.unique(ed[cnt==1])
    normal=np.zeros_like(r)
    np.add.at(normal,f.ravel(),np.repeat(norm,3,axis=0))
    normal=units(normal)

    # Extrude in a fan in the xy plane. Interpolate inward directions
    # using edge lengths as softer constraints near the axillary fold.
    i,j=np.vstack([ed,ed[:,::-1]]).T
    G=csr_matrix((1/np.linalg.norm(r[i]-r[j],axis=1),(i,j)),shape=(n,n))
    G=diags(1/G.sum(axis=1).A1)@G
    nd=normal.copy()

    for k in range(7):nd=units(.4*nd+.6*(G@nd))
    nd[:,2]*=.25
    nd=units(nd)
    e=np.vstack([r,r-5*nd,r-15*nd])
    a,b,c=np.sort(f,axis=1).T
    t=np.vstack([np.stack(p,1) for p in [(a,b,c,c+n),(a,b,b+n,c+n),(a,a+n,b+n,c+n)]])
    t=np.vstack([t,t+n])

    def mat(P):return (P[t[:,1:]]-P[t[:,0,None]]).transpose(0,2,1)
    M=mat(e)
    V=np.linalg.det(M)/6

    def cof(F):
        a,b,c=F.transpose(2,0,1)
        co=np.stack([np.cross(b,c),np.cross(c,a),np.cross(a,b)],axis=2)
        J=(co[:,:,0]*a).sum(1)
        return co,J

    def scatter(dX):
        g=np.zeros_like(e)
        for k in range(3):
            np.add.at(g,t[:,k+1],dX[:,:,k])
        np.add.at(g,t[:,0],-dX.sum(2))
        return g

    orientation=np.sign(np.linalg.det(np.eye(3)[(np.argsort(f,axis=1))]))*np.array([-1,1,-1])[None,:,None]
    orientation=np.broadcast_to(orientation,(2,3,len(f))).ravel()

    def quality(q):
        co,J=cof(mat(e+q.reshape(-1,3)))
        d=np.minimum(J*orientation-15,0)
        g=scatter(co*(d*orientation)[:,None,None])
        g[:n]=0
        return .5*(d@d+2*q@q),g.ravel()+2*q
    sol=minimize(quality,np.zeros(e.size),jac=True,method='L-BFGS-B',options={'maxiter':460})
    e=e+sol.x.reshape(-1,3)
    M=mat(e)
    V=np.linalg.det(M)*orientation/6
    if not np.isfinite(V).all() or V.min()<=0:
        raise ValueError('Invalid reference tetrahedron in armpit')
    invM=np.linalg.inv(M)

    # Stable Neo-Hookean energy per unit rest volume.

    # Surface membrane stiffness on the original triangular suit.
    free=np.ones(len(e),bool)
    free[2*n:]=False
    free[bounds]=False
    free[bounds+n]=False
    a,b=ed.T
    l0=np.linalg.norm(r[a]-r[b],axis=1)
    X,Y,Z=r.T
    ux=rx[ii]
    nu=.48
    lam=2*nu/(1-2*nu)+1
    k_suit=4.

    base=e.copy()
    # Use the skinned thoracic wall as a deep support. Its resting
    # shape is never driven towards the sleeve. Anchor it more firmly
    # across the ribs than along them to allow tangential sliding.
    sleeve=smooth(200,240,ux)
    V=V*(1+.12*sleeve[t % n].mean(1))
    ribs=(1-sleeve)*smooth(1320,1285,Y)
    if loaded is None:
        # Let the proximal inner sleeve settle medially as the arm drops.
        # Leave the distal gap open and solve any pressure at the fold.
        seat=sleeve*smooth(1218,1277,Y)*smooth(1330,1302,Y)
        seat*=smooth(54,17,abs(Z+4))*smooth(43,16,abs(X-174))
        seat[bounds]=0
        base[2*n:,0]-=(4.6+3.0*smooth(1262,1295,Y))*seat

    # Finite attachment stiffness at deep boundary. Keep outer perimeter anchored.
    # Measure strain against the seated, unpenetrated state. Apply the
    # second skeletal motion as boundary travel through all three layers.
    travel=np.zeros_like(r) if loaded is None else (loaded-s)[ii]
    goal=base[2*n:]+travel
    base[2*n:]=e[2*n:]
    base+=np.tile(travel,(3,1))
    free[2*n:]=True
    free[bounds+2*n]=False

    # The local deep normal is derived from the smoothed surface.
    # Only the normal component gets the extra support term.
    attachment=105.-65.*ribs
    support=190.*ribs

    def elastic(q):
        R=base.copy()
        R[free]+=q.reshape(-1,3)
        F=mat(R)@invM
        co,J=cof(F)
        W=.5*((F**2).sum((1,2))-3)-(J-1)+.5*lam*(J-1)**2
        extra=(J-1)-np.clip(J-1,-.1,.1)
        W+=.5*460*extra**2
        val=V@W
        grad=scatter((F+(lam*(J-1)-1+460*extra)[:,None,None]*co)@invM.transpose(0,2,1)*V[:,None,None])
        diff=R[2*n:]-goal
        force=attachment[:,None]*diff
        force+=(support*np.einsum('ij,ij->i',diff,nd))[:,None]*nd
        val+=.5*np.sum(force*diff)
        grad[2*n:]+=force
        # shell tension/compression
        d=R[a]-R[b]
        l=np.linalg.norm(d,axis=1)
        val+=.5*k_suit*((l-l0)**2).sum()
        gg=k_suit*d*((l-l0)/l)[:,None]
        np.add.at(grad,a,gg)
        np.add.at(grad,b,-gg)
        # frictionless compression only, penalize insufficient clearance
        d=R[ci]
        gap=np.einsum('ijk,ijk->i',cn,d)
        c=np.minimum(gap-margin,0)
        val+=.5*k*(c@c)
        np.add.at(grad,ci,k*c[:,None,None]*cn)
        return val,grad[free].ravel()

    U=base.copy()

    for k in [60,120,260,520,1000,1800,3400,7000,15000,32000]:
        ci,coeff,nn=contact_rows(U[:n],f,ed,ux)
        cn=coeff[:,:,None]*nn[:,None,:]
        # Determine which side belongs to the arm before overlap, even
        # when the loaded mesh has already passed through the flank.
        refgap=np.einsum('ijk,ijk->i',cn,s[ii][ci])
        if loaded is None:
            valid=(refgap>.08)&(refgap<11)
        else:
            valid=(refgap>.06)&(refgap<13)&(ux[ci].min(1)<209)&(ux[ci].max(1)>228)
        cn,ci=cn[valid],ci[valid]
        margin=0.18
        if loaded is not None:
            # Leave travel for tangential sliding at the anterior edge
            # when interpolating between the centred and rolled sleeve.
            pos=U[ci].mean(1)
            margin=.225+.08*smooth(-7.,4.,pos[:,2])*smooth(38.,16.,abs(pos[:,1]-1256))
        sol=minimize(elastic,(U-base)[free].ravel(),jac=True,method='L-BFGS-B',options={'maxiter':105,'ftol':1e-8,'maxcor':8})
        U[free]=base[free]+sol.x.reshape(-1,3)
        J=np.linalg.det(mat(U)@invM)

    if not np.isfinite(J).all() or J.min() <= 0:
        raise ValueError('Inverted tetrahedron in armpit')
    local = np.zeros_like(s)
    local[ii] = np.linalg.solve(skin[ii],(U[:n]-base[:n])[:,:,None])[:,:,0]
    name='ArmContact'
    if loaded is not None:
        # Store the residual relative to the existing two driven fields.
        name='AxillaPress'
        local+=restore
    # Mirror the solved contact, joining all UV splits in rest space.
    ids = np.flatnonzero(np.any(local,axis=1))
    distance, mirrored = cKDTree(rig.rest).query(rig.rest[ids]*[-1,1,1])
    if distance.max() > .15 or len(set(mirrored)) != len(ids):
        raise ValueError('Asymmetric sleeve, solve each side independently')
    right = np.zeros_like(local)
    right[mirrored] = local[ids]*[-1,1,1]
    return {'left'+name:local,'right'+name:right}
