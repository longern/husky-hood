"""Build the editable suit cage with Blender 4.3, from the bundled HM08 assets."""
from pathlib import Path
import sys
import bpy
from mathutils import Vector
import bmesh
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parent))
from hm_fit import load_human,fit,smooth,mix,curve
from collar import profile,section,radial

bpy.ops.wm.read_factory_settings(use_empty=True)
source,quads,guides,weights=load_human()
base=fit(source,guides,weights)
bm=bmesh.new()
verts=[bm.verts.new(row) for row in base]
for q in quads:
    bm.faces.new([verts[i] for i in q])
bm.verts.index_update()
bm.normal_update()


def boundaries():
    edges={e for e in bm.edges if e.is_boundary}
    while edges:
        first=edges.pop()
        ring=list(first.verts)
        while ring[0]!=ring[-1]:
            e=next(e for e in ring[-1].link_edges if e in edges)
            edges.remove(e)
            ring.append(e.other_vert(ring[-1]))
        yield ring[:-1]


def ring_at(loop,center):
    # Keep actual edge order, including the irregular loops at the nape.
    p=np.array([a.co for a in loop])-center
    a=np.arctan2(p[:,0],p[:,2])
    if np.median(np.diff(np.unwrap(a)))<0:
        loop=loop[::-1]
        a=a[::-1]
    first=np.argmin(abs(a))
    return loop[first:]+loop[:first]


def connect(old,points,material=0):
    row=[bm.verts.new(p) for p in points]
    assert len(old)==len(row)
    for i in range(len(old)):
        bm.faces.new([old[i-1],old[i],row[i],row[i-1]]).material_index=material
    return row


def neck(loop):
    loop=ring_at(loop,[0,0,-15])
    # Fair the angles around the cut before extruding the collar. The
    # nape has fewer edges than the throat on the native human mesh.
    a=np.unwrap([np.arctan2(v.co.x,v.co.z+15) for v in loop])
    for _ in range(6):
        r=np.r_[a[-1]-2*np.pi,a,a[0]+2*np.pi]
        a=(r[2:]+2*a+r[:-2])/4
    t=np.degrees(np.arccos(np.cos(a)))
    edge,r,_=profile(t).T
    slope=.06+.29*smooth(t,22,102)-.24*smooth(t,105,177)
    start=edge-15
    for k,h in enumerate([start,edge-8,edge-4,edge-1,edge+3,edge+9,edge+22]):
        d=np.minimum(h-edge,0)
        radius=r-1.15-slope*d+(.004+.002*smooth(t,35,80))*d*d
        radius-=11*smooth(h-edge,-1,11)
        p=np.c_[radius*np.sin(a),h,radius*np.cos(a)-15]
        if k==0:
            for vert,point in zip(loop,p):vert.co=point
        else:loop=connect(loop,p)
    bm.faces.new(loop)


def boot(loop,side):
    """Loft the native ankle over four separate toe domes into a thin sole."""
    loop=ring_at(loop,[side*149,0,-7])
    if side<0:loop=[loop[0]]+loop[:0:-1]
    assert len(loop)==20
    def coords(x,h,z):
        return np.c_[side*(149+x+.076*(z+8)),np.broadcast_to(h,x.shape),z]
    def expand(loop,points,front):
        row=[bm.verts.new(p) for p in points]
        counts=[3 if min(i,len(loop)-1-i)<front else 1 for i in range(len(loop))]
        assert sum(counts)==len(row)
        k=0
        for i,n in enumerate(counts):
            a,b=loop[i],loop[(i+1)%len(loop)]
            if n==3:
                bm.faces.new([a,row[k],row[k+1],row[k+2]])
            bm.faces.new([a,b,row[(k+n)%len(row)],row[k+n-1]])
            k+=n
        return row
    a=np.arange(20)*np.pi/10
    loop=connect(loop,coords(37*np.sin(a),114,-6+43*np.cos(a)))
    a=np.arange(60)*np.pi/30
    loop=expand(loop,coords(38*np.sin(a),103,-5+48*np.cos(a)),10)
    loop=connect(loop,coords(39*np.sin(a),95,-3+54*np.cos(a)))
    # 60 longitudinal edges span the four toe caps. The other 40
    # follow the two sides of the foot around the calcaneus.
    i=np.arange(-50,50)
    a=np.radians(np.sign(i)*(np.minimum(abs(i),30)*2+np.maximum(abs(i)-30,0)*6))
    def ring(x,y,z):return np.roll(coords(x,y,z),-50,axis=0)
    loop=expand(loop,ring(41*np.sin(a),86,1+60*np.cos(a)),10)
    width=np.array([-68,-36,0,36,68])
    digit=np.minimum(np.clip(i+30,0,60)//15,3)
    angle=((i+30).clip(0,60)/15-digit-.5)*np.pi
    # Fan the end loops around hemispherical caps. Each web fades
    # back into the vamp with a different length and depth.
    cx=(width[:-1]+width[1:])[digit]*.5
    half=np.diff(width)[digit]*.5
    xx=cx+half*(.86*np.sin(angle)+.14*angle*2/np.pi)
    cap=np.cos(angle)**.86
    seam=np.exp(-(cap/.42)**2)
    tip=np.array([175,188,187,171])[digit]
    valley=np.array([144,161,168,159,140])
    base=mix(valley[digit],valley[digit+1],.5+angle/np.pi)
    # The profiles below run from instep to ground. Toe high points
    # and the toe tips sit on different rows, rounding the front in both axes.
    lateral=abs(i)>30
    t=np.maximum(abs(i)-30,0)/20
    s=np.sign(i)
    inner=(i<0).astype(float)
    for level,front,span,relief,thickness,heel,tread in [
        (79,81,.73,.00,.73,-60,0),(72,102,.87,.00,.83,-65,0),
        (66,125,.92,.02,.91,-70,0),(62,146,.95,.18,.96,-73,0),
        (58,164,.98,.49,.99,-75,0),(50,182,1,.79,1,-77,0),
        (39,189,1,.97,1,-77,0),(25,191,1,1,1,-76,0),
        (17,190,.998,.99,.997,-75,0),(14,189,.996,.97,.989,-74,0),
        (12,188,.993,.96,.98,-73,0),(11,187,.99,.95,.978,-73,1),
        (8,187,.989,.95,.977,-73,1),(4,187,.989,.95,.976,-73,1),
        (2,185,.987,.95,.968,-71,1),(2,175,.98,.81,.935,-68,1),
        (2,155,.97,.44,.85,-58,1),(2,126,.82,.03,.71,-39,1),
        (2,104,.51,0,.46,-14,1)]:
        z=front+relief*((tip-190)+(base-tip)*(1-cap))
        x=span*mix((i/30).clip(-1,1)*68,xx,.23+.77*relief)
        ridge=smooth(level,14,46)*smooth(level,70,51)
        y=level+ridge*(7*cap-9*seam-10*(abs(x)/68)**2)
        # A continuous medial arch, a rounded heel, and a modest
        # lateral ankle boss. Follow the same rocker with the outsole.
        side_z=front+relief*(np.where(i<0,144,140)-190)
        arch=(.5+.5*inner)*np.exp(-((t-.36)/.19)**2)
        zz=side_z+(heel-side_z)*np.sin(t*np.pi/2)
        zz+=smooth(level,18,77)*21*np.sin(np.pi*t)
        side_x=curve(t,[(0,68),(.07,68.5),(.18,65),(.36,55),
                        (.55,48),(.71,42),(.83,30),(.95,10),(1,0)])[0]
        side_x-=inner*8*np.exp(-((t-.36)/.20)**2)
        side_y=level+arch*10*smooth(level,55,13)-17*ridge*np.exp(-(t/.13)**2)
        x=np.where(lateral,s*side_x*thickness,x)
        y=np.where(lateral,side_y,y)
        z=np.where(lateral,zz,z)
        # Wrap the instep continuously into the circular ankle section.
        f=smooth(level,60,87)
        # Relax the side wall without dragging the outer toe forward.
        x=mix(x,41*np.sin(a),f*.9)
        z=mix(z,1+60*np.cos(a),f*.86)
        loop=connect(loop,ring(x,y,z),tread)
    bm.faces.new(loop).material_index=1


# Smooth out anatomical creases that the suit would bridge. The original
# body and its helper geometry are never exported beneath the garment.
def relax(selection,iterations,factor):
    for _ in range(iterations):
        bmesh.ops.smooth_vert(bm,verts=selection,factor=factor,use_axis_x=True,use_axis_y=True,use_axis_z=True)

for i,vert in enumerate(verts):
    x,y,z=vert.co
    u=abs(x)
    # A little ease across deltoids and biceps; keep the elbow narrower.
    gain=smooth(u,133,234)*smooth(u,765,661)*smooth(y,1210,1320)
    gain*=.2+.13*np.exp(-((u-553)/79)**2)+.21*np.exp(-((u-320)/96)**2)+.10*np.exp(-((u-219)/58)**2)
    vert.co.y+=(y-1389)*gain
    vert.co.z+=(z-2)*gain
    # A fuller gauntlet, including the wrist and back of the palm.
    wrist=smooth(u,556,705)*smooth(u,804,726)
    vert.co.y+=(y-1389)*wrist*.29
    vert.co.z+=(z-5)*wrist*.22
    # Support the patella and medial quadriceps. Keep a small gap
    # between the inner thighs in the bind pose to allow hip rotation.
    inner=smooth(u,135,35)*smooth(y,369,627)*smooth(y,946,820)
    inset=24*smooth(y,441,698)+6*np.exp(-((y-616)/77)**2)
    vert.co.x-=np.sign(x)*inner*min(inset,u*.9)
    thigh=smooth(y,290,452)*smooth(y,849,614)
    vert.co.x+=np.sign(x)*max(0,u-110)*.14*thigh
    vert.co.z+=z*.071*thigh
    ankle=smooth(y,420,156)
    vert.co.x+=np.sign(x)*ankle*(u-149)*.21
    vert.co.z+=ankle*(z+8)*.12
relax([p for p in verts if abs(p.co.x)>737],4,.41)
relax([p for p in verts if 747<p.co.y<975 and abs(p.co.x)<125],6,.39)
relax([p for p in verts if 1170<p.co.y<1425 and abs(p.co.x)<177 and p.co.z>44],6,.33)
relax([p for p in verts if 145<abs(p.co.x)<291 and p.co.y>1230],3,.35)
bm.normal_update()
for p in verts:
    x,y,z=p.co
    # Offset a single smooth outer garment from the fitted human.
    pad=2.75+1.15*smooth(abs(x),690,804)
    pad*=smooth(y,1508,1450)*smooth(y,112,140)
    pad+=2.9*smooth(abs(x),727,786)
    # Keep the padding on the palms while easing the webs. The inner
    # thighs have no room for a literal 3 mm offset in the rest pose.
    delta=np.array(p.normal)*pad
    digit=smooth(abs(x),736,791)
    delta[2]*=1-.89*digit+.38*smooth(abs(x),829,855)+.25*digit*smooth(z,49,64)
    # Leave almost no daylight through the upper part of the stance
    # while retaining distinct inner surfaces for the left and right leg.
    p.co.x*=1-.89*smooth(y,607,697)*smooth(y,891,838)*smooth(abs(x),29,6)
    delta[0]*=1-.41*digit
    delta[0]*=1-smooth(abs(x),22,3)*smooth(y,514,649)*smooth(y,956,900)
    p.co+=Vector(delta)

# Redistribute the native chest and neck loops. This prevents the
# second ring at the nape from folding back into the first one.
v=np.array([p.co for p in verts])
x,y,z=v.T
u=abs(x)
t,d,r,rad,_=section(v)
slope=.06+.29*smooth(t,22,102)-.24*smooth(t,105,177)
y-=smooth(y,1418,1515)*(36-27*smooth(t,30,129))
t,d,r,rad,_=section(v)
q=np.minimum(d,0)
target=rad-1.15-slope*q+(.004+.002*smooth(t,35,80))*q*q
target=np.minimum(target,rad+66)
ease=smooth(d,-118,-27)*smooth(r,186,95)
v=radial(v,r,(target-r)*ease)
x,y,z=v.T
u=abs(x)
# Raised clavicle, pectoral arc and the two ridges of the abdomen.
front=smooth(z,48,94)
def brush(mid_x,mid_y,rx,ry):
    return np.exp(-((u-mid_x)/rx)**2-((y-mid_y)/ry)**2)
pec=brush(76,1318,99,122)
# Spread the projection over the whole ribcage. Leave a shallow
# channel at the sternum and soften the transition into the armpit.
z+=front*(13*brush(81,1334,84,91)-4*brush(70,1271,89,43)
          -5*brush(0,1336,21,68)+6*brush(50,1104,46,143)
          +3.2*brush(47,1196,44,31)+2.6*brush(47,1128,46,28)
          +11*brush(141,1379,69,68))
z+=front*(2.6*brush(0,1240,147,49)+4.4*brush(47,1203,41,31)
          +4.6*brush(46,1129,44,28)+3.1*brush(45,1060,42,39)
          -2.2*brush(2,1155,14,117))
y+=front*pec*25*smooth(y,1475,1380)
y+=24*brush(141,1446,73,90)*smooth(y,1514,1452)*smooth(y,1350,1422)
z+=5*brush(0,1467,62,58)*smooth(z,-28,-76)
# Patella, taper of the shins and lateral flare of the two calves.
knee=brush(116,490,55,54)
z+=smooth(z,10,60)*(16*knee+4.8*brush(140,344,31,100))
x+=np.sign(x)*((u-117)*knee*.24+4.5*brush(119,501,99,71))
x+=np.sign(x)*(u-134)*.08*brush(153,370,87,87)
# Bring the elbows in slightly under the deltoid.
z+=10*brush(262,1382,103,147)
z+=4*brush(542,1380,87,93)
# Fair the olecranon into the two sides of the forearm.
y-=smooth(y,1390,1325)*(3*brush(463,1335,47,84)-3*brush(524,1330,43,73))
y+=3*brush(545,1425,70,54)
# Compensate for the loss of volume at the rotated shoulder cap.
y+=smooth(y,1360,1444)*(16*brush(218,1430,64,105)+6*brush(340,1430,81,98))
z+=smooth(y,1100,1300)*z*.046*brush(289,1390,100,125)
# Bridge the residual anatomical dimples with a local quadratic patch.
# The fabric maintains the larger pec arc without tracing skin details.
near=(1160<y)&(y<1430)&(u<180)&(z>72)
delta=np.zeros(len(z))
for i in np.flatnonzero(near & (brush(92,1274,46,37)>.02)):
    a,b=(u[near]-u[i])/41,(y[near]-y[i])/36
    w=np.exp(-.5*(a*a+b*b))/(1+4*np.exp(-2.3*(a*a+b*b)))
    basis=np.c_[np.ones_like(a),a,b,a*a,a*b,b*b]
    f=np.linalg.lstsq(w[:,None]*basis,w*z[near],rcond=None)[0][0]
    delta[i]=(f-z[i])*smooth(abs(u[i]-92),78,19)*smooth(abs(y[i]-1274),63,24)
z+=delta
for vert,point in zip(verts,v):vert.co=point
for ring in list(boundaries()):
    center=np.mean([v.co for v in ring],axis=0)
    if center[1]>1400:neck(ring)
    else:boot(ring,np.sign(center[0]))
relax([p for p in bm.verts if 1428<p.co.y<1496 and abs(p.co.x)<150],5,.43)
relax([p for p in bm.verts if 1340<p.co.y<1480 and 83<abs(p.co.x)<228],6,.37)
relax([p for p in bm.verts if 1200<p.co.y<1450 and 0<p.co.z and abs(p.co.x)<226],4,.34)
relax([p for p in bm.verts if 70<p.co.y<136],6,.42)
relax([p for p in bm.verts if 28<p.co.y<93 and p.co.z<149],6,.51)
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
assert all(e.is_manifold for e in bm.edges)
bm.verts.index_update()
bm.normal_update()
me=bpy.data.meshes.new('HM08 • suit control surface')
bm.to_mesh(me)
bm.free()
obj=bpy.data.objects.new('Suit',me)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
for name in ('Bicolor','Ink'):
    me.materials.append(bpy.data.materials.new(name))
for face in me.polygons:face.use_smooth=True
for name,mask in [('01 • neck',lambda x,y:y>1440),('02 • shoulder',lambda x,y:1280<y<1455 and 100<x<300),
                  ('03 • gloves',lambda x,y:x>692),('04 • boots',lambda x,y:y<125),
                  ('05 • chest',lambda x,y:1190<y<1440 and x<165),('06 • legs',lambda x,y:125<y<925)]:
    group=obj.vertex_groups.new(name='FIT '+name)
    group.add([p.index for p in me.vertices if mask(abs(p.co.x),p.co.y)],1.,'REPLACE')
me.uv_layers.new(name='Paint')
me.uv_layers.new(name='Grain')
me.uv_layers.active_index=1
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=np.radians(61),island_margin=.002,scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')
sub=obj.modifiers.new('Surface • Catmull-Clark','SUBSURF')
sub.levels=1
sub.render_levels=2
sub.uv_smooth='PRESERVE_BOUNDARIES'
obj['source']='MakeHuman HM08, CC0 • male build • custom glove and boot topology'
def positions(mesh):
    coords=np.empty(3*len(mesh.vertices),np.float32)
    mesh.vertices.foreach_get('co',coords)
    return coords.reshape(-1,3)
print('Control mesh',len(me.vertices),len(me.polygons),'quads',sum(len(p.vertices)==4 for p in me.polygons))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(Path.cwd()/'pattern.blend'),compress=False)
deps=bpy.context.evaluated_depsgraph_get()
ev=obj.evaluated_get(deps)
surface=ev.to_mesh()
surface.calc_loop_triangles()
v=positions(surface)
tri=np.array([list(t.vertices) for t in surface.loop_triangles])
loops=np.array([list(t.loops) for t in surface.loop_triangles])
soles=np.array([t.material_index==1 for t in surface.loop_triangles])
uv=np.array([list(t.uv) for t in surface.uv_layers['Grain'].data])
print('Evaluated suit',v.shape,tri.shape,uv.min(0),uv.max(0))
np.savez_compressed('body.npz',v=v,f=tri,uv=uv[loops],sole=soles,cage=positions(me))
ev.to_mesh_clear()
