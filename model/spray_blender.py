"""Copy S18 shell pigments into the Blender detail carrier, preserving the lip shader."""
from pathlib import Path
import sys

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from zipper_preview import shell


def values(items, key, columns, dtype='f'):
    data = np.empty((len(items), columns), dtype)
    items.foreach_get(key, data.ravel())
    return data


def surface(hood):
    bpy.context.view_layer.update()
    mesh = hood.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    return (values(mesh.vertices, 'co', 3),
            values(mesh.color_attributes['Color'].data, 'color', 4))


def sync(target):
    hood = bpy.data.objects['S18   |   Hood   -   15 Shape Keys']
    carrier = bpy.data.objects['K   |   Detail and paint  ·  keep hidden'].data
    lips = bpy.data.objects['S17   |   Lip offsets  ·  keep hidden'].data
    v, _, rgba, _ = shell()
    color = rgba.astype('f') / 255
    before, current = surface(hood)
    assert len(hood.data.shape_keys.key_blocks) == 16
    np.testing.assert_allclose(before, v[:, [0, 2, 1]] * [.001, -.001, .001], atol=1e-6)
    if target != '--check':
        # Undo the fold darkening on the carrier only. Geometry Nodes
        # reapplies it when the user adjusts the lip shape key.
        ids = values(carrier.attributes['lip_delta_id'].data, 'value', 1, 'i')
        shade = values(lips.attributes['lip_fold_shade'].data, 'value', 1)
        paint = carrier.color_attributes['Color'].data
        base = values(paint, 'color', 4)
        changed = np.any(abs(current - color) > 1e-6, axis=1)
        base[changed] = color[changed]
        base[changed, :3] /= np.maximum(1e-5, 1 - shade[ids[changed, 0]])
        paint.foreach_set('color', base.ravel())
        carrier.update()
        hood.data.update()
        print('Updated paint on', changed.sum(), 'points')
    after, actual = surface(hood)
    np.testing.assert_array_equal(after, before)
    print('Max pigment discrepancy', np.max(abs(actual - color), axis=0))
    np.testing.assert_allclose(actual, color, atol=1e-6)
    if target != '--check':
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(target).resolve()), compress=False,
                                    relative_remap=False)


if __name__ == '__main__':
    sync(sys.argv[sys.argv.index('--') + 1])
