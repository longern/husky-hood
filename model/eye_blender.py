"""Apply the four S18 prints to the existing Blender eye mesh, keeping the hood intact.

blender -b docs/Husky-S18.blend --python-exit-code 1 -P model/eye_blender.py -- build/S18-PVC.blend
"""
from pathlib import Path
import json
import struct
import sys

import bpy
import numpy as np

DOCS = Path(__file__).resolve().parents[1] / 'docs'
STYLES = ('Color', '01 亲和', '02 清朗', '03 锐利')
CONTROL = '眼片印花'


def prints(eye):
    raw = (DOCS / 'Husky-EyeMesh-S18.glb').read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    gltf = json.loads(raw[20:20+size])
    sheet, = gltf['meshes']
    prim = sheet['primitives'][0]
    def read(index, dtype, n):
        acc = gltf['accessors'][index]
        view = gltf['bufferViews'][acc['bufferView']]
        offset = 28 + size + view.get('byteOffset', 0) + acc.get('byteOffset', 0)
        return np.frombuffer(raw, dtype, acc['count']*n, offset).reshape(-1, n)

    v = read(prim['attributes']['POSITION'], '<f4', 3)
    # Convert glTF Y-up into Blender Z-up before comparing point order.
    v = np.ascontiguousarray(v[:, [0, 2, 1]] * np.array([1, -1, 1], dtype='f'))
    coords = np.empty_like(v)
    eye.data.vertices.foreach_get('co', coords.ravel())
    if not np.allclose(v, coords, atol=1e-7, rtol=0):
        raise ValueError('Expected the original S18 sheet vertex order')
    count = sheet['extras']['frontVerticesPerEye']
    rgba = read(prim['attributes']['COLOR_0'], 'u1', 4).copy()
    blocks = np.fromfile(DOCS / 'Eye-Prints-S18.bin', dtype='u1').reshape(3, 2, count, 3)
    for i, name in enumerate(STYLES):
        if i:
            for side, start in enumerate((0, len(v)//2)):
                rgba[start:start+count, :3] = blocks[i-1, side]
        yield name, rgba.astype(np.float32) / 255


def update(eye):
    frame = bpy.data.objects.get('WarmWhiteFrame')
    if frame:
        mesh, mat = frame.data, frame.active_material
        bpy.data.objects.remove(frame, do_unlink=True)
        if not mesh.users:
            bpy.data.meshes.remove(mesh)
        if not mat.users:
            bpy.data.materials.remove(mat)
    eye['Sizing'] = 'Single sheet per eye. Separate mounting support required.'
    eye['variant'] = 'S18 single sheet'
    eye[CONTROL] = 0
    eye.id_properties_ui(CONTROL).update(min=0, max=3, default=0,
        description='0 原版　1 亲和　2 清朗　3 锐利')
    tree = eye.active_material.node_tree
    shader = tree.nodes.get('Principled BSDF')
    attrs = eye.data.color_attributes
    for node in list(tree.nodes):
        if node.name.startswith('PVC ') or node.name == 'Color Attribute':
            if node.type == 'MIX_RGB':
                node.inputs[0].driver_remove('default_value')
            tree.nodes.remove(node)
    for i, (name, rgba) in enumerate(prints(eye)):
        attr = attrs.get(name) or attrs.new(name=name, type='FLOAT_COLOR', domain='POINT')
        attr.data.foreach_set('color', rgba.ravel())
        node = tree.nodes.new('ShaderNodeVertexColor')
        node.name = 'PVC ' + name
        node.label = '原版' if i == 0 else name
        node.layer_name = name
        node.location = (-1120, 400-215*i)
        if not i:
            color = node.outputs['Color']
            continue
        mix = tree.nodes.new('ShaderNodeMixRGB')
        mix.name = 'PVC Select ' + str(i)
        mix.location = (-1090 + 215*i, 490-165*i)
        tree.links.new(color, mix.inputs[1])
        tree.links.new(node.outputs['Color'], mix.inputs[2])
        driver = mix.inputs[0].driver_add('default_value').driver
        control = driver.variables.new()
        control.name = 'style'
        control.targets[0].id = eye
        control.targets[0].data_path = f'["{CONTROL}"]'
        driver.expression = f'1.0 if style == {i} else 0.0'
        color = mix.outputs[0]
    tree.links.new(color, shader.inputs['Base Color'])
    attrs.active_color = attrs['Color']
    note = bpy.data.texts['S18 - READ ME']
    content = note.as_string().replace('眼网和软框成对使用，', '每眼一片冲孔 PVC，')
    content = content.replace('眼网、软框和假人', '眼片和假人').replace(
        '软框仅有约 0.03 mm 的局部配合间隙，需用实物打样确定公差。',
        '暖白眼周、眼线和虹膜同片印制。眼片周边有约 0.6–1.3 mm 空隙，需另做内侧固定。')
    if CONTROL not in content:
        content = content.replace('查看与渲染', '选中 EyeMesh，在自定义属性中切换「眼片印花」。0 原版、1 亲和、2 清朗、3 锐利。用材质预览或渲染查看。\n\n查看与渲染')
    note.from_string(content)
    eye.update_tag()
    bpy.context.view_layer.update()


def verify(eye):
    assert bpy.data.objects.get('WarmWhiteFrame') is None
    assert len(bpy.data.objects['S18   |   Hood   -   15 Shape Keys'].data.shape_keys.key_blocks) == 16
    tree = eye.active_material.node_tree
    for i, (name, rgba) in enumerate(prints(eye)):
        actual = np.empty_like(rgba)
        eye.data.color_attributes[name].data.foreach_get('color', actual.ravel())
        np.testing.assert_allclose(actual, rgba, atol=1e-6)
        eye[CONTROL] = i
        eye.update_tag()
        bpy.context.view_layer.update()
        weights = [tree.nodes[f'PVC Select {j}'].inputs[0].default_value for j in (1, 2, 3)]
        print('Verified', name, weights)
        assert weights == [int(i == j) for j in (1, 2, 3)]
    eye[CONTROL] = 0
    eye.update_tag()
    bpy.context.view_layer.update()


if __name__ == '__main__':
    target = sys.argv[sys.argv.index('--') + 1]
    obj = bpy.data.objects['EyeMesh']
    if target != '--check':
        update(obj)
    verify(obj)
    if target != '--check':
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(target).resolve()), compress=False)
