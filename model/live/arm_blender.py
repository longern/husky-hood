"""Transfer shoulder fields to the editable S18 control cage. Run after softbody.py."""
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from arm_psd import POSES, RADIUS, TWIST, twist_share
from softbody import Rig, fold_shear
import glove
from elbow_psd import OFFSET, PROFILES, PRESS

CONTACT_EXPRESSION = 'smoothstep(1.235,1.30,d)*p*(1-smoothstep(0,.055,abs(r+.093)))*(1-smoothstep(0,.14,abs(t)))'
SIDES = [('left',1), ('right',-1)]


def variable(driver, name, keys, prop):
    var = driver.variables.new()
    var.name = name
    target = var.targets[0]
    target.id_type = 'KEY'
    target.id = keys
    target.data_path = f'["{prop}"]'


def local(driver, rig, bone, axes):
    # The Blender importer aims each bone's +Y along its anatomical
    # direction. Project its local quaternion back to glTF rest axes.
    for axis in axes:
        var = driver.variables.new()
        var.type = 'TRANSFORMS'
        var.name = axis
        target = var.targets[0]
        target.id = rig
        target.bone_target = bone
        target.transform_space = 'LOCAL_SPACE'
        target.rotation_mode = 'QUATERNION'
        target.transform_type = 'ROT_'+axis.upper()


def component(rig, bone, axis):
    basis = rig.data.bones[bone].matrix_local
    row = (basis[0],basis[2],-basis[1])[axis]
    return '('+'+'.join(f'{row[i]:.8f}*{k}' for i,k in enumerate('xyz'))+')'


def install_twists(suit, rig, coords):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for side, sign in SIDES:
        bones = rig.data.edit_bones
        support = bones[side+'ShoulderSupport']
        t = bones.new(side+'UpperArmTwist')
        t.parent = support
        t.head = support.head
        t.tail = support.head + Vector((sign*.095,0,0))
    bpy.ops.object.mode_set(mode='OBJECT')
    for side, sign in SIDES:
        group = suit.vertex_groups[side+'ShoulderSupport']
        source = side+'UpperArm'
        name = side+'UpperArmTwist'
        dest = suit.vertex_groups.new(name=name)
        share = twist_share(sign*coords[:,0],coords[:,1])
        for i in np.flatnonzero(share>0):
            weight = next((w.weight for w in suit.data.vertices[i].groups if w.group==group.index),0)
            if weight:
                group.add([int(i)],weight*(1-share[i]),'REPLACE')
                dest.add([int(i)],weight*share[i],'REPLACE')
        pose = rig.pose.bones[name]
        pose.rotation_mode = 'XYZ'
        driver = pose.driver_add('rotation_euler',1).driver
        local(driver,rig,source,'xyzw')
        roll = component(rig,source,0)
        driver.expression = f'{2*sign*TWIST}*atan2({roll}*(1 if w>=0 else -1),abs(w))'
    next(m for m in suit.modifiers if m.type=='ARMATURE').name = 'Live • 77 bones'


def drive(keys, rig, side, sign):
    # Native simple-expression drivers only. No Python callbacks on file load.
    def scalar(key):
        keys[side+key] = 0.
        return keys.driver_add(f'["{side+key}"]').driver

    def formula(key, expr, **vars):
        d = (keys.key_blocks[side+key].driver_add('value').driver
             if side+key in keys.key_blocks else scalar(key))
        for symbol,prop in vars.items():
            variable(d,symbol,keys,side+prop)
        d.expression = expr

    for bone,tag in [('Shoulder','C'),('UpperArm','U'),('LowerArm','F')]:
        for i,axis in enumerate('xyzw'):
            d = scalar(tag+axis)
            local(d,rig,side+bone,axis if axis=='w' else 'xyz')
            d.expression = axis if axis=='w' else component(rig,side+bone,i)

    q = dict(zip('abcdxyzw', ['C'+k for k in 'xyzw']+['U'+k for k in 'xyzw']))
    formula('Qx','d*x+a*w+b*z-c*y',**q)
    formula('Qy','d*y-a*z+b*w+c*x',**q)
    formula('Qz','d*z+a*y-b*x+c*w',**q)
    formula('Qw','d*w-a*x-b*y-c*z',**q)
    def quat(tag):
        return {k:tag+k for k in 'xyzw'}
    formula('Down',f'atan2({-2*sign}*(w*z+x*y),1-2*(y*y+z*z))-.075',**quat('Q'))
    formula('Reach',f'asin(max(-1,min(1,{2*sign}*(x*z-w*y))))',**quat('Q'))
    formula('Turn','-atan2(2*(w*x+y*z),1-2*(x*x+y*y))',**quat('Q'))
    formula('Bend',f'{-sign}*atan2(2*(w*y-x*z),1-2*(y*y+z*z))',**quat('F'))
    formula('ArmRaise',f'smoothstep(.04,1.065,{sign}*atan2(2*(w*z+x*y),1-2*(y*y+z*z)))',
            **quat('U'))
    for name,(_,low,high) in PROFILES.items():
        formula(name,f'smoothstep({low},{high},(b-{OFFSET})*57.295779513)',b='Bend')
    step = PRESS[1]-PRESS[0]
    for d in PRESS:
        formula('ElbowPress'+str(d),
                f'max(0,1-abs(min({PRESS[-1]},(b-{OFFSET})*57.295779513)-{d})/{step})',b='Bend')
    formula('Release','1-smoothstep(.98,1.265,d)*(1-smoothstep(.12,.67,abs(r)))',
            d='Down',r='Reach')
    terms = {}
    for i,(name,centre) in enumerate(POSES.items()):
        dist = '+'.join(f'(({k}-({c}))/{r})**2' for k,c,r in zip('drtb',centre,RADIUS))
        formula('Kernel'+name,'exp(-.5*('+dist+'))',d='Down',r='Reach',t='Turn',b='Bend')
        terms['k'+str(i)] = 'Kernel'+name
    formula('Total','+'.join(terms),**terms)
    for name in POSES:
        formula('Sleeve'+name,'r*k/max(s,1e-20)',r='Release',k='Kernel'+name,s='Total')


def fit_contact(suit, cage):
    """Measure the Subdivision -> Armature result and project back onto the cage.

    The subdivision and the four-weight VRM skin use different samples of
    the fold. Calibrate the six pressure keys against Blender's actual
    modifiers, with both arms posed together. No modifiers are applied.
    """
    from mathutils import Matrix
    from scipy.spatial.transform import Rotation
    from softbody import arm_pose
    from elbow_contact import contacts
    from elbow_psd import ramp

    def surface():
        bpy.context.view_layer.update()
        mesh = suit.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        coords = np.empty(len(mesh.vertices)*3,dtype='f')
        mesh.vertices.foreach_get('co',coords)
        return mesh,coords.reshape(-1,3)[:,[0,2,1]]*[1000,1000,-1000]

    rig = suit.parent
    mesh,p = surface()
    mesh.calc_loop_triangles()
    tri = np.empty(len(mesh.loop_triangles)*3,dtype='i')
    mesh.loop_triangles.foreach_get('vertices',tri)
    tri = tri.reshape(-1,3)
    regions = {}
    for side,s in SIDES:
        t = s*p[:,0]-428
        sel = (abs(t)<150)&(p[:,1]>1200)&(p[:,2]>15)
        ids,f = np.unique(tri[sel[tri].all(1)],return_inverse=True)
        regions[side] = ids,f.reshape(-1,3),t[ids]+4

    frame = Matrix(((1,0,0),(0,0,-1),(0,1,0)))
    bones = {}
    for d in PRESS:
        bend = OFFSET+np.radians(d)
        patches = {}
        for side,s in SIDES:
            pose = arm_pose(s,.07,.08,bend,rest=0.,turn_offset=1.39)
            for name,rv in pose.items():
                pb = rig.pose.bones[name]
                if name not in bones:
                    bones[name] = pb.rotation_mode,pb.matrix_basis.copy()
                basis = pb.bone.matrix_local.to_3x3()
                delta = frame@Matrix(Rotation.from_rotvec(rv).as_matrix())@frame.transposed()
                pb.rotation_mode = 'QUATERNION'
                pb.rotation_quaternion = (basis.transposed()@delta@basis).to_quaternion()
            upper = Rotation.from_rotvec(pose[side+'Shoulder'])*Rotation.from_rotvec(pose[side+'UpperArm'])
            rot = Rotation.from_rotvec([0,bend/2,0]).as_matrix()@np.diag([s,1,1])@upper.inv().as_matrix()
            key = suit.data.shape_keys.key_blocks[side+'ElbowPress'+str(d)]
            # Unit displacement along the separation direction in the two
            # respective bone frames, tapering into the tendon and common fold.
            x,y,z = cage.T
            t = s*x-424.
            w = ramp(16,45,z)*ramp(53,24,abs(y-1419))*ramp(144,93,abs(t))*ramp(4,30,abs(t))
            step = np.column_stack([s*np.cos(bend/2)*np.sign(t),np.full_like(t,np.sin(bend/2)),np.zeros_like(t)])
            patches[side] = key,rot,step*w[:,None]*.001
        for _ in range(5):
            _,points = surface()
            done = True
            for side,s in SIDES:
                key,rot,step = patches[side]
                ids,f,t = regions[side]
                p = points[ids]@rot.T
                faces,k = contacts(p,f,t)
                gap = np.min(np.sum(p[faces,0]*k,axis=1))
                if gap >= .55:
                    continue
                done = False
                coords = np.empty(cage.shape,dtype='f')
                key.data.foreach_get('co',coords.ravel())
                coords += step*((.67-gap)*.54)
                key.data.foreach_set('co',coords.ravel())
                suit.data.update()
            if done:
                break
        if not done:
            raise ValueError(f'Could not separate the subdivided elbow at {d} degrees')
    for name,(mode,basis) in bones.items():
        pb = rig.pose.bones[name]
        pb.rotation_mode = mode
        pb.matrix_basis = basis
    bpy.context.view_layer.update()


def sync_skin(avatar, suit, coords, indices, weights):
    """Mirror the final phalanx pivots and forearm roll of the 1.0 export."""
    rig = suit.parent
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    bones = rig.data.edit_bones
    for i,name in enumerate(avatar.names):
        if name.endswith(('Proximal','Intermediate','Distal')):
            b = bones[name]
            dz = -avatar.ib[i,1,3]*.001-b.head.z
            b.head.z += dz
            b.tail.z += dz
    for side,sign in SIDES:
        for k in range(1,4):
            b = bones.new(side+'ForearmTwist'+str(k))
            b.parent = bones[side+'LowerArm']
            b.head = bones[side+'Hand'].head
            b.tail = b.head+Vector((sign*.016*k,0,0))
    bpy.ops.object.mode_set(mode='OBJECT')
    for side,sign in SIDES:
        src = side+'Hand'
        for k in range(1,4):
            name = side+'ForearmTwist'+str(k)
            suit.vertex_groups.new(name=name)
            b = rig.pose.bones[name]
            b.rotation_mode = 'XYZ'
            d = b.driver_add('rotation_euler',1).driver
            local(d,rig,src,'xyzw')
            d.expression = f'{2*sign*k/3}*atan2({component(rig,src,0)}*(1 if w>=0 else -1),abs(w))'

    # Keep the editable cage and all FIT groups. Sample the welded skin
    # on the hands, and the centre seam where both legs share weights.
    x,y,z = coords.T
    patch = (abs(x)>500)|((abs(x)<39)&(abs(y-860)<48)&(abs(z)<103))
    groups = [suit.vertex_groups[n] for n in avatar.names]
    rows = np.flatnonzero(patch)
    skin = np.zeros((len(avatar.rest),len(groups)))
    np.add.at(skin,(np.arange(len(skin))[:,None],avatar.j),avatar.w)
    fitted = np.einsum('ij,ijk->ik',weights[rows],skin[indices[rows]])
    for j,g in enumerate(groups):
        if not np.any(fitted[:,j]) and not any(v.group==g.index for i in rows for v in suit.data.vertices[i].groups):
            continue
        g.remove(rows.tolist())
        for i in np.flatnonzero(fitted[:,j]>1e-6):
            g.add([int(rows[i])],float(fitted[i,j]),'REPLACE')


def curl_expression(sign):
    bend = f'min(1,max(0,{-2*sign}*atan2(z,w)/1.53))'
    return f'{bend}*(.24+.76*{bend})'


def garment_drivers(keys, rig):
    """Simple drivers only, including flexion about rotated bone-local axes."""
    def scalar(name):
        if name in keys.key_blocks:
            return keys.key_blocks[name].driver_add('value').driver
        keys[name] = 0.
        return keys.driver_add(f'["{name}"]').driver

    def expr(name, code, **refs):
        d = scalar(name)
        for sym,prop in refs.items():
            variable(d,sym,keys,prop)
        d.expression = code

    def angle(bone, tag, code):
        refs = {}
        for i,k in enumerate('xyzw'):
            if k not in code:
                continue
            name = bone+'Axis'+k
            if name not in keys:
                d = scalar(name)
                local(d,rig,bone,k if k=='w' else 'xyz')
                d.expression = k if k=='w' else component(rig,bone,i)
            refs[k] = name
        expr(tag,code,**refs)
        return tag

    def pair(name,fwd,back,a,b):
        expr(fwd,f'min(1,max(0,v/({a})))',v=name)
        expr(back,f'min(1,max(0,-v/({b})))',v=name)

    hinge = 'atan2(2*(w*x-y*z),1-2*(x*x+z*z))'
    for side,s in SIDES:
        def key(k): return side+k
        params = dict(d=key('Down'),r=key('Reach'),t=key('Turn'))
        expr(key('ArmContact'),CONTACT_EXPRESSION,
             p=key('AxillaCompression'),**params)
        expr(key('AxillaFold'),'smoothstep(.7,1.19,t+.30*smoothstep(.50,.90,r))*smoothstep(.50,.95,d)*smoothstep(.06,.44,r)',**params)
        angle(key('Hand'),key('Wrist'),f'{-s}*atan2(2*(w*z+x*y),1-2*(y*y+z*z))')
        pair(key('Wrist'),key('WristFlex'),key('WristExtend'),.628,.628)
        for digit in ('Index','Middle','Ring','Little'):
            angle(key(digit+'Intermediate'),key(digit+'Curl'),curl_expression(s))
        angle(key('ThumbProximal'),key('ThumbCurl'),f'min(1,max(0,{-s}*atan2(2*(w*z-x*y),1-2*(y*y+z*z))/1.08))')
        angle(key('UpperLeg'),key('HipFlex'),'smoothstep(0,1.309,-'+hinge+')')
        angle(key('UpperLeg'),key('Opening'),f'{s}*asin(min(1,max(-1,2*(w*z+x*y))))')
        expr(key('HipOpen'),'smoothstep(0,.471,a)',a=key('Opening'))
        angle(key('LowerLeg'),key('Knee'),'2*atan2(x*(1 if w>=0 else -1),abs(w))')
        expr(key('KneeFlex'),'smoothstep(0,1.937,a)',a=key('Knee'))
        expr(key('KneePress'),'smoothstep(.24,1.43,a)*(1-smoothstep(1.71,2.076,a))',a=key('Knee'))
        angle(key('Foot'),key('Ankle'),'-'+hinge)
        pair(key('Ankle'),key('AnkleFlex'),key('AnkleExtend'),.419,.559)
    expr('ThighContact','min(1,max(0,-(a+b)/.14))',a='leftOpening',b='rightOpening')
    pitch = 'asin(min(1,max(-1,2*(w*x-y*z))))'
    lean = 'atan2(2*(w*z+x*y),1-2*(x*x+z*z))'
    for tag,code,positive,negative,extent in [('Pitch',pitch,'Forward','Back',.39),('Lean',lean,'Left','Right',.40)]:
        refs = {k:angle(n,n+tag,code) for k,n in zip('abc',('spine','chest','upperChest'))}
        expr(tag,'a+b+c',**refs)
        pair(tag,'Waist'+positive,'Waist'+negative,extent,extent)
    angle('neck','NeckPitch',pitch)
    pair('NeckPitch','NeckForward','NeckBack',.27,.27)


def fit_thigh_contact(suit, cage):
    """Project residual inner-thigh pressure onto the subdivided garment."""
    from mathutils import Matrix
    rig = suit.parent
    key = suit.data.shape_keys.key_blocks['ThighContact']

    def surface():
        bpy.context.view_layer.update()
        mesh = suit.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        p = np.empty((len(mesh.vertices),3),dtype='f')
        mesh.vertices.foreach_get('co',p.ravel())
        return p[:,[0,2,1]]*[1000,1000,-1000]

    rest = surface()
    samples = []
    for side,s in SIDES:
        leg = rig.pose.bones[side+'UpperLeg']
        basis = leg.bone.matrix_local.to_3x3()
        leg.matrix_basis = (basis.transposed()@Matrix.Rotation(s*.07,3,'Y')@basis).to_4x4()
        def medial(p):
            x,y,z = p.T
            return np.flatnonzero((s*x>.04)&(s*x<32)&(y>640)&(y<851))
        src,dst = medial(rest),medial(cage)
        # Subdivision spreads the pressure to adjacent loops. Use the
        # worst signed residual nearby with a tapered distance weight.
        distance,near = cKDTree(rest[src]).query(cage[dst],k=24)
        samples.append((s,dst,src[near],np.exp(-(distance/16.)**2)))
    for _ in range(12):
        p = surface()
        q = np.empty(cage.shape,dtype='f')
        key.data.foreach_get('co',q.ravel())
        worst = 0.
        for sign,ids,near,w in samples:
            depth = np.maximum(0,.16-sign*p[near,0])
            correction = (depth*w).max(axis=1)
            worst = max(worst,correction.max())
            q[ids,0] += .0012*sign*correction
        if worst<.015:
            break
        key.data.foreach_set('co',q.ravel())
        suit.data.update()
    for side,_ in SIDES:
        rig.pose.bones[side+'UpperLeg'].matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()


def sculpt_gloves(suit):
    """Move all keys together so changing an unrelated key keeps the new basis."""
    if suit.get('handSculpt'):
        return
    pads = bpy.data.objects['Paw pads']
    for obj in (suit,pads):
        mesh = obj.data
        xyz = np.empty((len(mesh.vertices),3),dtype='f')
        basis = mesh.shape_keys.reference_key.data if mesh.shape_keys else mesh.vertices
        basis.foreach_get('co',xyz.ravel())
        mm = xyz[:,[0,2,1]]*[1000,1000,-1000]
        offset = glove.sculpt(mm,obj==pads)[:,[0,2,1]]*[.001,-.001,.001]
        if mesh.shape_keys:
            for block in mesh.shape_keys.key_blocks:
                data = np.empty_like(xyz)
                block.data.foreach_get('co',data.ravel())
                data += offset
                block.data.foreach_set('co',data.ravel())
        xyz += offset
        mesh.vertices.foreach_set('co',xyz.ravel())
        mesh.update()
    for side,_ in SIDES:
        for digit in ('Index','Middle','Ring','Little'):
            mid,tip = [pads.vertex_groups[side+digit+k] for k in ('Intermediate','Distal')]
            rows = [v.index for v in pads.data.vertices
                    if any(g.group in (mid.index,tip.index) and g.weight>0 for g in v.groups)]
            mid.remove(rows)
            tip.add(rows,1.,'REPLACE')
    suit['handSculpt'] = 1


def pressure_driver(keys,side):
    from axillary import compression
    key = keys.key_blocks[side+'AxillaPress']
    key.driver_remove('value')
    driver = key.driver_add('value').driver
    for symbol,suffix in [('p','AxillaCompression'),('r','Reach'),('t','Turn')]:
        variable(driver,symbol,keys,side+suffix)
    driver.expression = (f'min(1,(1-p)/{1-compression(1.36):.6f})'
                         '*(1-smoothstep(0,.055,abs(r+.093)))*(1-smoothstep(0,.14,abs(t)))')


def apply(path, hands_only=False, axilla_only=False):
    avatar = Rig(path)
    if not hands_only and avatar.mesh['extras'].get('shoulderFit'):
        raise ValueError('Use the pre-fit softbody bake for the Blender cage, before shoulder_fit.py.')
    suit = bpy.data.objects['Suit']
    rig = suit.parent
    keys = suit.data.shape_keys
    fitted = hands_only or axilla_only
    if hands_only and axilla_only:
        raise ValueError('Choose one region to update.')
    if ('leftUpperArmTwist' in rig.data.bones) != fitted:
        raise ValueError('Use --hands-only or --axilla-only on a fitted cage, neither on a fresh export.')
    if axilla_only and 'leftAxillaCompression' not in keys:
        raise ValueError('The pressure field requires the paired axillary drivers.')
    if not avatar.mesh['extras'].get('handSculpt'):
        raise ValueError('Bake the VRM glove first with softbody.py.')
    if not axilla_only:
        sculpt_gloves(suit)
    xyz = np.empty((len(suit.data.vertices),3),dtype='f')
    keys.reference_key.data.foreach_get('co',xyz.ravel())
    local_mm = xyz[:,[0,2,1]]*[1000,1000,-1000]
    if not fitted:
        install_twists(suit,rig,local_mm)
    # Resample only the local offsets. Leave the cage, seams, UVs and
    # Catmull-Clark modifier intact for subsequent sculpting.
    distance, indices = cKDTree(avatar.rest).query(local_mm,k=5)
    # A Euclidean query alone blends opposite sides of the inner thigh.
    for sign in (1,-1):
        a = (local_mm[:,0]*sign>0)&(abs(local_mm[:,0])<55)&(local_mm[:,1]<858)
        ids = np.flatnonzero(avatar.rest[:,0]*sign>0)
        distance[a],near = cKDTree(avatar.rest[ids]).query(local_mm[a],k=5)
        indices[a] = ids[near]
    w = 1/np.maximum(.4,distance)**2
    w /= w.sum(1,keepdims=True)
    def transfer(name):
        key = keys.key_blocks.get(name) or suit.shape_key_add(name=name,from_mix=False)
        delta = np.einsum('ij,ijk->ik',w,avatar.keys[name][indices])
        # The cage already has a tighter resting axilla than the export.
        if name.endswith('ArmContact'):
            delta *= .46
        # Subdivision brings the inner sleeve closer under compression.
        if name.endswith('AxillaPress'):
            delta *= .36
        # Subdivision attenuates the short shear across the upper fold.
        if name.endswith('AxillaFold'):
            delta[:,0] += 2.5*fold_shear(local_mm,1 if name.startswith('left') else -1)
        if name == 'ThighContact':
            delta[:,0] *= 1.10
        result = xyz+delta[:,[0,2,1]]*[.001,-.001,.001]
        key.data.foreach_set('co',result.astype('f').ravel())
        return key
    if axilla_only:
        for side,_ in SIDES:
            key = transfer(side+'ArmContact')
            curve = keys.animation_data.drivers.find(key.path_from_id('value'))
            curve.driver.expression = CONTACT_EXPRESSION
            transfer(side+'AxillaPress')
            pressure_driver(keys,side)
        suit.data.update()
        bpy.context.view_layer.update()
        return
    if hands_only:
        for side,sign in SIDES:
            for digit in ('Index','Middle','Ring','Little','Thumb'):
                key = transfer(side+digit+'Curl')
                if digit!='Thumb':
                    curve = keys.animation_data.drivers.find(key.path_from_id('value'))
                    curve.driver.expression = curl_expression(sign)
        suit.data.update()
        bpy.context.view_layer.update()
        return
    transfer('ArmContours').value=1.
    for side,sign in SIDES:
        for suffix in ['ArmRaise',*PROFILES]+['ElbowPress'+str(d) for d in PRESS]+['Sleeve'+n for n in POSES]:
            transfer(side+suffix)
        drive(keys,rig,side,sign)
    for name in avatar.keys:
        if name not in keys.key_blocks:
            transfer(name)
    sync_skin(avatar,suit,local_mm,indices,w)
    garment_drivers(keys,rig)
    for side,_ in SIDES:
        pressure_driver(keys,side)
    fit_contact(suit,local_mm)
    fit_thigh_contact(suit,local_mm)
    suit.active_shape_key_index=0
    bpy.context.view_layer.objects.active = suit
    bpy.context.view_layer.update()


if __name__=='__main__':
    vrm,output,*options = sys.argv[sys.argv.index('--')+1:]
    apply(Path(vrm),'--hands-only' in options,'--axilla-only' in options)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(output).resolve()),compress=False)
