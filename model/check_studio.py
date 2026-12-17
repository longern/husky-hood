"""Compare the printed shell to an original S11 project, with both toggle states.

blender -b --python-exit-code 1 -P model/check_studio.py -- /path/to/original.blend
"""
from hashlib import sha256
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import bpy
import numpy as np


def load(path):
    bpy.ops.wm.open_mainfile(filepath=str(path.resolve()))
    bpy.ops.object.select_all(action="DESELECT")
    obj = next(o for o in bpy.context.scene.objects if "Hood   -" in o.name)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    return obj


def print_state(obj, folder):
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    mesh = obj.evaluated_get(depsgraph).data
    keys = tuple(key.name for key in obj.data.shape_keys.key_blocks)
    assert len(keys) in (54, 55)
    buf = np.empty(len(mesh.vertices)*3, dtype=np.float32)
    geometry = sha256()
    for attr in ("co", "normal"):
        mesh.vertices.foreach_get(attr, buf)
        geometry.update(buf)
    path = Path(folder) / "hood.stl"
    bpy.ops.wm.stl_export(filepath=str(path), check_existing=False, export_selected_objects=True,
                          apply_modifiers=True, global_scale=1000, ascii_format=False)
    data = path.read_bytes()
    count = int.from_bytes(data[80:84], "little")
    assert len(data) == 84 + count*50 and count > 0
    digest = sha256(data[80:]).hexdigest()
    print("S11", len(mesh.vertices), "vertices,", count, "triangles, STL data SHA256", digest)
    return keys, geometry.hexdigest(), digest


with TemporaryDirectory() as tmp:
    original = load(Path(sys.argv[sys.argv.index("--")+1]))
    expected = print_state(original, tmp)
    docs = Path(__file__).resolve().parents[1] / "docs"
    hood = load(docs / "Husky-S11.blend")
    hem = hood.data.shape_keys.key_blocks["54  Clean cut hem"]
    assert hem.value == 1
    # The hem is a real change to the print. At zero, the former shell must
    # be byte-identical, including its evaluated normals and triangle order.
    hem.value = 0
    keys, geometry, stl = print_state(hood, tmp)
    assert (keys[:-1], geometry, stl) == expected
    hem.value = 1
    expected = print_state(hood, tmp)
    assert expected[2] != stl
    assert hood["乳胶微纹理"]
    photo = bpy.data.scenes["S11   |   Studio"]
    assert photo.objects[hood.name] == hood
    assert photo.camera.name == "Studio   |   Front"
    assert "Studio sweep  ·  render only" not in bpy.context.scene.objects
    image = bpy.data.images["Latex-grain.png"]
    assert image.packed_file.data == (docs / image.name).read_bytes()
    tree = hood.active_material.node_tree
    assert not tree.nodes["Material Output"].inputs["Displacement"].is_linked
    assert tree.nodes["Principled BSDF"].inputs["Normal"].is_linked
    for enabled in (True, False):
        hood["乳胶微纹理"] = enabled
        hood.update_tag()
        bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        group = hood.active_material.evaluated_get(graph).node_tree.nodes["S11 · Latex micro-normal"]
        strength = group.inputs["Enabled"].default_value
        print("Micro-normal", enabled, "driver", strength)
        assert strength == float(enabled)
        assert print_state(hood, tmp) == expected
    print("PASS: key 54 at zero restores the original. Micro-normal on/off gives identical new STL data.")
