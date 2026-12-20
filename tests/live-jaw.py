"""blender -b live/S18-Live.blend --python-exit-code 1 -P tests/live-jaw.py"""
import json
from pathlib import Path
import struct

import bpy
from mathutils.bvhtree import BVHTree
import numpy as np

LIVE = Path(__file__).resolve().parents[1] / 'live'
KEYS = ['jaw25', 'jaw50', 'jaw75', 'open']
INSERTS = ['Lower teeth', 'Upper teeth', 'Lower gums', 'Upper gums', 'Tongue']


def load(path, eyes=False):
    raw = path.read_bytes()
    end = 20 + struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:end])
    axes = np.array([-1, 1, -1]) if 'VRM' in doc['extensions'] else np.ones(3)

    def block(info, kind, size):
        offset = end+8 + doc['bufferViews'][info['bufferView']]['byteOffset']
        dtype = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[kind]
        return np.frombuffer(raw, dtype, size, offset+info.get('byteOffset', 0))

    def read(index):
        a = doc['accessors'][index]
        if a['type'] == 'SCALAR':
            return block(a, a['componentType'], a['count']).reshape(-1, 3)
        if 'sparse' in a:
            s = a['sparse']
            ids = block(s['indices'], s['indices']['componentType'], s['count'])
            values = np.zeros((a['count'], 3))
            values[ids] = block(s['values'], 5126, 3*s['count']).reshape(-1, 3)
        else:
            values = block(a, 5126, 3*a['count']).reshape(-1, 3)
        return values*axes

    model = {}
    parts = ['Hood', 'Eyes', 'Eyelids'] if eyes else ['Hood', 'Mouth', *INSERTS]
    for mesh in doc['meshes']:
        name = mesh['name']
        if name not in parts:
            continue
        p = mesh['primitives'][0]
        vertices = read(p['attributes']['POSITION'])*1000
        faces = read(p['indices'])
        if name == 'Hood' and not eyes:
            # Test the external wall, not the backing inside the mask.
            normals = read(p['attributes']['NORMAL'])
            outside = ((vertices-[0,1580,141])*normals).sum(1) > 0
            _, y, z = vertices.T
            faces = faces[((y<1620) & (y>1540) & (z>115))[faces].all(1)]
            faces = faces[outside[faces].sum(1)>=2]
        if name == 'Mouth':
            # The two rim rows deliberately coincide with the shell.
            row = len(vertices)//18
            faces = faces[(faces.min(1)>=row) & (faces.max(1)<len(vertices)-row)]
        names = mesh.get('extras', {}).get('targetNames', [])
        shapes = {k:read(t['POSITION'])*1000 for k,t in zip(names, p.get('targets', []))}
        model[name] = vertices, faces, shapes
    return model


def evaluate(model, t, **expression):
    expression.update({k:max(0,1-abs(4*t-i)) for i,k in enumerate(KEYS, 1)})
    return {name:v+sum(w*keys[k] for k,w in expression.items() if k in keys and w)
            for name,(v,_,keys) in model.items()}


def clearance(model, t, **expression):
    points = evaluate(model, t, **expression)
    trees = {k:BVHTree.FromPolygons(v, model[k][1], all_triangles=True) for k,v in points.items()}
    # The underside of the tongue is seated in the oral floor.
    pairs = [('Hood', part) for part in ['Mouth', *INSERTS]]
    pairs += [('Tongue', part) for part in INSERTS if part != 'Tongue']
    pairs.append(('Upper teeth', 'Lower teeth'))
    for a,b in pairs:
        assert not trees[a].overlap(trees[b]), (a, b, t, expression)


def blink_clearance(model):
    # Looking from the front, a visible lid must be inside the opening.
    # Ignore rays through the eyes that only hit the back of the hood.
    for t in (0, .25, .5, .75, 1):
        points = evaluate(model, 0, blinkLeft=t, blinkRight=t)
        shell = BVHTree.FromPolygons(points['Hood'], model['Hood'][1], all_triangles=True)
        lids = BVHTree.FromPolygons(points['Eyelids'], model['Eyelids'][1], all_triangles=True)
        # An eye can track under one partially lowered lid during a wink.
        for gaze in ({}, {'lookLeft':1}, {'lookRight':1}, {'lookUp':1}, {'lookDown':1},
                     {'lookLeft':.7, 'lookUp':.7}, {'lookRight':.7, 'lookDown':.7}):
            pos = evaluate(model, 0, blinkLeft=t, blinkRight=t, **gaze)['Eyes']
            eye = BVHTree.FromPolygons(pos, model['Eyes'][1], all_triangles=True)
            assert not lids.overlap(eye), (t, gaze)
        for name in ('Eyes', 'Eyelids'):
            for x, y, z in points[name]:
                hit, *_ = shell.ray_cast((x, y, 250), (0, 0, -1))
                if hit is not None and hit.z > 90:
                    assert z <= hit.z + .001, (name, t, x, y, z, hit.z)


def blender_samples(model):
    rig = next(obj for obj in bpy.context.scene.objects if obj.type=='ARMATURE')
    assert rig.data.bones['Jaw'].parent.name == 'head'
    for t in [0, .25, .5, .75, 1, 0]:
        rig['jawOpen'] = t
        rig.update_tag()
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        for name, expected in evaluate(model,t).items():
            obj = bpy.data.objects[name].evaluated_get(deps)
            xyz = np.empty((len(obj.data.vertices), 3), dtype='f')
            obj.data.vertices.foreach_get('co', xyz.ravel())
            actual = xyz[:,[0,2,1]]*[1000,1000,-1000]
            error = np.linalg.norm(actual-expected, axis=1).max()
            assert error < .001, (name, t, error)

    # Compare authored tongue controls at full jaw opening, including the
    # transition over the incisors and independent lateral channels.
    rig['jawOpen'] = 1.
    for out, side, height, curl in [(1/3,0,1,0), (1,0,0,0), (1,.75,-1,-1),
                                    (.7,-.8,.8,.9), (.5,0,-.8,1), (0,0,0,0)]:
        rig['tongueHeight'], rig['tongueCurl'] = height, curl
        rig['tongueOut'], rig['tongueSide'] = out, side
        rig.update_tag()
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        obj = bpy.data.objects['Tongue'].evaluated_get(deps)
        xyz = np.empty((len(obj.data.vertices), 3), dtype='f')
        obj.data.vertices.foreach_get('co', xyz.ravel())
        actual = xyz[:,[0,2,1]]*[1000,1000,-1000]
        tip = max(0., 1.5*out-.5)
        lift = min(3*out,1.5*(1-out))
        wanted = evaluate(model, 1, tongueLift=lift, tongueOut=tip,
                          tongueUp=(tip+.14*lift)*max(0,height),
                          tongueDown=(tip**2+.12*lift*min(1,max(0,10*out-7/3)))*max(0,-height),
                          tongueCurlUp=tip**2*max(0,curl), tongueCurlDown=tip**2*max(0,-curl),
                          tongueLeft=tip*max(0,side), tongueRight=tip*max(0,-side))['Tongue']
        error = np.linalg.norm(actual-wanted, axis=1).max()
        assert error < .002, (out, side, error)


def tongue_clearance(model):
    # The resting root shares the oral floor. Check the entire external
    # hood, both dental arches and the liner ahead of the tongue root.
    for opening, expr in [(.79, {}), (.82, dict(joy=.85, wide=.204)), (.85, {}),
                          (.95, dict(joy=.85, wide=.21)), (1, {})]:
        posed = evaluate(model, opening, **expr)
        obstacles = {k:BVHTree.FromPolygons(v, model[k][1], all_triangles=True)
                     for k,v in posed.items() if k != 'Tongue'}
        _, faces, keys = model['Tongue']
        for step in np.linspace(0, 2, 17):
            tip = max(0., step-1)
            for sign in ([-1,0,1] if tip else [0]):
                lift = 1-abs(step-1)
                base = (posed['Tongue'] + lift*keys['tongueLift'] + tip*keys['tongueOut']
                        + tip*abs(sign)*keys['tongueLeft' if sign>0 else 'tongueRight'])
                up = (tip + .14*lift)*keys['tongueUp']
                down = (tip**2 + .12*lift*np.clip((step-.7)/.3,0,1))*keys['tongueDown']
                curl = tip**2*keys['tongueCurlUp']
                hook = tip**2*keys['tongueCurlDown']
                offsets = [0, up]
                if tip:
                    offsets.append(up+curl)
                if opening > .80:
                    offsets.append(down)
                    if tip:
                        offsets.extend([down+hook, down+curl, up+hook])
                for offset in offsets:
                    points = base+offset
                    tree = BVHTree.FromPolygons(points, faces, all_triangles=True)
                    for name, other in obstacles.items():
                        hits = tree.overlap(other)
                        if name=='Mouth' and hits:
                            assert points[faces[np.asarray(hits)[:,0]],2].max()<178, (opening,step,sign)
                        else:
                            assert not hits, (name, opening, step, sign)
                    pairs = np.asarray(tree.overlap(tree), dtype=int).reshape(-1,2)
                    a,b = faces[pairs[:,0]], faces[pairs[:,1]]
                    adjacent = (a[:,:,None] == b[:,None,:]).any(axis=(1,2))
                    assert adjacent.all(), ('tongue self-intersection', opening, step, sign,
                                            points[a[~adjacent]].mean((0,1)))


for path in [LIVE/'S18-Live-1.0.vrm', LIVE/'S18-Live.vrm']:
    blink_clearance(load(path, eyes=True))
    avatar = load(path)
    tongue_clearance(avatar)
    for opening in np.linspace(0,1,17):
        clearance(avatar, opening)
    for opening, expression in [(0,dict(round=1)), (.26,dict(wide=1)), (.46,dict(round=1)),
                                (.53,dict(wide=.85)), (.86,dict(round=.78)),
                                (.65,dict(joy=.85,wide=.7)), (1,dict(joy=.85,wide=.204))]:
        clearance(avatar, opening, **expression)
    print(path.name, 'clearance checks passed')
blender_samples(avatar)
print('Blender matches VRM jaw and tongue poses')
