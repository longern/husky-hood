"""blender -b live/S18-Live.blend --python-exit-code 1 -P tests/live-arm-blender.py"""
from pathlib import Path
import sys

import bpy
from mathutils import Matrix
from mathutils.bvhtree import BVHTree
import numpy as np
from scipy.spatial.transform import Rotation

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'model/live'))
from arm_psd import POSES, TWIST, blend, roll_rotation
from softbody import arm_pose, smooth
from axillary import compression
import elbow_psd

suit = bpy.data.objects['Suit']
rig = suit.parent
keys = suit.data.shape_keys
xyz = Matrix(((1,0,0),(0,0,-1),(0,1,0)))
# The editable cage is subdivided before skinning. Check the evaluated
# triangles independently from the final VRM surface.
def evaluated():
    mesh = suit.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    points = np.empty(len(mesh.vertices)*3,dtype='f')
    mesh.vertices.foreach_get('co',points)
    return mesh,points.reshape(-1,3)*1000


mesh,rest_xyz = evaluated()
mesh.calc_loop_triangles()
faces = np.empty(len(mesh.loop_triangles)*3,dtype='i')
mesh.loop_triangles.foreach_get('vertices',faces)
faces = faces.reshape(-1,3)
samples = 0
for side, sign in [('left',1), ('right',-1)]:
    patch = (abs(sign*rest_xyz[:,0]-428)<155)&(rest_xyz[:,2]>1200)
    triangles = faces[patch[faces].all(1)]
    assert len(triangles)>1000
    deep = [[.07,.08,1.39,elbow_psd.OFFSET+np.radians(a)] for a in [0,23,45,70,90,100,105,107.25,110,112.5,115,118,120,123,125]]
    for down,reach,turn,bend in [[1.303,-.093,0,.245], *POSES.values(), *deep, [.52,.17,.9,1.35], [1.303,-.093,0,.245]]:
        pose = arm_pose(sign,down,reach,bend,rest=0,turn_offset=turn)
        for name,rot in pose.items():
            pb = rig.pose.bones[name]
            rest = pb.bone.matrix_local.to_3x3()
            transform = xyz @ Matrix(Rotation.from_rotvec(rot).as_matrix()) @ xyz.transposed()
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = (rest.transposed() @ transform @ rest).to_quaternion()
        bpy.context.view_layer.update()
        values = np.array([keys[side+k] for k in ('Down','Reach','Turn','Bend')])
        expected = [down,reach,turn,bend]
        assert np.allclose(values,expected,atol=2e-5), (side,values,expected)
        for name,weight in blend(expected).items():
            actual = keys.key_blocks[side+'Sleeve'+name].value
            assert abs(actual-weight)<1e-5, (name,actual,weight)
        for name,weight in {**elbow_psd.weights(side,bend),**elbow_psd.compression(side,bend)}.items():
            assert abs(keys.key_blocks[name].value-weight)<1e-5, (name,weight)
        twist = rig.pose.bones[side+'UpperArmTwist']
        expected_roll = sign*roll_rotation(pose[side+'UpperArm'],TWIST)[0]
        assert abs(twist.rotation_euler.y-expected_roll)<1e-5, (side,twist.rotation_euler.y,expected_roll)
        if bend>1.6:
            mesh,p = evaluated()
            tree = BVHTree.FromPolygons(p,triangles,all_triangles=True)
            for i,j in tree.overlap(tree):
                assert not (i<j and set(triangles[i]).isdisjoint(triangles[j])), (side,bend,i,j)
        samples += 1
    for name in pose:
        rig.pose.bones[name].matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
print(samples,'Blender poses match signed arm roll and RBF drivers')

# Test the final subdivided suit, including blending into the tightest
# adduction. A clean base mesh can still fold over after subdivision.
from softbody import Rig
avatar = Rig()
assert set(avatar.keys)==set(keys.key_blocks.keys())-{'Basis'}
def rotate(name,rv):
    pb = rig.pose.bones[name]
    rest = pb.bone.matrix_local.to_3x3()
    mat = xyz @ Matrix(Rotation.from_rotvec(rv).as_matrix()) @ xyz.transposed()
    pb.rotation_mode = 'QUATERNION'
    pb.rotation_quaternion = (rest.transposed() @ mat @ rest).to_quaternion()


def clearance(label, mask):
    bpy.context.view_layer.update()
    _,p = evaluated()
    tri = faces[mask[faces].all(1)]
    assert len(tri)>500
    tree = BVHTree.FromPolygons(p,tri,all_triangles=True)
    for i,j in tree.overlap(tree):
        assert not (i<j and set(tri[i]).isdisjoint(tri[j])), (label,i,j)


# Include over-travel after contact as well as the forward, rolled fold.
patch = (abs(rest_xyz[:,0])>95)&(abs(rest_xyz[:,0])<365)&(rest_xyz[:,2]>1150)
for down,reach,turn in [(d,-.093,0) for d in (1.24,1.30,1.303,1.307,1.32,1.34,1.36)]+[
        (1.36,-.08,-.04),(1.31,.81,.71),(1.22,.99,.88),(1.02,1.13,1.18)]:
    for side,s in [('left',1),('right',-1)]:
        for name,rot in arm_pose(s,down,reach,1.12,rest=0,turn_offset=turn).items():
            rotate(name,rot)
    clearance(('axilla',down,reach,turn),patch)
    # A valid driver alone cannot catch stale control-cage shapes. Check
    # the subdivided flank below the fold on both sides in Blender axes.
    if reach==-.093 and down>=1.30:
        _,points = evaluated()
        for sign in (1,-1):
            flank = (sign*rest_xyz[:,0]>100)&(sign*rest_xyz[:,0]<208)
            band = flank & (abs(points[:,2]-1250)<6)
            width = (sign*points[band,0]).max()
            assert 164<width<169, (sign,down,'lower flank width',width)
    press = compression(down)
    expected = {
        'Axilla':press*smooth(1.04,1.295,down)*(1-.76*smooth(-.093,.115,reach))*(1-smooth(.28,.7,reach)),
        'ArmContact':press*smooth(1.235,1.30,down)*(1-smooth(0,.055,abs(reach+.093)))*(1-smooth(0,.14,abs(turn))),
        'AxillaPress':min(1,(1-press)/(1-compression(1.36)))*(1-smooth(0,.055,abs(reach+.093)))*(1-smooth(0,.14,abs(turn))),
        'AxillaFold':smooth(.70,1.19,turn+.30*smooth(.50,.90,reach))*smooth(.50,.95,down)*smooth(.06,.44,reach)
    }
    for side in ('left','right'):
        for name,weight in expected.items():
            assert abs(keys.key_blocks[side+name].value-weight)<.0002,(side,name,weight)
for s in (1,-1):
    for name in arm_pose(s):
        rig.pose.bones[name].matrix_basis = Matrix.Identity(4)
bpy.context.view_layer.update()

for angle in np.linspace(0,.07,10):
    for side,s in [('left',1),('right',-1)]:
        rotate(side+'UpperLeg',[0,0,-s*angle])
    clearance(('thigh',angle),(rest_xyz[:,2]>510)&(rest_xyz[:,2]<940))
    assert abs(keys.key_blocks['ThighContact'].value-angle/.07)<1e-4
for side,s in [('left',1),('right',-1)]:
    rotate(side+'UpperLeg',[0,0,0])
    rotate(side+'Hand',[-1.52,0,0])
    for name,angles in zip(('Index','Middle','Ring','Little'),[(69,88,51),(78,95,57),(80,95,57),(81,92,57)]):
        for part,angle in zip(('Proximal','Intermediate','Distal'),angles):
            rotate(side+name+part,[0,0,-s*np.radians(angle)])
    clearance(side+' glove',rest_xyz[:,0]*s>590)
    for i in range(1,4):
        angle = rig.pose.bones[side+'ForearmTwist'+str(i)].rotation_euler.y
        assert abs(angle+s*1.52*i/3)<1e-4
    assert keys.key_blocks[side+'MiddleCurl'].value>.99
print('Blender thigh, glove and forearm contact checks passed')
