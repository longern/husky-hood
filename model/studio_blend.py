"""Update the editable S11 material and lights without remeshing the hood.

blender -b docs/Husky-S11.blend --python-exit-code 1 -P model/studio_blend.py
"""
from pathlib import Path
from math import cos, pi, sin

import bpy
from mathutils import Vector

DOCS = Path(__file__).resolve().parents[1] / "docs"
TOGGLE = "乳胶微纹理"
GROUP = "S11 · Latex micro-normal"
IMAGE = "Latex-grain.png"


def connect(tree, node, key, source):
    if isinstance(source, bpy.types.NodeSocket):
        tree.links.new(source, node.inputs[key])
    else:
        node.inputs[key].default_value = source


def normal_group(image):
    """Match latex.js in object space. Three (x,y,z) is Blender (x,z,-y)."""
    tree = bpy.data.node_groups.new(GROUP, "ShaderNodeTree")
    for name, kind, direction in [
        ("Enabled", "Float", "INPUT"), ("Paint", "Color", "INPUT"),
        ("Roughness", "Float", "INPUT"), ("Normal", "Vector", "OUTPUT"),
        ("Roughness", "Float", "OUTPUT")
    ]:
        socket = tree.interface.new_socket(name=name, in_out=direction, socket_type="NodeSocket"+kind)
        if kind == "Float":
            socket.min_value, socket.max_value = 0.0, 1.0

    def node(kind, x, y, label=""):
        item = tree.nodes.new(kind)
        item.location = (x, y)
        item.label = label
        return item

    def op(kind, x, y, *sources, vector=False):
        n = node("ShaderNodeVectorMath" if vector else "ShaderNodeMath", x, y)
        n.operation = kind
        for i, source in enumerate(sources):
            connect(tree, n, "Scale" if kind == "SCALE" and i == 1 else i, source)
        n.hide = True
        return n.outputs["Value" if kind == "DOT_PRODUCT" else 0]

    def vec(kind, x, y, *sources):
        return op(kind, x, y, *sources, vector=True)

    def separate(s, x, y):
        n = node("ShaderNodeSeparateXYZ", x, y)
        connect(tree, n, 0, s)
        return n.outputs

    def combine(x, y, *channels):
        n = node("ShaderNodeCombineXYZ", x, y)
        for i, c in enumerate(channels):
            connect(tree, n, i, c)
        return n.outputs[0]

    def transform(s, x, y, start, end):
        n = node("ShaderNodeVectorTransform", x, y)
        n.vector_type = "NORMAL"
        n.convert_from, n.convert_to = start, end
        connect(tree, n, 0, s)
        return n.outputs[0]

    def fade(s, x, y, lo, hi):
        n = node("ShaderNodeMapRange", x, y)
        n.interpolation_type = "SMOOTHSTEP"
        for i, c in enumerate([s, lo, hi]):
            connect(tree, n, i, c)
        return n.outputs[0]

    inputs = node("NodeGroupInput", -1270, -890)
    out = node("NodeGroupOutput", 1780, 260)
    pos = node("ShaderNodeTexCoord", -2260, 580).outputs["Object"]
    gl = vec("MULTIPLY", -2050, 560, pos, (1, -1, 1))
    x, z, y = separate(vec("SCALE", -1850, 550, gl, 1/.048), -1630, 540)
    geom = node("ShaderNodeNewGeometry", -2260, 960)
    n = transform(geom.outputs["Normal"], -2050, 970, "WORLD", "OBJECT")
    n2 = vec("MULTIPLY", -1850, 960, n, n)
    n4 = vec("MULTIPLY", -1640, 960, n2, n2)
    total = vec("DOT_PRODUCT", -1410, 895, n4, (1, 1, 1))
    weights = separate(vec("DIVIDE", -1180, 960, n4, total), -920, 980)
    slopes = []
    # XYZ weights use Blender axes. Convert gradients back to Blender at the end.
    for axis, (u, v, row) in enumerate(((y, z, 620), (x, y, 150), (z, x, -320))):
        uv = combine(-1380, row, u, v)
        tex = node("ShaderNodeTexImage", -1160, row, "48 mm  ·  " + "YZ XZ XY".split()[axis])
        tex.image = image
        tex.extension = "REPEAT"
        tex.interpolation = "Linear"
        connect(tree, tex, "Vector", uv)
        signed = vec("SUBTRACT", -850, row, tex.outputs["Color"], (.5, .5, .5))
        a, b, height = separate(signed, -640, row)
        # RGB decodes to (du, dv, 1) after division by the blue component.
        packed = combine(-420, row, *((0, a, b), (a, 0, b), (b, a, 0))[axis])
        scale = op("DIVIDE", -420, row-190, weights[axis], op("MAXIMUM", -630, row-190, height, .125))
        slopes.append(vec("SCALE", -210, row, packed, scale))
    grad = vec("ADD", 220, 380, vec("ADD", 5, 475, *slopes[:2]), slopes[2])
    grad = vec("MULTIPLY", 440, 380, grad, (1, -1, 1))
    dot = vec("DOT_PRODUCT", 650, 470, grad, n)
    tangent = vec("SUBTRACT", 1040, 390, grad, vec("SCALE", 840, 470, n, dot))

    red = separate(inputs.outputs["Paint"], -1020, -890)[0]
    dark = fade(red, -780, -890, .38, .08)
    tip = fade(separate(gl, -1470, -575)[1], -780, -510, .161, .176)
    nose = op("MULTIPLY", -520, -640, dark, tip)
    strength = op("MULTIPLY_ADD", -300, -640, nose, .46, .20)
    strength = op("MULTIPLY", -40, -640, strength, inputs.outputs["Enabled"])
    detail = vec("SCALE", 1050, 130, tangent, strength)
    shading = vec("ADD", 1260, 260, n, detail)
    connect(tree, out, "Normal", transform(shading, 1470, 260, "OBJECT", "WORLD"))
    gloss = op("MULTIPLY_ADD", -290, -950, nose, -.115, 1)
    connect(tree, out, "Roughness", op("MULTIPLY", 30, -950, inputs.outputs["Roughness"], gloss))
    return tree


def material(hood):
    tree = hood.active_material.node_tree
    shader = tree.nodes.get("Principled BSDF")
    assert not tree.nodes["Material Output"].inputs["Displacement"].is_linked
    if GROUP in tree.nodes:
        tree.nodes.remove(tree.nodes[GROUP])
        bpy.data.node_groups.remove(bpy.data.node_groups[GROUP])
    image = bpy.data.images.get(IMAGE)
    if image and image.users == 0:
        bpy.data.images.remove(image)
    image = bpy.data.images.load(str(DOCS / IMAGE))
    image.colorspace_settings.name = "Non-Color"
    image.pack()
    image.filepath_raw = "//" + IMAGE
    detail = tree.nodes.new("ShaderNodeGroup")
    detail.name = GROUP
    detail.label = "乳胶微纹理  ·  Shading only"
    detail.node_tree = normal_group(image)
    detail.location, detail.width = (-325, 15), 255
    attr = tree.nodes["Attribute"]
    attr.location = (-610, 260)
    connect(tree, detail, "Paint", attr.outputs["Color"])
    connect(tree, detail, "Roughness", .35)
    connect(tree, shader, "Normal", detail.outputs["Normal"])
    connect(tree, shader, "Roughness", detail.outputs["Roughness"])
    connect(tree, shader, "Specular IOR Level", .34)
    hood[TOGGLE] = True
    hood.id_properties_ui(TOGGLE).update(default=True, description="仅影响乳胶反光。STL 打印表面始终平滑。")
    enabled = detail.inputs["Enabled"]
    enabled.default_value = 1
    driver = enabled.driver_add("default_value").driver
    driver.type = "AVERAGE"
    var = driver.variables.new()
    var.type = "SINGLE_PROP"
    var.targets[0].id = hood
    var.targets[0].data_path = '["' + TOGGLE + '"]'


def studio(scene):
    def box(name, xyz, width, height, energy, rgb):
        light = scene.objects.get(name)
        if light is None:
            light = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
            scene.objects["01  Key"].users_collection[0].objects.link(light)
            bpy.context.view_layer.update()
            light.hide_set(True)
        light.data.shape = "RECTANGLE"
        light.data.size, light.data.size_y = width, height
        light.data.energy, light.data.color = energy, rgb
        light.location = xyz
        light.rotation_euler = (Vector((0, -.03, .17))-light.location).to_track_quat("-Z", "Y").to_euler()

    box("01  Key", (-.42, -.79, .75), .75, .84, 11.8, (1, .86, .73))
    box("02  Fill", (.66, -.86, .29), .96, .94, 4.3, (1, .85, .74))
    box("03  Rim", (.24, .57, .32), .15, .53, 1.14, (.88, .92, 1))
    box("04  Strip", (-.80, .41, .54), .20, .85, 15, (.94, .95, 1))
    # Flag the rear strip off the paper. Only the bust should catch this light.
    receivers = scene.objects["03  Rim"].light_linking
    if receivers.receiver_collection is None:
        targets = bpy.data.collections.new("S11   |   Rim receivers")
        for obj in scene.objects:
            if obj.type == "MESH" and not obj.hide_render:
                targets.objects.link(obj)
        receivers.receiver_collection = targets
    scene.world.node_tree.nodes["Math"].inputs[1].default_value = .072
    scene.world.node_tree.nodes["Math"].inputs[2].default_value = .155
    scene.cycles.samples = 256
    scene.cycles.use_denoising = False
    scene.cycles.sample_clamp_indirect = 3
    scene.cycles.blur_glossy = 1
    scene.camera = scene.objects["K   |   000°"]
    scene.render.filepath = "//S11-preview.png"
    head = scene.objects["AM-056   |   560 mm"]
    skin = head.active_material.node_tree.nodes["Principled BSDF"]
    skin.inputs["Roughness"].default_value = .46


def photo_scene(edit):
    """The sweep exists only in a second scene. All model objects are linked."""
    name = "S11   |   Studio"
    if name in bpy.data.scenes:
        return
    bpy.ops.scene.new(type="LINK_COPY")
    photo = bpy.context.scene
    photo.name = name
    photo.render.filepath = "//S11-studio.png"
    photo.render.resolution_x, photo.render.resolution_y = 1440, 1584
    camera = edit.camera.copy()
    camera.name = "Studio   |   Front"
    photo.collection.objects.link(camera)
    camera.location.z += .026
    camera.rotation_euler = (Vector((0, 0, .167))-camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.hide_set(True)
    photo.camera = camera
    profile = [(-1.5, -.00002)]
    for i in range(49):
        a = pi*i/96
        profile.append((.70+.35*sin(a), .34998-.35*cos(a)))
    profile.append((1.05, 1.75))
    verts = [(x, y, z) for y, z in profile for x in (-2, 2)]
    quads = [(i, i+1, i+3, i+2) for i in range(0, len(verts)-2, 2)]
    mesh = bpy.data.meshes.new("Studio sweep")
    mesh.from_pydata(verts, [], quads)
    mesh.update()
    for face in mesh.polygons:
        face.use_smooth = True
    sweep = bpy.data.objects.new("Studio sweep  ·  render only", mesh)
    photo.collection.objects.link(sweep)
    sweep.hide_select = True
    paper = bpy.data.materials.new("Neutral grey paper")
    paper.use_nodes = True
    bsdf = paper.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (.18, .182, .202, 1)
    bsdf.inputs["Roughness"].default_value = .88
    mesh.materials.append(paper)
    bpy.context.window.scene = edit
    assert sweep.name not in edit.objects


def main():
    scene = bpy.context.scene
    hood = next(o for o in scene.objects if "Hood   -" in o.name)
    material(hood)
    studio(scene)
    photo_scene(scene)
    text = bpy.data.texts["K - READ ME"]
    if not text.as_string().startswith("S11 STUDIO"):
        text.from_string("""S11 STUDIO
在材质预览或渲染模式查看。选中 Hood，在对象属性 → 自定义属性切换「乳胶微纹理」。
右上角场景菜单选 S11 | Studio，按 F12 渲染灰色背景棚拍。两场景共用同一个头套。
贴图已打包。它只影响着色，开关均不改变 STL、壳厚、眼孔或形态键。
打印时按需仅导出选中的头套，避免同时导出假人与配件。
Select Hood → Object Properties → Custom Properties → 乳胶微纹理.
Packed shading normals only. They never displace the STL surface.

""" + text.as_string())
    bpy.context.view_layer.update()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(DOCS / "Husky-S11.blend"), compress=True)


if __name__ == "__main__":
    main()
