"""S17b jaw controls shared by the Blender rig and the two VRM bakes."""
import math
import numpy as np

CORNER_Y, CORNER_Z = 91.2, 92.4
FIT = np.array([1.19, 1.15, 1.16])
BACK_MM = 14.
HINGE = np.array([0., CORNER_Y, CORNER_Z - BACK_MM / FIT[2]])
ANGLE = math.radians(20.25)
SAMPLES = {'jaw25': .25, 'jaw50': .5, 'jaw75': .75, 'open': 1.}


def rotation(t):
    a = t * ANGLE
    c, s = math.cos(a), math.sin(a)
    return np.array([[1., 0., 0.], [0., c, -s], [0., s, c]])


def travel(points, t):
    # Rotate in fitted avatar space. Applying the non-uniform hood fit
    # after rotation would scale tooth crowns as the mouth opens.
    q = (points - HINGE) * FIT
    return (q @ (rotation(t) - np.eye(3)).T) / FIT


def weights(t):
    return {name: max(0., 1.-4.*abs(t-pos))
            for name, pos in SAMPLES.items() if abs(t-pos) < .25}


def normal_motion(name, v, tri, normals, keys):
    """Turn the baked normals with the surface, keeping the fine crease."""
    if name in ('Lower teeth', 'Lower gums'):
        return {key: normals @ (rotation(t)-np.eye(3)).T for key,t in SAMPLES.items()}

    # Merge UV duplicates but never the two mobile rims of the split.
    _, ids = np.unique(np.c_[v, keys['open']].round(5), axis=0, return_inverse=True)
    ids = ids.ravel()
    links = ids[tri].ravel()
    def unit(x):
        return x / np.maximum(np.linalg.norm(x,axis=1,keepdims=True),1e-12)

    def surface(p):
        a,b,c = p[tri].transpose(1,0,2)
        out = np.zeros_like(v)
        np.add.at(out,links,np.repeat(np.cross(b-a,c-a),3,0))
        return unit(out)[ids]

    rest = surface(v)
    result = {}
    for key,delta in keys.items():
        posed = surface(v+delta)
        # Shortest rotation from the resting to the deformed one-ring.
        axis = np.cross(rest,posed)
        tilt = np.cross(axis,normals)
        denom = np.maximum(1e-6, 1+(rest*posed).sum(1,keepdims=True))
        out = unit(normals+tilt+np.cross(axis,tilt)/denom) - normals
        out[np.linalg.norm(out,axis=1)<1e-6] = 0.
        result[key] = out
    return result
