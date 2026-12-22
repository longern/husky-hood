"""Bake neutral, indirect-only studio lighting. Run in Blender 4.3 with Cycles."""
import base64
import json
from math import pi
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from mathutils import Vector

# Web coordinates, metres. The same radiance and dimensions drive Three's LTC
# emitters. A camera ray sees the diffuse room, never an emitter a second time.
PANELS = [
    ["Key", [-1.10, 2.46, 1.64], [0, 1.34, .24], 1.10, 1.49, 10.65],
    ["Fill", [1.16, 1.67, 2.02], [0, 1.27, .30], 1.45, 1.65, 4.45],
    ["RimRight", [1.27, 1.42, -.62], [0, 1.33, .04], .21, 2.07, 5.20],
    ["RimLeft", [-1.23, 1.42, -.62], [0, 1.32, .04], .24, 2.10, 5.45],
]
LO, HI, SIZE = [-.94, .045, -.65], [.94, 2.205, 1.75], [3, 5, 5]


def xyz(p):
    return Vector((p[0], -p[2], p[1]))


def card(name, center, aim, width, height, level, emit=False):
    bpy.ops.mesh.primitive_plane_add(size=1, location=xyz(center))
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = (xyz(aim)-xyz(center)).to_track_quat('Z','Y').to_euler()
    obj.scale = (width, height, 1)
    mat = bpy.data.materials.new(name)
    obj.data.materials.append(mat)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    if emit:
        shader = nodes.new('ShaderNodeEmission')
        obj.visible_camera = False
        front = nodes.new('ShaderNodeMath')
        front.operation = 'SUBTRACT'
        front.inputs[0].default_value = 1
        links.new(nodes.new('ShaderNodeNewGeometry').outputs['Backfacing'], front.inputs[1])
        links.new(front.outputs[0], shader.inputs['Strength'])
    else:
        shader = nodes.new('ShaderNodeBsdfDiffuse')
    shader.inputs['Color'].default_value = (level, level, level, 1)
    links.new(shader.outputs[0], out.inputs[0])


def studio():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 5
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.seed = 491
    scene.render.use_persistent_data = True
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'OPEN_EXR'
    for args in PANELS:
        card(*args, emit=True)
    for x in (-2.8, 2.8):
        card("Side", [x,1.8,.65], [0,1.8,.65], 6.4, 3.6, .68)
        card("Flag", [.75*x,1.48,.25], [0,1.48,.25], 2.08, 2.91, .035)
    for z in (-2.55, 3.85):
        card("Wall", [0,1.8,z], [0,1.8,0], 5.6, 3.6, .71)
    card("Floor", [0,0,.65], [0,1,.65], 5.6, 6.4, .82)
    card("Ceiling", [0,3.6,.65], [0,1,.65], 5.6, 6.4, .67)
    card("Camera flag", [0,1.5,3.44], [0,1.5,0], 2.46, 2.91, .055)
    # At the centre of the lat-long map look along +X, toward +Z on the
    # right. Both EXR pixels and the GPU data texture start at the bottom.
    bpy.ops.object.camera_add(rotation=(pi/2,0,-pi/2))
    scene.camera = bpy.context.object
    scene.camera.data.type = 'PANO'
    scene.camera.data.panorama_type = 'EQUIRECTANGULAR'
    scene.camera.data.clip_start = .001
    return scene


def panorama(scene, path, position, width, samples):
    scene.camera.location = xyz(position)
    scene.cycles.samples = samples
    scene.render.resolution_x = width
    scene.render.resolution_y = width//2
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(str(path), check_existing=False)
    pixels = np.empty(width*width*2, dtype='f')
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(width//2,width,4)[:,:,0]


def irradiance(rgb):
    # Real SH through band 2, cosine convolution divided by pi. Fold the
    # basis factors into nine coefficients so the shader uses polynomials.
    h,w = rgb.shape
    a = ((np.arange(w)+.5)/w-.5)*2*pi
    b = ((np.arange(h)+.5)/h-.5)*pi
    x = np.outer(np.cos(b),np.cos(a))
    y = np.broadcast_to(np.sin(b)[:,None],x.shape)
    z = np.outer(np.cos(b),np.sin(a))
    weight = np.cos(b)[:,None]*rgb/(np.cos(b).sum()*w)
    basis = [1,x,y,z,x*y,y*z,z*x,x*x-z*z,3*y*y-1]
    scale = [1,2,2,2,15/4,15/4,15/4,15/16,5/16]
    return [round(float((weight*t).sum()*s),6) for t,s in zip(basis,scale)]


def bake(path):
    scene = studio()
    axes = [np.linspace(a,b,n) for a,b,n in zip(LO,HI,SIZE)]
    grid = [irradiance(panorama(scene,path,[x,y,z],96,32))
            for z in axes[2] for y in axes[1] for x in axes[0]]
    hdr = panorama(scene,path,[0,1.26,.33],256,256)
    # Achromatic panorama, square-root encoding with room for bright returns.
    peak = max(1.,float(hdr.max()))
    encoded = np.rint(np.sqrt(hdr/peak)*255).astype('u1')
    data = dict(panels=PANELS,lo=LO,hi=HI,size=SIZE,sh=grid,
                width=hdr.shape[1],peak=peak,env=base64.b64encode(encoded).decode())
    output = Path(__file__).with_name('studio-bake.json')
    output.write_text(json.dumps(data,separators=(',',':'))+'\n')
    print('Baked',len(grid),'probes, radiance range',hdr.min(),peak,output)


with TemporaryDirectory() as temp:
    bake(Path(temp)/'probe.exr')
