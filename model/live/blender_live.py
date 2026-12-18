import bpy
import numpy as np
from pathlib import Path
import sys
import os
sys.path.insert(0,str(Path(__file__).resolve().parent))
import rig_fit
import jaw_blender
import torso
import trunk
p=Path.cwd()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p/'S17b-Live.glb'),bone_heuristic='TEMPERANCE',import_pack_images=True)
ob=bpy.context.scene.objects
rig=next(m for m in ob if m.type=='ARMATURE')
rig.name='S17b · Live'
rig.show_in_front=False
rig.data.display_type='STICK'
assert len(rig.data.bones)==59
print('Rig',len(rig.data.bones))

# Replace just the evaluated garment and outsole with the control surface.
# The original skin, keys, bind pose and materials of the hood stay intact.
mats=[ob[name].data.materials[0] for name in ('Suit','Outsole')]
for name in ('Suit','Outsole'):
    old=ob[name].data
    bpy.data.objects.remove(ob[name],do_unlink=True)
    bpy.data.meshes.remove(old)
with bpy.data.libraries.load(str(p/'pattern.blend'),link=False) as (src,dst):
    dst.objects=['Suit']
suit=dst.objects[0]
bpy.context.collection.objects.link(suit)
suit.parent=rig
me=suit.data
for i,mat in enumerate(mats):me.materials[i]=mat
a=np.load(p/'cage.npz')
v=a['v']
assert len(me.vertices)==len(v)
xyz=np.c_[v[:,0],-v[:,2],v[:,1]]*.001
me.vertices.foreach_set('co',xyz.astype('f').ravel())
me.update()
for i,layer in enumerate(me.uv_layers):
    layer.name=['UVMap','UVMap.001'][i]
    if i==0:
        uv=a['uv'][[loop.vertex_index for loop in me.loops]]
    else:
        uv=np.array([t.uv for t in layer.data])*39
    uv[:,1]=1-uv[:,1]
    layer.data.foreach_set('uv',uv.astype('f').ravel())
me.uv_layers.active_index=0
me.uv_layers[0].active_render=True
rig_fit.bind(rig,suit,a)
arm=suit.modifiers.new('Live • 69 bones','ARMATURE')
arm.object=rig
# Match linear blend skinning in the VRM viewer.
arm.use_deform_preserve_volume=False
torso.finish(suit)
trunk.finish(suit)
if os.environ.get("S16_FIT"):
    import fit_layer
    fit_layer.apply(os.environ["S16_FIT"])
jaw_blender.setup(rig,ob)
suit['edit']='Edit / Sculpt the cage. FIT groups select local regions. Rig weights are separate.'
for mat in bpy.data.materials:
    if not mat.use_nodes:continue
    nodes=mat.node_tree.nodes
    for n in nodes:
        if n.type=='TEX_IMAGE' and n.image and n.image.name!='Satin grain':
            nodes.active=n
bpy.context.view_layer.update()
for m in ob:
 if m.type=='MESH':
  print('mesh',m.name,len(m.data.vertices), len(m.data.shape_keys.key_blocks) if m.data.shape_keys else '-')
  for q in m.data.polygons:q.use_smooth=True
bpy.ops.object.select_all(action='DESELECT')
suit.select_set(True)
bpy.context.view_layer.objects.active=suit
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
bpy.ops.wm.save_as_mainfile(filepath=str(p/'S17b-Live.blend'),compress=False)
