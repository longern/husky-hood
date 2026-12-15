"""Retint AM-056 from the original unpainted, hood-free relief.
Only the skin colours change. The eye meshes follow the skin in COLOR_0.
"""
from pathlib import Path
import hashlib, json, struct
import numpy as np

def skin(points, relief):
    x, y, z = points.astype(float).T * 1000
    x = np.abs(x)
    def soft(t):
        t = np.clip(t, 0, 1)
        return t*t*(3 - 2*t)
    def patch(u,v,w,h):
        return np.exp(-((x-u)/w)**2-((y-v)/h)**2)
    # Warm neutral base in linear RGB. Keep gentle relief at the eyelids
    # and stronger occlusion only in deep creases, nostrils and ear canals.
    visibility = np.clip(relief / 188., 0, 1.18)
    tone = (.76+.24*visibility) * (.22 + .78*soft(visibility/.75))
    c = tone[:,None]*np.array([.565,.341,.238])
    front = soft((z-48)/33)
    def tint(amount, delta):
        c[:] *= 1+amount[:,None]*np.array(delta)
    tint(front*patch(39,151,25,19), [.062,-.028,-.013])
    tint(front*patch(0,139,15,13), [.036,-.027,-.016])
    tint(soft((x-64)/15)*patch(82,161,16,29), [.06,-.059,-.04])
    # Follow the eyelid and the brow, with no rectangular mask, painted
    # cast shadow or brightness jump between the neck and shoulders.
    tint(front*patch(30,176,20,9), [-.055,-.105,-.093])
    arc = 189+.14*(x-29)-.015*(x-29)**2
    brow = np.exp(-((y-arc)/2.42)**2-((x-30)/16.5)**4)
    tint(brow*front,[-.41,-.44,-.44])
    # A restrained warm vermilion along the actual lip contours.
    lip = soft((z-90)/9)*np.exp(-(x/20.7)**4-((y-104.0)/7.6)**4)
    tint(lip,[-.092,-.343,-.255])
    return np.rint(np.clip(c,0,1)*255).astype('u1')

def recolour(path):
    data = bytearray(path.read_bytes())
    length = struct.unpack_from('<I',data,12)[0]
    header = json.loads(data[20:20+length])
    attrs = header['meshes'][0]['primitives'][0]['attributes']
    def array(key, typecode, channels):
        acc = header['accessors'][attrs[key]]
        view = header['bufferViews'][acc['bufferView']]
        start = 28+length+view['byteOffset']+acc.get('byteOffset',0)
        return np.ndarray((acc['count'],channels),typecode,buffer=data,offset=start)
    pos = array('POSITION','<f4',3)
    colours = array('COLOR_0','u1',4)
    base = np.load(Path(__file__).with_name('skin-base.npz'))
    if hashlib.sha256(pos.tobytes()).hexdigest()!=str(base['positions']):
        raise ValueError("Expected AM-056 in its original vertex order")
    n = len(base['gray'])
    colours[:n,:3] = skin(pos[:n],base['gray'])
    path.write_bytes(data)

if __name__=='__main__':
    recolour(Path('docs/AM-056-tinted.glb'))
