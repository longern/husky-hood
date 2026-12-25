"""Shaping and pose-dependent contact of the fitted HM08 suit, in millimetres."""
from pathlib import Path

import bpy
import numpy as np

from fit_layer import patch, vectors
from hm_fit import smooth, curve
from rig_fit import suit_indices
from posture import fit_suit
from collar import paint_bib
from axillary import flank_support, fold_inset, fold_path, latissimus
from softbody import Rig, arm_pose
from scipy.spatial import cKDTree

GRAIN = .046
ROUGHNESS = .347
# Rest-space loop centre and the corresponding landmark on the fitted suit.
HM08_TIP = (96.5, 1303.)
SUIT_TIP = (103., 1317.)


def front_panel(v):
    """Shape the latex over the chest and abdomen. All dimensions in mm."""
    from scipy.interpolate import RectBivariateSpline
    x, y, z = v.T
    u = abs(x)
    # Move the HM08 concentric loops into the lower outer quadrant of each
    # pectoral before fitting the depth. The surrounding cloth follows them.
    fit = smooth(z, 43, 90)*smooth(u, 155, 112)*smooth(y, 943, 1020)*smooth(y, 1460, 1404)
    x0, y0 = HM08_TIP
    cx, cy = SUIT_TIP
    loops = fit*np.exp(-((u-x0)/40)**2-((y-y0)/44)**2)
    navel = fit*np.exp(-(u/72)**2-((y-1065)/78)**2)
    dx = (cx-x0)*loops
    dy = (cy-y0)*loops + 20*navel
    r, h = u+dx, y+dy
    # Cross sections from lower abdomen to collar, mirrored at the sternum.
    # The drop just under the pectoral sweeps up towards the midline.
    radii = np.array([0, 14, 35, 62, 84, 104, 124, 144, 168])
    sections = np.array([
        # y    0    14   35   62   84  104  124  144 168
        [940, 112, 113, 112, 110, 107, 101,  94,  76, 47],
        [985, 121, 121, 120, 115, 107,  98,  89,  72, 44],
        [1027,124, 124, 123, 116, 107,  98,  85,  63, 32],
        [1063,124, 125, 124, 116, 104,  93,  75,  49, 22],
        [1100,119, 122, 124, 115, 100,  88,  70,  41, 15],
        [1134,115, 118, 120, 111,  98,  86,  68,  38, 12],
        [1166,117, 121, 126, 117, 101,  90,  69,  36, 12],
        [1194,117, 120, 121, 114, 103,  92,  75,  44, 15],
        [1232,127, 130, 133, 129, 120, 106,  84,  56, 22],
        [1268,131, 133, 136, 138, 135, 124, 102,  69, 36],
        [1282,129, 132, 138, 145, 143, 132, 109,  74, 43],
        [1302,128, 134, 145, 151, 149, 139, 119,  87, 61],
        [1330,125, 134, 146, 155, 152, 143, 124, 100, 78],
        [1363,116, 124, 136, 142, 139, 132, 120, 102, 82],
        [1407, 96,  99, 104, 107, 106, 104,  96,  85, 73],
        [1433, 70,  70,  68,  64,  64,  66,  61,  56, 54],
        [1460, 48,  45,  42,  38,  33,  33,  38,  40, 40]])
    widths = np.r_[-radii[:0:-1], radii]
    depth = np.c_[sections[:, :1:-1], sections[:, 1:]]
    panel = RectBivariateSpline(sections[:,0], widths, depth)
    surface = panel.ev(h, r)
    surface -= 4.5*np.exp(-(r/7)**2-((h-1090)/13)**2)
    surface -= 2.2*np.exp(-((r-70)/54)**2-((h-1279+.20*(r-70))/14)**2)
    surface += 3.5*np.exp(-((r-40)/44)**2-((h-1225-.11*(r-40))/24)**2)
    surface -= 1.4*np.exp(-(r/11)**2-((h-1170)/61)**2)
    # The continuous suit bridges the areola and catches the tip.
    radius2 = ((r-cx)*1.14)**2 + (h-cy)**2
    surface += 1.7*np.exp(-radius2/4.5**2) + 1.15*np.exp(-radius2/12**2)
    return np.column_stack((np.sign(x)*dx, dy, fit*(surface-z)))


def pectoral_relief(v):
    """Depth in mm on the fitted cage, before subdivision and arm contact."""
    x, y, z = v.T
    r = abs(x)
    front = smooth(z, 60, 105)*smooth(y, 1180, 1210)*smooth(y, 1470, 1430)
    # The underside sweeps up towards the sternum. Keep the crest and
    # return together as they taper into the front of the armpit.
    t = y - 1272 + .16*(r-74)
    lower = 1.85*np.exp(-((t-32)/20)**2) - 4.5*np.exp(-(t/15)**2)
    lower *= smooth(r, 4, 45)*smooth(r, 153, 91)

    # Let the centre gently open over the upper abdomen. Round the two
    # inner edges independently so the groove fades towards the clavicles.
    bridge = 5.1*np.exp(-((y-1276)/27)**2 - (r/34)**2)
    groove = -6.3*np.exp(-((y-1329)/26)**2 - (r/14)**2)
    upper = 2.2*np.exp(-((y-1382)/37)**2 - (r/22)**2)
    inner = 5.1*np.exp(-((y-1330)/20)**2) * (
        np.exp(-((x-22)/12)**2) + np.exp(-((x+22)/12)**2))
    return front*(lower + smooth(r, 125, 95)*(bridge + groove + upper + inner))


def abdominal_relief(v):
    """Broad rectus bellies and shallow tendinous lines beneath the latex."""
    x, y, z = v.T
    r = abs(x)
    front = smooth(z, 58, 98)*smooth(r, 110, 75)*smooth(y, 1010, 1080)*smooth(y, 1280, 1245)
    # The intersections slope towards the linea alba. Shorten the bottom
    # one around the navel and keep the transitions out of the side seam.
    span = np.exp(-((r-35)/39)**2)
    arc = y-.115*(r-35)
    ridge = 4.2*np.exp(-((arc-1228)/25)**2) + 5.4*np.exp(-((arc-1167)/24)**2)
    ridge += 3.5*np.exp(-((arc-1113)/24)**2)
    seams = 4.6*np.exp(-((arc-1197)/14)**2)+3.8*np.exp(-((arc-1138)/14)**2)
    seams += 2*np.exp(-((arc-1089)/15)**2)*smooth(r, 14, 37)
    outer = 2.7*np.exp(-((r-75-.07*(y-1155))/16)**2-((y-1160)/90)**2)
    return front*((ridge-seams)*span-outer)


def build(v):
    """Sculpt the chest, abdomen and back without changing arm length or the hood."""
    x,y,z=v.T
    u=abs(x)
    def mound(cx,cy,rx,ry):
        return np.exp(-((u-cx)/rx)**2-((y-cy)/ry)**2)
    d = front_panel(v)
    d[:,2] += pectoral_relief(v+d) + abdominal_relief(v+d)
    # Soften the high-contrast hollow below the shoulder blades.
    d[:,2] -= smooth(z,-30,-80)*(-4*mound(80,1400,50,65)+4.5*mound(97,1316,73,63)+6*mound(60,1140,70,90))*smooth(u,18,56)
    rear = smooth(z,-32,-78)*smooth(u,13,45)*smooth(u,165,122)
    d[:,2] += rear*(6*mound(81,1334,64,89)-7*mound(69,1070,75,83)
                     -7*mound(49,1422,55,77)+2*mound(114,1406,43,59))
    pelvis,=curve(y,[(831,0),(880,4),(920,9),(950,10),(993,6),(1040,2),(1080,0)])
    d[:,0]+=np.sign(x)*pelvis*smooth(u,52,149)*smooth(u,240,190)
    d[:,2]-=smooth(z,0,-63)*smooth(u,28,58)*5.5*mound(51,1093,59,87)
    return d*smooth(y,820,847)[:,None]*smooth(y,1530,1495)[:,None]


def contact(v):
    """Wrap the anterior fold in front of the upper arm as it lowers.

    Shape the opposing surfaces at different depths. Their projections
    meet below the chest without welding the sleeve to the ribcage.
    """
    x,y,z=v.T
    d=np.zeros_like(v)
    u=abs(x)
    flank,=curve(y,[(1175,0),(1210,2),(1235,9),(1250,13.5),(1265,12.6),(1282,7.5),(1293,6),(1307,11),(1330,1),(1360,0)])
    roll=np.exp(-((z-30)/32)**2)*smooth(u,108,162)*smooth(u,237,207)
    d[:,0]+=(np.sign(x)*roll*flank+fold_inset(v))*flank_support(v)
    d[:,2]+=7*roll*smooth(y,1200,1245)*smooth(y,1355,1315)
    arm,=curve(u,[(211,0),(240,4.2),(264,7.5),(286,8.5),(301,8.5),(318,4),(352,0)])
    wall=smooth(y,1414,1362)*np.exp(-((z+11)/32)**2)*smooth(y,1290,1340)
    d[:,1]-=arm*wall
    d[:,2]-=9*wall*smooth(u,211,251)*smooth(u,351,312)
    return d


def paint(v,uv):
    """Fit the ivory border and occlusion ramp to the revised front surface."""
    x,y,z=v.T
    u=abs(x)
    width,=curve(y,[(872,0),(925,22),(965,42),(1010,62),(1055,73),(1125,78),
                    (1160,80),(1210,99),(1260,113),(1290,119),(1320,140),(1350,162),
                    (1384,158),(1415,136),(1450,115),(1485,83),(1512,90)])
    mask=smooth(y,870,931)*smooth(y,1510,1460)*smooth(u,222,177)*smooth(z,2,55)
    ivory=np.clip(.5+(width-u)/94,0,1)
    uv[:,0]+=mask*(.5+.25*ivory-uv[:,0])
    paint_bib(v, uv)
    lift=smooth(y,970,1090)*smooth(y,1490,1425)*smooth(u,163,124)*smooth(z,38,83)
    tone = (1 - .031*np.exp(-((y-1276-.001*(u-52)**2)/14)**2-((u-65)/72)**4)
            -.089*np.exp(-(u/16)**2-((y-1344)/42)**2)
            -.018*np.exp(-(u/14)**2-((y-1170)/109)**2)
            -.18*np.exp(-((y-1168)/29)**2-(u/105)**4)
            -.144*np.exp(-((y-1110)/27)**2-(u/87)**4)
            -.155*np.exp(-((y-1422)/45)**2-(u/155)**4)
            -.132*np.exp(-((y-1362)/39)**2-(u/140)**4))
    uv[:,1]+=lift*(tone-uv[:,1])*.9
    uv[:,1]-=smooth(z,47,91)*smooth(u,139,83)*.16*np.exp(-((y-1018)/69)**2)


def write_correctives(doc, attr, axes, shapes):
    """Store just the affected vertices in standard glTF morph targets."""
    mesh = next(m for m in doc['meshes'] if m['name']=='Suit')
    primitive = mesh['primitives'][0]
    attrs = primitive['attributes']
    paint(attr(attrs['POSITION'])*axes*1000, attr(attrs['TEXCOORD_0'],2))
    material = doc['materials'][primitive['material']]
    material['normalTexture']['scale'] = GRAIN
    material['pbrMetallicRoughness']['roughnessFactor'] = ROUGHNESS
    if 'targets' in primitive:
        raise ValueError('Unexpected garment shape keys')
    extra = bytearray()
    buffer = doc['buffers'][0]

    def store(a):
        views = doc['bufferViews']
        views.append(dict(buffer=0, byteOffset=buffer['byteLength']+len(extra), byteLength=a.nbytes))
        extra.extend(a.tobytes())
        extra.extend(bytes(-len(extra)%4))
        return len(views)-1

    def sparse(values, bounds):
        data = (values*axes).astype('<f4')
        ids = np.flatnonzero(np.any(data!=0,axis=1))
        if not len(ids) or not np.isfinite(data).all():
            raise ValueError('Invalid garment corrective')
        small = ids[-1] < 65536
        indices = dict(bufferView=store(ids.astype('<u2' if small else '<u4')),
                       componentType=5123 if small else 5125)
        edits = dict(count=len(ids), indices=indices, values=dict(bufferView=store(data[ids])))
        accessor = dict(componentType=5126, count=len(data), type='VEC3', sparse=edits)
        if bounds:
            accessor.update(min=data.min(0).tolist(), max=data.max(0).tolist())
        doc['accessors'].append(accessor)
        return len(doc['accessors'])-1

    mesh['extras'] = {'targetNames': list(shapes)}
    mesh['weights'] = [0.] * len(shapes)
    primitive['targets'] = [dict(POSITION=sparse(dp,True), NORMAL=sparse(dn,False))
                            for dp,dn in shapes.values()]
    buffer['byteLength'] += len(extra)
    return extra


def drive_contact(key, rig, side, sign):
    """Extract arm direction in chest space, unaffected by root motion or elbow roll."""
    keys = key.id_data
    arm = side+'UpperArm'
    # The imported bone's local axes differ from the VRM's X-aligned T pose.
    # Dot its transformed bind X with each of the chest's pose axes.
    row = rig.data.bones[arm].matrix_local[0][:3]
    def read(driver, name, obj, path):
        var = driver.variables.new()
        var.name = name
        target = var.targets[0]
        target.id_type = 'KEY' if obj == keys else 'OBJECT'
        target.id = obj
        target.data_path = path
    driver = key.driver_add('value').driver
    for col, axis in enumerate('xyz'):
        path = '["'+side+'Axis'+axis.upper()+'"]'
        keys[side+'Axis'+axis.upper()] = 0.
        component = keys.driver_add(path).driver
        terms = []
        for r in range(3):
            read(component, 'c'+str(r), rig, f'pose.bones["upperChest"].matrix[{col}][{r}]')
            for k in range(3):
                read(component, f'm{r}{k}', rig, f'pose.bones["{arm}"].matrix[{k}][{r}]')
            terms.append(f'c{r}*('+'+'.join(f'{row[k]:.7f}*m{r}{k}' for k in range(3))+')')
        component.expression = '+'.join(terms)
        read(driver, axis, keys, path)
    # Blender chest Y points up, chest Z points forward. Match elbow.js.
    down = f'(atan2({-sign}*y,x)-.075)'
    fwd = f'asin(max(-1,min(1,{sign}*z)))'
    # Integrated slope ramp from elbow.js, also used by ArmContact. Keep
    # Blender's drivers native so the file works without Python on load.
    path = '["'+side+'AxillaCompression"]'
    keys[side+'AxillaCompression'] = 1.
    pressure = keys.driver_add(path).driver
    for axis in 'xy':
        read(pressure, axis, keys, '["'+side+'Axis'+axis.upper()+'"]')
    pressure.expression = f'max(0,1-900*(max(0,{down}-1.30)**2-max(0,{down}-1.306)**2))'
    read(driver, 'p', keys, path)
    driver.expression = (f'smoothstep(1.04,1.295,{down})*p'
                         f'*(1-.76*smoothstep(-.093,.115,{fwd}))*(1-smoothstep(.28,.7,{fwd}))')


def finish(suit, src=Path('.'), dest=Path('.')):
    """Sample the dressed cage before skinning, with one independent key per side."""
    arm = next(m for m in suit.modifiers if m.type=='ARMATURE')
    arm.show_viewport = False
    with np.load('body.npz') as body:
        ids = suit_indices(body)

    def surface():
        ev = suit.evaluated_get(bpy.context.evaluated_depsgraph_get())
        mesh = ev.to_mesh()
        try:
            data = np.stack([vectors(mesh.vertices), vectors(mesh.vertices,'normal')])
            return data[:,ids][:,:,[0,2,1]]*[1.,1.,-1.]
        finally:
            ev.to_mesh_clear()

    before = surface()
    mesh = suit.data
    v = vectors(mesh.vertices)[:,[0,2,1]]*[1000.,1000.,-1000.]
    v += build(v)
    fit_suit(v)
    changes = contact(v)
    v += latissimus(v)
    to_blender = np.array([.001,-.001,.001])
    mesh.vertices.foreach_set('co', (v[:,[0,2,1]]*to_blender).astype('f').ravel())
    mesh.update()
    layer = mesh.uv_layers[0].data
    uv = np.empty((len(layer),2),'f')
    layer.foreach_get('uv',uv.ravel())
    loops = np.empty(len(layer),'i')
    mesh.loops.foreach_get('vertex_index',loops)
    uv[:,1] = 1-uv[:,1]
    paint(v[loops],uv)
    uv[:,1] = 1-uv[:,1]
    layer.foreach_set('uv',uv.ravel())
    for node in mesh.materials[0].node_tree.nodes:
        if node.type=='NORMAL_MAP':
            node.inputs['Strength'].default_value = GRAIN
        if node.type=='BSDF_PRINCIPLED':
            node.inputs['Roughness'].default_value = ROUGHNESS

    suit.shape_key_add(name='Basis',from_mix=False)
    main = surface()
    shapes = {}
    # Use the evaluated skin for the curve through the fold. One displacement
    # field covers both walls. Resample in T pose, where the walls are apart.
    avatar = Rig(src/'S18-Live-1.0.vrm')
    skin = avatar.skin(arm_pose(1))
    samples = main[0,avatar.ids]*1000
    tree = cKDTree(samples)
    for side, sign in [('left',1), ('right',-1)]:
        key = suit.shape_key_add(name=side+'Axilla',from_mix=False)
        pos = v + changes*(sign*v[:,0:1]>0)
        key.data.foreach_set('co',(pos[:,[0,2,1]]*to_blender).astype('f').ravel())
        key.value = 1
        if sign==1:
            closed = surface()[0,avatar.ids]*1000
            posed = np.einsum('ijk,ik->ij',skin[:,:,:3],closed)+skin[:,:,3]
            bend = fold_path(posed,skin[:,:,:3])
        flip = np.array([sign,1,1])
        dist,idx = tree.query(v*flip,k=5)
        w = 1/np.maximum(dist,.4)**2
        pos += np.einsum('ij,ijk->ik',w/w.sum(1,keepdims=True),bend[idx])*flip
        key.data.foreach_set('co',(pos[:,[0,2,1]]*to_blender).astype('f').ravel())
        mesh.update()
        shapes[key.name] = surface()-main
        key.value = 0
    arm.show_viewport = True
    for side, sign in [('left',1), ('right',-1)]:
        drive_contact(mesh.shape_keys.key_blocks[side+'Axilla'],suit.parent,side,sign)
    bpy.context.view_layer.update()
    for name in ('S18-Live-1.0.vrm','S18-Live.vrm'):
        raw = (src/name).read_bytes()
        output = patch(raw, {'Suit':main-before},
                       lambda doc,attr,axes: write_correctives(doc,attr,axes,shapes))
        (dest/name).write_bytes(output)
