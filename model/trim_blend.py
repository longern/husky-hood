"""Apply the S11 hem delta and rear graphite to the original studio project.

blender -b original-S11.blend --python-exit-code 1 -P model/trim_blend.py
"""
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
KEY = "54  Clean cut hem"
hood = bpy.context.active_object
assert hood.name.startswith("S11") and len(hood.data.shape_keys.key_blocks) == 54
carrier = bpy.data.objects["K   |   Detail and paint  ·  keep hidden"]
update = np.load(ROOT / "build" / "hem.npz")


def snapshot(obj):
    bpy.context.view_layer.update()
    m = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    points = np.empty(len(m.vertices)*3, np.float32)
    rgba = np.empty(len(m.vertices)*4, np.float32)
    m.vertices.foreach_get("co", points)
    m.color_attributes["Color"].data.foreach_get("color", rgba)
    return points.reshape(-1, 3), rgba.reshape(-1, 4)


def paint(obj, colors):
    field = obj.data.color_attributes["Color"]
    assert len(field.data) == len(colors)
    field.data.foreach_set("color", (colors.astype(np.float32)/255).ravel())
    obj.data.update()


original, _ = snapshot(hood)
offset = update["v"][:, [0, 2, 1]] * [.001, -.001, .001]
control = hood.shape_key_add(name=KEY, from_mix=False)
control.value = 1
hood.name = "S11   |   Hood   -   54 Shape Keys"
hood.active_shape_key_index = 54
hood["Default values"] += " / 1.00"
hood["Editing"] = "54 Clean cut hem controls the rim. Edit Color on the hidden Detail and paint mesh."

# Use the existing indexed displacement carrier, keeping the editable cage
# and all 53 original controls untouched. A value of zero restores the roll.
detail = carrier.shape_key_add(name="Clean cut hem", from_mix=False)
detail.relative_key = carrier.data.shape_keys.key_blocks["Local offsets | origin"]
detail.data.foreach_set("co", offset.astype(np.float32).ravel())
driver = detail.driver_add("value").driver
driver.type = "AVERAGE"
var = driver.variables.new()
var.type = "SINGLE_PROP"
target = var.targets[0]
target.id_type = "KEY"
target.id = hood.data.shape_keys
target.data_path = control.path_from_id("value")
paint(carrier, update["c"])

for name in ("Zipper tape", "Zipper teeth", "Zipper slider"):
    obj = bpy.data.objects[name]
    before, _ = snapshot(obj)
    paint(obj, update[name])
    after, rgb = snapshot(obj)
    assert np.array_equal(before, after)
    assert np.allclose(rgb, update[name]/255, atol=1e-6)

for value in (0., .5, 1.):
    control.value = value
    now, rgba = snapshot(hood)
    error = np.max(np.abs(now-original-offset*value))*1000
    print("Hem control", value, "max coordinate error in mm", error)
    assert error < .0005 and np.allclose(rgba, update["c"]/255, atol=1e-6)

readme = bpy.data.texts["K - READ ME"]
readme.from_string("""S11　平切下摆
54  Clean cut hem　默认 1 为平切下摆，0 可还原卷边。后颈和拉链底端保持深灰色。
此形态键改变打印轮廓，和仅改变着色的「乳胶微纹理」开关相互独立。

""" + readme.as_string())
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "docs" / "Husky-S11.blend"), compress=True)
