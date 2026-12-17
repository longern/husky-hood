"""MakeHuman HM08 to our VRM bind pose, in mm. Uses the CC0 joint guides."""
import io
import json
from pathlib import Path
from collections import defaultdict
from zipfile import ZipFile

import numpy as np
from scipy.interpolate import PchipInterpolator, RBFInterpolator

# Glove finger roots, tips and pad radii. Local X runs from wrist to fingers.
fingers = [(807,43,890,49,11.8),(811,19,905,20,12.1),
           (805,-5,895,-8,11.5),(795,-27,872,-35,10.5)]
thumb = [(754,1383,34),(776,1374,52),(803,1371,66),(832,1368,74)]


def mix(a,b,t):
    return a+(b-a)*t


def smooth(x,a,b):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)


def curve(t,points):
    p=np.asarray(points)
    return PchipInterpolator(p[:,0],p[:,1:])(np.clip(t,p[0,0],p[-1,0])).T


def load_human(muscle=.86, *, indices_only=False):
    groups=defaultdict(list)
    points=[]
    with ZipFile(Path(__file__).with_name('hm08.zip')) as assets:
        for line in assets.read('base.obj').decode().splitlines():
            s=line.split()
            if not s:continue
            if s[0]=='v':points.append([float(a) for a in s[1:]])
            if s[0]=='g':name=s[1]
            if s[0]=='f':groups[name].append([int(a.split('/')[0])-1 for a in s[1:]])
        v=np.asarray(points)
        for target,w in [('asian-male-young',1),('universal-male-young-maxmuscle-averageweight',muscle)]:
            d=np.loadtxt(io.BytesIO(assets.read(target+'.target')))
            v[d[:,0].astype(int)]+=w*d[:,1:]
        blends=json.loads(assets.read('default_weights.mhw'))['weights']
    v*=100
    f=np.asarray(groups['body'])
    v[:,1]-=v[f,1].min()
    guides={k[6:]:v[np.unique(q)].mean(0) for k,q in groups.items() if k.startswith('joint-')}
    def influence(prefix):
        w=np.zeros(len(v))
        for k,b in blends.items():
            if not k.startswith(prefix):continue
            a=np.asarray(b)
            w[a[:,0].astype(int)]+=a[:,1]
        return np.clip(w,0,1)
    hand=influence(('metacarpal','finger','wrist'))
    fore=hand+influence('lowerarm')
    arm=fore+influence('upperarm')
    # Discard the head, feet and all helper meshes. Keep continuous HM
    # rings at the upper neck and ankles for the latex extensions.
    f=f[(v[f,1].max(1)<1390)&(v[f,1].min(1)>105)]
    ids,remap=np.unique(f,return_inverse=True)
    if indices_only:return ids
    return v[ids],remap.reshape(-1,4),guides,np.clip(np.c_[arm,fore,hand][ids],0,1)


def axes(start,end,radial):
    direction=end-start
    direction/=np.linalg.norm(direction)
    dorsal=np.cross(radial,direction)
    dorsal/=np.linalg.norm(dorsal)
    return np.array([direction,dorsal,np.cross(direction,dorsal)])


def open_hand(p,j):
    # The MH fingers are curled in the source. Fit each knuckle with a
    # smooth warp while preserving the webs, fingertips and thumb saddle.
    r=j['l-finger-2-1']-j['l-finger-5-1']
    rot=axes(j['l-hand'],j['l-finger-3-1'],r)
    local=(p-j['l-hand'])@rot.T
    src=[[0,0,0],[0,14,0],[0,-14,0],[0,0,25],[0,0,-25]]
    dst=[[724,1389,9],[724,1406,9],[724,1370,9],[724,1389,37],[724,1389,-19]]
    for i in range(1,6):
        for k,u in enumerate((0,.44,.75,1)):
            src.append(rot@(j[f'l-finger-{i}-{k+1}']-j['l-hand']))
            if i==1:dst.append(thumb[k])
            else:
                a,b,c,d,_=fingers[i-2]
                dst.append((mix(a,c,u),1388-4*u,mix(b,d,u)))
    return RBFInterpolator(np.asarray(src),np.asarray(dst),smoothing=6)(local)


def fit(v,joints,influences):
    p=v.copy()
    x,y,z=p.T
    s=np.where(x>=0,1.,-1.)
    x[:]=abs(x)
    arm,fore,hand=influences.T
    # The sternum, hips and patella are positioned independently. Preserve
    # the cross-section variation of the human source within each segment.
    height,width,depth,offset=curve(y,[
        (105,113,1.21,1.1,-10),(180,186,1.19,1.16,-11),
        (300,318,1.16,1.18,-11),(457,499,1.09,1.12,-6),
        (570,618,1.11,1.18,-14),(676,742,1.14,1.17,-22),
        (757,835,1.08,1.14,-17),(858,940,1.05,1.13,-12),
        (953,1042,1.05,1.1,-20),(1040,1125,1.14,1.05,-17),
        (1140,1232,1.11,1.08,-12),(1206,1297,1.08,1.11,-6),
        (1286,1388,1.075,1.1,-8),(1340,1455,1.1,1.09,-19),
        (1390,1516,1.09,1,-36)])
    cx,tx=curve(y,[(105,182,149),(206,176,145),(320,164,141),(457,140,117),
                   (600,109,104),(724,95,96),(835,89,90)])
    xx=x*width+(tx-cx*width)*smooth(y,788,635)*smooth(x,0,42)
    trunk=np.c_[xx,height,z*depth+offset]
    # Pose the arms into a T. The forearm and palm require different
    # degrees of pronation. Use the MH weights around elbow and wrist.
    sh,el,h=[joints['l-'+k] for k in ('shoulder','elbow','hand')]
    upper=(p-sh)@axes(sh,el,[0,0,1]).T
    upper*=np.array([273/np.linalg.norm(el-sh),1.04,1.03])
    upper+=np.array([192,1394,-7])
    radial=joints['l-finger-2-1']-joints['l-finger-5-1']
    lower=(p-el)@axes(el,h,radial).T
    lower*=np.array([259/np.linalg.norm(h-el),1.05,1.13])
    lower+=np.array([465,1384,1])
    wrist=hand>.0001
    lower[wrist]=mix(lower[wrist],open_hand(p[wrist],joints),hand[wrist,None])
    arm_pose=mix(upper,lower,fore[:,None])
    body=mix(trunk,arm_pose,arm[:,None])
    body[:,0]*=s
    return body
