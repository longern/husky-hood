"""Swept layers of the side coat. Contours are specified at the muzzle,
the lateral crest and the back of the head. Drawing y, mm in x / z."""
from copy import copy

import numpy as np
from scipy.ndimage import gaussian_filter, grey_dilation, map_coordinates
from scipy.spatial import cKDTree

from geometry import PI, TAU, Patch, profile, smooth, mix, norm, v3
from avatar import COAT, LIGHT, BLUE, GOLD
from sculpt import EYE, UNIT


# Each station describes the face, side and trailing edge, in comb order.
# h at root, h and x at crest, z of crest, h and depth at nape, forward reach.
canopy=profile([
 [360,360,0,-28,360,28,-28],[415,416,102,-29,415,89,8],
 [482,494,141,-26,497,108,41],[511,537,156,-18,509,119,62],
 [538,568,180,-24,528,125,65],[555,559,203,-21,537,142,64],
 [570,549,216,-22,553,152,63],[587,589,208,-26,623,146,68],
 [605,615,196,-21,650,127,62],[622,620,224,-19,665,161,66],
 [651,660,214,-21,734,145,56],[693,698,182,-23,756,120,44],
 [710,722,207,-22,779,158,38],[745,749,176,-22,851,136,37],
 [793,791,162,-25,892,122,44],[851,837,151,-24,904,108,50],
 [888,862,132,-22,914,90,50],[922,907,104,-19,926,81,50],
 [976,963,70,-16,974,60,40],[1011,1011,0,-7,1011,7,-7]])

# Vertical progression at the roots stays smooth when tips turn upward.
breeze=profile([
 [730,730,0,0,730,0,0],[746,772,129,12,757,40,62],
 [759,788,161,-13,777,53,64],[773,777,195,-25,776,62,68],
 [788,765,228,-38,772,86,74],[811,813,222,-26,831,76,89],
 [825,837,211,-28,849,65,95],[842,858,199,-26,864,58,99],[855,865,213,-25,878,83,100],
 [869,876,229,-31,933,120,103],[887,909,218,-23,957,100,106],[902,934,206,-22,965,93,107],
 [919,954,190,-22,976,88,108], [940,982,204,-27,1008,115,108],[961,986,182,-28,1023,88,106],
 [975,1004,184,-25,1031,72,105],[992,1030,187,-22,1059,82,104],
 [1004,1030,176,-16,1073,61,102],[1018,1020,154,-10,1071,49,101],
 [1031,1057,164,-5,1078,37,98],[1042,1031,129,0,1087,36,92],
 [1059,1094,156,5,1103,46,91],[1077,1065,108,10,1105,18,84],
 [1091,1060,93,16,1082,3,75],[1102,1063,54,30,1066,-7,69],
 [1116,1060,0,36,1060,-36,36]])


def lift(x,y,white=True):
    """Sweep the lateral locks forward, keeping their buried roots and
    the nape in place. Use the same displacement for the painted bands.
    """
    a=abs(x)
    if not white:return 14*smooth(71,167,a)*smooth(1813,1712,y)
    return (30*smooth(86,187,a)+30*smooth(155,209,a))*smooth(1468,1541,y)


def sections(u,v,white):
    form=breeze if white else canopy
    t=form.x[0]*v+form.x[-1]*(1-v)
    hc,r,s,hb,b,f=form(t).T
    # Form one side of the coat. Roll around a buried root at the cheekbone.
    a=TAU*(u-.25)
    c=np.cos(a)
    q=np.sin(a)
    d=np.degrees(a)
    center=93.-15*smooth(1041,1116,t) if white else 68.
    radius=np.maximum(r-center,.19*r)
    outer=smooth(0,136,r)
    pivot=s*outer+(23 if white else -20)*(1-outer)
    # Visible volume from the outward crest around the nape.
    bend=3.2*np.sin((t-722)*.022)
    t0=(.99-np.cos((d-bend)*PI/22.5))*.5
    groove=smooth(68,109,d)*smooth(195,150,d)*t0
    slope=1-.145*groove
    x=center+q*(radius*np.where(q>0,slope,.62 if white else .39))
    z=pivot+c*np.where(c>0,np.maximum(20,f-pivot)*slope,np.maximum(22,pivot+b)*slope)*np.minimum(r/110,1)
    # Deflect the inner part of the nape to a smooth buried return.
    z+=smooth(184,226,d)*smooth(267,228,d)*10*smooth(0,160,r)
    shoulder=smooth(18,89,d)*(1-smooth(93,172,d))
    nape=smooth(93,172,d)*smooth(240,191,d)
    root=t-56*smooth(971,1116,t) if white else t
    y=root+(hc-root)*shoulder+(hb-root)*nape
    if white:
        shelf=profile([[80,95],[99,94],[115,88],[135,71],[163,43],[188,13],[206,-6],[224,-18],[241,-26]])
        plane=shelf(x)[:,0]-14*smooth(1024,1100,y)-21*smooth(828,761,y)
        cap=pivot+23*c
        plane=(plane+cap+np.hypot(plane-cap,6))*.5
        edge=plane+(pivot-plane)*smooth(49,96,d)
        z+=(edge-z)*smooth(-15,15,d)*smooth(99,88,d)*smooth(741,787,t)*smooth(1094,1013,t)
        y+=22*smooth(863,776,t)*smooth(81,42,abs(d))
        y+=28*np.exp(-((x-174)/26)**2)*smooth(851,770,t)*smooth(89,58,d)*outer

    z+=(.77*np.maximum(0,-q)**1.6)*(pivot-z)

    # Fit the outer silhouette independently of the orbital and jaw widths.
    x-=4.6*smooth(135,222,x)
    if white:
        y-=(13+23*smooth(166,88,x))*smooth(999,1097,y)
        y+=9*smooth(192,117,x)*smooth(853,759,y)
    h=EYE+(780-y)*UNIT
    z+=lift(x,h,white)*smooth(-158,-24,z)
    return v3(x,h,z)


# Two tapered brush strokes in a tangent plane through the front cheek.
# Their ends are part of the drawing, so the fold never clips a stripe.
azure=profile([[138,832,832],[146,833,852],[155,838,886],[165,851,916],
               [176,877,939],[187,916,953],[195,940,958],[201,960,960]])
citrine=profile([[115,869,869],[125,870,894],[135,877,929],[146,891,971],
                 [157,919,996],[168,961,1005],[177,989,1007],[184,1008,1008]])

def marking(x,y,z):
    h=780+(EYE-y)/UNIT
    reach=.45*abs(x)+.55*(205-z+lift(x,y))
    def fill(band):
        top,low=band(np.clip(reach,band.x[0],band.x[-1])).T
        return smooth(-1.1,1.1,np.minimum(h-top,low-h))*((reach>band.x[0])&(reach<band.x[-1]))
    return mix(mix(LIGHT,BLUE,fill(azure)),GOLD,fill(citrine))


def envelope(data,w):
    """The intended outer surface of the reverse faces rendered by MToon.

    Convex cross-sections leave the outline behind each lock when it
    turns into the silhouette, without drawing over the cheek artwork.
    """
    rows,cols,_=data.shape
    v=np.linspace(0.,1.,rows)
    a=TAU*(np.linspace(0.,1.,cols)-.25)
    rays=np.stack([np.sin(a),np.cos(a)],axis=1)
    angles=np.linspace(0,TAU,108,endpoint=False)
    axes=np.stack([np.sin(angles),np.cos(angles)],axis=1)
    p=data[:,:-1].reshape(-1,3)
    low=p[:,1].min()-w
    high=p[:,1].max()+w
    # Build the support function of one section of the Minkowski sum
    # of the skin and a sphere with radius equal to the design stroke.
    inc=.44
    bins=int(np.ceil((high-low)/inc))+1
    step=(high-low)/(bins-1)
    indices=np.rint((p[:,1]-low)/step).astype(int)
    reach=np.full((len(angles),bins),-1000.)
    for row,axis in zip(reach,axes):
        np.maximum.at(row,indices,p[:,0]*axis[0]+p[:,2]*axis[1])
    dist=np.arange(-round(w/step),round(w/step)+1)*step
    structure=np.sqrt(np.maximum(w*w-dist*dist,0))[None,:]
    field=grey_dilation(reach,structure=structure)
    field=gaussian_filter(field,(.62,1.23),mode=('wrap','nearest'))
    # Near the converging ends, insert extra rings to hold the return.
    u=v-.082*np.sin(TAU*v)
    y=low+(high-low)*u
    support=np.stack([np.interp(u*(bins-1),np.arange(bins),row) for row in field],axis=1)
    # The Steiner point of a convex slice lies in it even when asymmetric.
    ctr=2*support@axes/len(angles)
    radial=support-ctr@axes.T
    distance=np.min(radial[:,None,:]/np.maximum(.001,rays@axes.T)[None,:,:],axis=2)
    distance[[0,-1]]=0
    xz=ctr[:,None,:]+rays[None,:,:]*distance[:,:,None]
    q=v3(xz[:,:,0],y[:,None],xz[:,:,1])
    return q


def guide(p,data):
    """Encode the direction and distance to the envelope as vertex
    normals and MToon width. Keep the underlying volume close to the
    original surface while redistributing the rows around the peaks.
    """
    q=envelope(data,7.9)
    rows=len(data)
    # Project the contour back onto the actual coat.
    seed=data[:,:-1].reshape(-1,3)
    dist,index=cKDTree(seed).query(q[:,:-1],k=24)
    kernel=np.exp((dist[:,:,[0]]-dist)/1.47)
    close=np.einsum('ijk,ijkd->ijd',kernel,seed[index])/kernel.sum(2)[...,None]
    close=gaussian_filter(close,(.83,.71,0),mode=('nearest','wrap','nearest'))
    close=mix(close,q[:,:-1],.19+.16*smooth(.883,.96,np.linspace(0,1,rows))[:,None])
    for i in [0,-1]:close[i]=close[i].mean(0)
    data[:,:-1]=close
    data[:,-1]=data[:,0]
    delta=q-data
    shift=np.linalg.norm(delta,axis=2)
    length=shift.max()*1.0001
    p.n=norm(delta).reshape(-1,3)
    return shift/length,length


def layer(m,white):
    p=Patch(88,106,lambda u,v:sections(u,v,white))
    data=p.p.reshape(p.rows+1,p.cols+1,3)
    data[1:-1,:-1]=gaussian_filter(data[1:-1,:-1],(1.01,.72,0),mode=('nearest','wrap','nearest'))
    data[:,-1]=data[:,0]
    weight,length=guide(p,data)
    p.poles()
    p.uv=(p.uv*[p.cols,p.rows]+.5)/[p.cols+1,p.rows+1]
    def lookup(u,v):
        row=(p.rows+1)*v-.5
        col=(p.cols+1)*u-.5
        return np.stack([map_coordinates(data[:,:,i],[row,col],order=1,mode='nearest') for i in range(3)],axis=-1)
    def paint(u,v):
        if not white:return np.broadcast_to(COAT,(len(v),3))
        x,y,z=lookup(u,v).T
        # The white blaze ends on the leading row of locks. The
        # back half is part of the charcoal nape, including the tips.
        h=780+(EYE-y)/UNIT
        seam=profile([[730,34],[752,-4],[770,-33],[817,-24],[843,-9],
                      [876,-37],[917,-23],[940,-12],[956,-16],[979,-29],
                      [994,-20],[1016,-7],[1036,-22],[1058,-15],[1090,-13],[1119,21]])
        cut=seam(h)[:,0]
        cut+=lift(x,y)*smooth(-158,-24,cut)
        # Terminate the blaze at the return to the nape. Use one
        # continuous edge even where the lower locks curve inward.
        cut+=smooth(138,80,abs(x))*smooth(59,13,z)*54*smooth(1084,1017,h)
        ivory=smooth(cut-.74,cut+.74,z)
        return mix(COAT,marking(x,y,z),ivory)

    tag="Ruff" if white else "Temple fur"
    m.panel(p,paint,(1024,864) if white else (2,2),"head",tag,pressure=weight,width=length)
    # Both sides use the same guide and the same two textures.
    other=copy(p)
    other.p=p.p*[-1,1,1]
    other.n=p.n*[-1,1,1]
    other.tris=p.tris[:,::-1]
    m.add(tag,tag,other)


def cheeks(m):
    layer(m,False)
    layer(m,True)
