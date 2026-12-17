import bpy
from pathlib import Path
p=Path.cwd()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p/'S11-Live.glb'),bone_heuristic='TEMPERANCE',import_pack_images=True)
ob=bpy.context.scene.objects
rig=next(m for m in ob if m.type=='ARMATURE')
rig.name='S11 · Live'
rig.show_in_front=False
rig.data.display_type='STICK'
assert len(rig.data.bones)==59
print('Rig',len(rig.data.bones))
for m in ob:
 if m.type=='MESH':
  print('mesh',m.name,len(m.data.vertices), len(m.data.shape_keys.key_blocks) if m.data.shape_keys else '-')
  for q in m.data.polygons:q.use_smooth=True
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
bpy.context.view_layer.objects.active=rig
for sc in bpy.data.screens:
 for a in sc.areas:
  if a.type=='VIEW_3D':
   sp=a.spaces.active
   sp.shading.type='SOLID';sp.shading.color_type='TEXTURE';sp.overlay.show_overlays=False
   sp.region_3d.view_distance=3.15
   sp.region_3d.view_location=(0,0,.942);sp.region_3d.view_rotation=(.7071068,.7071068,0,0)
   sp.region_3d.view_perspective='ORTHO'
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(p/'S11-Live.blend'),compress=True)
