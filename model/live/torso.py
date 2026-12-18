"""Fit the continuous HM08 garment after binding. Coordinates in model mm."""
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

from fit_layer import patch, vectors
from hm_fit import curve, smooth
from rig_fit import suit_indices

# Move both shoulder pivots, their helpers, and the entire distal chain together.
# The relative forearm, elbow support, glove and finger offsets stay identical.
INSET = 24.
DROP = 6.
RAISE = 18.


def arm_offset(x):
    return np.column_stack((-INSET*np.sign(x), -DROP*np.ones_like(x), np.zeros_like(x)))


def edit_regions(suit):
    """Derive selection from the bound HM08 groups, independent of arm pose."""
    groups = {g.name: g.index for g in suit.vertex_groups}

    def member(ids):
        return np.array([any(g.group in ids and g.weight > 0 for g in vert.groups)
                         for vert in suit.data.vertices])
    lower = member({groups['FIT 04 • boots'], groups['FIT 06 • legs']})
    arms = member({i for n,i in groups.items() if n.startswith(('left','right'))
                   and any(k in n for k in ('Arm','Shoulder','Hand','Thumb','Index','Middle','Ring','Little'))})
    trunk = member({groups[n] for n in ('hips','spine','chest','upperChest')})
    body = (arms | trunk) & ~lower
    sleeve = arms & ~lower
    if not sleeve.any() or not lower.any() or np.any(arms & lower):
        raise ValueError('Unexpected HM08 arm/leg assignments')
    for label, mask in [('07 • torso and arms',body), ('08 • sleeves',sleeve)]:
        group = suit.vertex_groups.new(name='FIT '+label)
        group.add(np.flatnonzero(mask).tolist(), 1., 'REPLACE')
    return body, sleeve


def fair_axilla(suit, coords, delta, mask):
    # Average along actual garment edges, keeping the opposite wall
    # of the armpit out of the neighbourhood as the arm comes down.
    x, y, z = coords.T
    weight = mask*smooth(abs(abs(x)-218),108,37)*smooth(abs(y-1300),88,26)
    return fair_surface(suit, coords, delta, .45*weight, 6)


def fair_surface(suit, coords, delta, weight, iterations):
    edges = np.empty((len(suit.data.edges),2),'i')
    suit.data.edges.foreach_get('vertices', edges.ravel())
    i, j = edges.T
    a, b = np.r_[i,j], np.r_[j,i]
    valence = np.bincount(a, minlength=len(coords)).clip(1)
    out = coords+delta
    for _ in range(iterations):
        avg = np.column_stack([np.bincount(a, field[b], minlength=len(coords))/valence
                               for field in out.T])
        out += weight[:,None]*(avg-out)
    return out-coords


def shape(v, regions):
    x, y, z = v.T
    u = abs(x)
    def mound(cx, cy, rx, ry):
        return np.exp(-((u-cx)/rx)**2 - ((y-cy)/ry)**2)

    # Keep the neckline fitted. Transition from the lateral ribs into the
    # sleeve in the rest pose, before the shoulder support bends it down.
    influence = smooth(u, 56, 230)*smooth(y, 1110, 1350)
    d = arm_offset(x)*influence[:,None]
    cap = smooth(y, 1360, 1500)*smooth(u, 62, 195)*smooth(u, 435, 262)
    d[:,1] -= 30*cap
    body, arms = regions
    sleeve = arms*smooth(u,170,274)*smooth(u,459,343)*smooth(y,1100,1280)
    d[:,2] -= .17*sleeve*(z+1)
    d[:,1] -= .109*sleeve*(y-1417)
    d[:,1] -= 10*mound(227,1310,88,82)*smooth(u,98,182)
    flank = smooth(u, 56, 140)*smooth(u, 226, 160)
    d[:,0] += np.sign(x)*flank*(14*mound(164,1209,108,63)-12*mound(181,1265,43,27)+5*mound(156,981,102,84))
    d[:,1] += 9*mound(326,1347,63,43)*smooth(z,15,-39)
    d[:,2] += 11*mound(307,1350,84,76)*smooth(z,46,-39)
    # Leave room for the inside of the upper arm when the elbow rolls in.
    clearance = mound(308,1368,57,54)*smooth(z,0,-48)
    d[:,1] += 6*clearance
    d[:,2] += 5*clearance
    d[:,0] += np.sign(x)*mound(199,1300,48,48)*6
    # Blend the front of the sleeve into a soft fold alongside the pec.
    d[:,1] -= 12*mound(238,1332,65,60)*smooth(z,-20,40)
    d[:,0] += np.sign(x)*3.8*mound(210,1290,37,43)*smooth(z,-45,0)
    # Fair the inner arm in the hanging pose. The clavicle and its
    # support rotate these two flanks by different amounts.
    pit = mound(227,1314,42,42)*smooth(z,-71,19)*smooth(z,100,45)
    d[:,0] += np.sign(x)*14*pit
    d[:,1] += 12.2*pit
    d[:,0] += np.sign(x)*3.6*mound(216,1294,28,31)*np.exp(-(z/41)**2)
    d[:,1] -= 8.5*mound(307,1342,57,45)*np.exp(-(z/35)**4)*arms
    # The deltoid runs into a fuller upper arm, tapering towards the elbow.
    d[:,1] += arms*(5.8*mound(299,1484,52,47) + 5*mound(358,1461,60,55)
                     + 13*mound(468,1452,70,67)*smooth(y,1370,1455))
    d[:,2] += arms*((11*mound(353,1418,73,66) + 6*mound(254,1448,64,69)
                     - 4*mound(297,1414,39,53))*smooth(z,15,52))
    # Blend the lower pectoral fold up toward the anterior axillary fold.
    front = smooth(z, 15, 82)*smooth(u, 209, 138)*smooth(y, 925, 1000)*smooth(y, 1485, 1415)
    fold = 1276 + .0062*(u-72)**2
    chest = (10.6*mound(71,1329,76,55) - 12*mound(0,1335,18,76)
             - 8.4*mound(72,fold,80,18) - 7.5*mound(146,1363,25,61))
    # The linea alba and transverse insertions flatten towards the flanks.
    midline = .8*np.sin((y-1085)/57)
    belly = -4.2*np.exp(-((x-midline)/12)**2-((y-1194)/115)**2)
    # Subtle off-axis insertions: the middle pair is widest, the lower
    # pair runs farther down towards the navel, with a softer margin.
    for cy, width, radius, power, slope in [(1227,39,30,8.4,.14),
                                           (1153,42,30,9.2,-.08),
                                           (1087,37,35,6.4,-.12)]:
        arc = slope*(u-35) + .0018*(u-41)**2 + 2.5*np.sin(x/52)
        belly += power*mound(width,cy+arc,39,radius)
        belly -= .45*power*mound(44,cy-34+arc,42,16)
    border = 77+.067*(y-1132)
    belly += 4.5*mound(border+21,1157,27,100) - 6*mound(border,1159,13,110)
    belly -= 1.8*mound(0,1066,11,13)
    d[:,2] += front*(chest+belly)
    d *= (body*smooth(y,925,990)*smooth(y,1540,1480))[:,None]
    return d


def shoulder_line(v, regions):
    """Follow the sloping trapezius into the curved shoulder of the sleeve."""
    x, y, z = v.T
    u = abs(x)
    body, arms = regions
    def bulge(cx, cy, rx, ry):
        return np.exp(-((u-cx)/rx)**2 - ((y-cy)/ry)**2)

    # The sleeve is cut in T pose. Towards the deltoid, the humerus
    # turns the vertical part of the profile into lateral fullness.
    d = np.zeros_like(v)
    # Moving the top of the shoulder and the bind joints together
    # keeps the upper arm clear of the neck at high elevation.
    shoulder = smooth(u,63,116)*smooth(y,1100,1250)*smooth(y,1518,1487)

    d[:,1] = 3.6*bulge(112,1482,36,39)
    # Convex upper back, a shallow clavicle and an anterior deltoid
    # separated from the pec by the deltopectoral groove.
    front, rear = smooth(z,10,62), smooth(z,0,-53)
    clavicle = 1420 + .16*u
    d[:,2] += body*(front*(3.1*bulge(92,clavicle,73,18)
                          -2.5*bulge(89,clavicle+22,66,23)
                          -4.2*bulge(151,1392,24,55))
                       -rear*(4.6*bulge(85,1450,53,50)+4.0*bulge(146,1392,55,65)))
    # The anterior axillary fold flows down into the upper ribs.
    ribs = bulge(172,1255,51,51)*np.exp(-((z-11)/64)**2)
    d[:,0] += np.sign(x)*10.5*ribs*smooth(u,218,180)
    # Signed changes to the four quadrants of each sleeve section.
    # Station (mm from centre), lateral, medial, anterior, posterior.
    # The deltoid leads into the biceps, then narrows at the epicondyles.
    outer, inner, flex, back = curve(u, [
        (150,  0,  0,  0,  0), (175,  1,  0,  2, -1),
        (206, -3,  0,  8, -5), (228, -5,  0, 10, -6),
        (255, -3, -3, 11, -4), (280,  1, -9, 10, -2),
        (300,  0,-12, 10, -2), (322, -7,-10,  6,  2),
        (351,-15, -7,  1,  6), (378,-14, -3, -3,  5),
        (398, -4,  1, -3,  0), (421,  1,  4, -3, -3),
        (449,  5,  6, -3,  1), (475,  7,  7, -3,  3),
        (508,  6,  7, -2,  2), (560,  0,  1,  0,  0),
        (600,  0,  0,  0,  0)])
    radial_y = smooth(y,1344,1464)
    radial_z = smooth(z,-61,61)
    # Preserve clearance at the posterior axillary fold for internal rotation.
    inner *= 1 - smooth(u,365,266)*smooth(z,7,-38)
    # When the arm rolls inward, the back of the sleeve passes very
    # close to the ribs, particularly without the VRM 1.0 helper bones.
    relief = 3.2*bulge(268,1355,49,49)*np.exp(-((z+41)/47)**2)
    d[:,1] += arms*(inner+(outer-inner)*radial_y + relief)
    d[:,2] += arms*(back+(flex-back)*radial_z)
    d *= (body*smooth(y,1140,1210)*smooth(y,1518,1490)*smooth(u,24,68))[:,None]
    d[:,1] += RAISE*shoulder*body
    return d


def fair_sleeve(suit, v, regions):
    # Keep the collar, armpit seam, wrist and elbow supports anchored.
    # Only fair the surface, leaving all bone weights unchanged.
    delta = shoulder_line(v, regions)
    body, arms = regions
    x, y, z = v.T
    u = abs(x)
    sleeve = arms*smooth(u,166,258)*smooth(u,596,476)
    cuff = smooth(y,1348,1420) + smooth(u,282,364)*smooth(y,1420,1348)
    nape = body*smooth(u,24,79)*smooth(u,156,105)*smooth(z,-23,-88)
    nape *= smooth(y,1275,1360)*smooth(y,1500,1430)
    weight = .355*sleeve*cuff + .34*nape
    return fair_surface(suit, v, delta, weight, 4)


def bib(v, uv):
    # Track the new neckline on the front only. UV.u addresses the
    # existing three-tone ramp. UV.v retains its occlusion shading.
    x, y, z = v.T
    u = abs(x)
    width, = curve(y, [(1290,115),(1320,132),(1350,149),(1380,156),
                       (1400,153),(1430,140),(1460,117),(1490,92),(1515,76)])
    mask = smooth(y,1265,1338)*smooth(y,1540,1518)*smooth(u,223,179)
    chest = np.clip(.5+(width-u)/102,0,1)*smooth(z,-22,39)
    neck = np.clip(.5+(81-np.degrees(np.arctan2(u,z+15)))/60,0,1)
    ivory = chest + (neck-chest)*smooth(y,1442,1517)
    uv[:,0] += mask*(.5+.25*ivory-uv[:,0])


def shade(v, uv):
    # The V coordinate samples the existing occlusion ramp. Keep the
    # ivory border intact and follow the new relief under studio light.
    x, y, z = v.T
    u = abs(x)
    front = smooth(z, 34, 84)*smooth(u, 167, 118)*smooth(y, 939, 1020)*smooth(y, 1446, 1380)
    # Fade towards the axilla, whose existing contact shadow is deeper.
    fold = 1276 + .0062*(u-72)**2
    light = 1 - .17*np.exp(-((y-fold)/19)**2 - ((u-73)/71)**4)
    light -= .205*np.exp(-(x/17)**2 - ((y-1340)/76)**2)
    light -= .070*np.exp(-(x/12)**2 - ((y-1155)/120)**2)
    light -= .092*np.exp(-(x/10)**2 - ((y-1065)/10)**2)
    for h, slope, strength in [(1193,.14,.065), (1119,-.08,.059), (1053,-.12,.035)]:
        arc = slope*(u-35) + .0018*(u-41)**2 + 2.5*np.sin(x/52)
        light -= strength*np.exp(-((y-h-arc)/16)**2-((u-38)/41)**2)
    uv[:,1] += front*(light-uv[:,1])
    return uv


def refit_bones(rig):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    bones = rig.data.edit_bones
    for side, sign in [('left',1), ('right',-1)]:
        upper = bones[side+'UpperArm']
        chain = [upper, *upper.children_recursive, bones[side+'ShoulderSupport']]
        rest = [(b, b.head.copy(), b.tail.copy()) for b in chain]
        offset = Vector((-INSET*sign*.001, 0., (RAISE-DROP)*.001))
        for b, head, tail in rest:
            b.head = head + offset
            b.tail = tail + offset
        upper.parent.use_connect = False
        upper.parent.head.z += RAISE*.001
        upper.parent.tail = upper.head
    bpy.ops.object.mode_set(mode='OBJECT')


def move_nodes(doc, attr, axes):
    nodes = doc['nodes']
    skin = doc['skins'][0]
    ib = attr(skin['inverseBindMatrices'],16)
    indices = {n:i for i,n in enumerate(skin['joints'])}
    def move(index, offset):
        ib[indices[index],12:15] -= offset
        for child in nodes[index].get('children',[]):
            if child in indices:
                move(child,offset)
    suit = next(m for m in doc['meshes'] if m['name']=='Suit')
    ids = suit['primitives'][0]['attributes']
    positions = attr(ids['POSITION'])*axes*1000
    uv = attr(ids['TEXCOORD_0'],2)
    shade(positions, uv)
    bib(positions, uv)
    for i, n in enumerate(nodes):
        if n.get('name') in ('leftShoulder','rightShoulder'):
            n['translation'][1] += RAISE*.001
            move(i, np.array([0,RAISE*.001,0]))
        if n.get('name') in ('leftUpperArm','rightUpperArm','leftShoulderSupport','rightShoulderSupport'):
            sign = 1 if n['name'].startswith('left') else -1
            offset = .001*np.array([-INSET*sign,-DROP,0])*axes
            n['translation'] = (np.array(n['translation'])+offset).tolist()
            move(i,offset)


def finish(suit, src=Path('.'), dest=Path('.')):
    """Run once, on a bound suit in its original rest pose."""
    arm = next(m for m in suit.modifiers if m.type=='ARMATURE')
    arm.show_viewport = False
    def evaluate():
        graph = bpy.context.evaluated_depsgraph_get()
        ev = suit.evaluated_get(graph)
        m = ev.to_mesh()
        try:
            return np.stack([vectors(m.vertices),vectors(m.vertices,'normal')])
        finally:
            ev.to_mesh_clear()

    def displace(obj, fn):
        v = vectors(obj.data.vertices)
        coords = v[:,[0,2,1]] * np.array([1000.,1000.,-1000.])
        delta = fn(coords)
        v += delta[:,[0,2,1]] * [.001,-.001,.001]
        obj.data.vertices.foreach_set('co', v.ravel())
        obj.data.update()
        return delta*.001

    before = evaluate()
    base = vectors(suit.data.vertices)[:,[0,2,1]] * [1000.,1000.,-1000.]
    layer = suit.data.uv_layers[0].data
    uv = np.empty((len(layer),2),'f')
    layer.foreach_get('uv',uv.ravel())
    loops = np.empty(len(layer),'i')
    suit.data.loops.foreach_get('vertex_index',loops)
    uv[:,1] = 1.-uv[:,1]
    shade(base[loops],uv)
    uv[:,1] = 1.-uv[:,1]

    regions = edit_regions(suit)
    displace(suit, lambda v: fair_axilla(suit, v, shape(v, regions), regions[0]))
    displace(suit, lambda v: fair_sleeve(suit, v, regions))
    final = vectors(suit.data.vertices)[:,[0,2,1]] * [1000.,1000.,-1000.]
    bib(final[loops],uv)
    layer.foreach_set('uv',uv.ravel())
    shift = (evaluate()-before)[:,:,[0,2,1]] * [1.,1.,-1.]
    height = before[0,:,2]*1000
    protected = (height < 840) | (height > 1555)
    if np.any(shift[0,protected]) or not np.isfinite(shift).all():
        raise ValueError('The torso fit moved a protected collar or leg vertex')
    arm.show_viewport = True
    pads = displace(bpy.data.objects['Paw pads'],lambda v: arm_offset(v[:,0]) + [0, RAISE, 0])
    refit_bones(suit.parent)
    bpy.context.view_layer.objects.active = suit
    bpy.context.view_layer.update()
    with np.load('body.npz') as body:
        ids = suit_indices(body)
    delta = {'Suit':shift[:,ids], 'Paw pads':np.stack([pads,np.zeros_like(pads)])}
    for name in ('S17b-Live-1.0.vrm', 'S17b-Live.vrm'):
        raw = (src/name).read_bytes()
        (dest/name).write_bytes(patch(raw,delta,move_nodes))
