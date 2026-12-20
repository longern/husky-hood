"""Editable controls for the same motions that ship as VRM expressions."""
import bpy
import numpy as np
from mathutils import Vector
from jaw import ANGLE, BACK_MM, FIT, SAMPLES, rotation


def drive(rig, curve, expression):
    driver = curve.driver
    control = driver.variables.new()
    control.name = 'u'
    control.type = 'SINGLE_PROP'
    control.targets[0].id = rig
    control.targets[0].data_path = '["jawOpen"]'
    driver.expression = expression


def read_points(data):
    points = np.empty((len(data), 3), dtype='f')
    data.foreach_get('co', points.ravel())
    return points.astype(float)


def setup(rig, objects):
    # glTF vertices are in metres, Y up, with the fitted avatar posture.
    x, y, z = objects['Lower teeth']['jawHinge']
    del objects['Lower teeth']['jawHinge']
    pivot = np.array([x, -z, y])
    corner = np.array([.04187 * FIT[0], -z - BACK_MM * .001, y])
    tongue = objects['Tongue']
    points = read_points(tongue.data.vertices)
    base, tip = np.quantile(points[:, 1], [.96, .04])
    joints = np.linspace(base, tip, 4)
    chain = ['TongueRoot', 'TongueMid', 'TongueTip']
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    bones = rig.data.edit_bones

    def control(name, parent, start, end):
        bone = bones.new(name)
        bone.parent = bones[parent]
        bone.head, bone.tail = start, end
        bone.align_roll(Vector((0, 0, -1)))

    control('Jaw', 'head', pivot, pivot + [0, -.056, 0])
    for i, name in enumerate(chain):
        control(name, 'Jaw' if i == 0 else chain[i-1],
                (0, joints[i], 1.573), (0, joints[i+1], 1.573))
    corners = {}
    for suffix, sign in [('L', 1), ('R', -1)]:
        p = corner * [sign, 1, 1]
        name = 'LipCorner.' + suffix
        corners[name] = p
        control(name, 'head', p, p + [0, -.012, 0])
    bpy.ops.object.mode_set(mode='OBJECT')
    rig['jawOpen'] = 0.
    rig.id_properties_ui('jawOpen').update(min=0., max=1., description='Closed to full gape')
    jaw = rig.pose.bones['Jaw']
    jaw.rotation_mode = 'XYZ'
    jaw.lock_location = jaw.lock_scale = (True, True, True)
    jaw.lock_rotation = (False, True, True)
    assert jaw.bone.matrix_local[0][0] > .9999
    drive(rig, jaw.driver_add('rotation_euler', 0), f'u*{ANGLE}')

    # Teeth and gingiva follow the rigid mandible, without a second
    # deformation from the transport keys used by external VRM players.
    for name in ['Lower teeth', 'Lower gums']:
        obj = objects[name]
        obj.shape_key_clear()
        obj.vertex_groups['head'].name = 'Jaw'

    # Corrective shapes are applied before the armature in Blender.
    # Remove the jaw rotation from each tongue sample and distribute
    # the remaining pose across the three editable segments.
    tongue.vertex_groups.remove(tongue.vertex_groups['head'])
    centres = .5 * (joints[:-1] + joints[1:])
    index = np.clip((points[:, 1]-centres[0])/(centres[1]-centres[0]), 0, 2)
    for i, name in enumerate(chain):
        group = tongue.vertex_groups.new(name=name)
        w = np.maximum(0., 1.-abs(index-i))
        w = w*w*(3.-2.*w)
        for j in np.flatnonzero(w):
            group.add([int(j)], float(w[j]), 'REPLACE')
    for name in ['Hood', 'Mouth', 'Tongue']:
        obj = objects[name]
        assert np.allclose(obj.matrix_world, rig.matrix_world, atol=1e-6)
        for key, t in SAMPLES.items():
            block = obj.data.shape_keys.key_blocks[key]
            if obj == tongue:
                local = (read_points(block.data)-pivot) @ rotation(t) + pivot
                block.data.foreach_set('co', local.astype('f').ravel())
            drive(rig, block.driver_add('value'), f'max(0,1-abs(4*u-{int(t*4)}))')
        if obj == tongue:
            continue
        # Use exactly the same falloff on the cut edge and on the
        # lining, so artist offsets cannot pull their shared rim apart.
        points = read_points(obj.data.vertices)
        head = obj.vertex_groups['head']
        for bone, p in corners.items():
            group = obj.vertex_groups.new(name=bone)
            d = np.linalg.norm((points-p)/[.023, .030, .019], axis=1)
            w = .84 * np.maximum(0., 1.-d*d)**3
            for j in np.flatnonzero(w > 1e-5):
                j = int(j)
                value = head.weight(j) * w[j]
                group.add([j], value, 'REPLACE')
                head.add([j], value, 'SUBTRACT')
    tongue_controls(rig, tongue)
    bpy.context.view_layer.update()


def tongue_controls(rig, obj):
    """Pre-compensate the mandible just as for the jaw sample keys."""
    from tongue import shapes
    rest = read_points(obj.data.vertices)
    opened = read_points(obj.data.shape_keys.key_blocks['open'].data)
    # 'open' has already been transformed into the local Jaw frame.
    pivot = np.array(rig.data.bones['Jaw'].head_local)
    opened = (opened-pivot) @ rotation(1).T+pivot
    def avatar(coords):
        return coords[:, [0, 2, 1]]*[1000, 1000, -1000]

    for name, low in [('tongueOut', 0.), ('tongueSide', -1.), ('tongueHeight', -1.), ('tongueCurl', -1.)]:
        rig[name] = 0.
        rig.id_properties_ui(name).update(min=low, max=1.)
    # Side and height are independent. Allow downward flexion only
    # once the crest has cleared the lower incisors.
    expressions = {'tongueLift':'min(3*t,1.5*(1-t))', 'tongueOut':'max(0,1.5*t-.5)',
                   'tongueLeft':'max(0,1.5*t-.5)*max(0,s)',
                   'tongueRight':'max(0,1.5*t-.5)*max(0,-s)',
                   'tongueUp':'max(0,h)*(max(0,1.5*t-.5)+.14*min(3*t,1.5*(1-t)))',
                   'tongueDown':'max(0,-h)*(max(0,1.5*t-.5)**2+.12*min(3*t,1.5*(1-t))*min(1,max(0,10*t-2.333333)))',
                   'tongueCurlUp':'max(0,c)*max(0,1.5*t-.5)**2',
                   'tongueCurlDown':'max(0,-c)*max(0,1.5*t-.5)**2'}
    for name, delta in shapes(avatar(rest), avatar(opened)).items():
        block = obj.shape_key_add(name=name, from_mix=False)
        local = rest + (delta[:, [0, 2, 1]]*[.001, -.001, .001]) @ rotation(1)
        block.data.foreach_set('co', local.astype('f').ravel())
        driver = block.driver_add('value').driver
        for k, prop in [('u','jawOpen'), ('t','tongueOut'), ('s','tongueSide'), ('h','tongueHeight'), ('c','tongueCurl')]:
            ctrl = driver.variables.new()
            ctrl.name, ctrl.type = k, 'SINGLE_PROP'
            ctrl.targets[0].id = rig
            ctrl.targets[0].data_path = '["' + prop + '"]'
        driver.expression = '(' + expressions[name] + ')*min(1,max(0,(u-.85)/.1))'
