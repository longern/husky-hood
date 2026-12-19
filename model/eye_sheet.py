"""Convert the framed GLB from the S18 source archive into a single-sheet master."""
import argparse
import json
from pathlib import Path
import struct

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import map_coordinates
from eye_print import insert_data


def develop(points):
    # Inverse of S18/orbits.py. Measure arc length halfway through the PVC.
    roll, rise, radius = -.135, .132, 29.52
    u = np.array([np.cos(roll), np.sin(roll), 0])
    v = np.array([-np.sin(roll), np.cos(roll), rise]) / np.hypot(1, rise)
    q = points - [25.1, 175.03, 102.76 - radius*np.hypot(1, rise)]
    return np.c_[np.arctan2(q @ u, q @ np.cross(u, v)) * (radius-.225), q @ v]


def rim_ink(frame, colors, uv):
    # The front profile is made from 460 sections, with 77 samples around
    # each section. Flatten only the visible lip, excluding its rear channel.
    roll, rise = -.135, .132
    tangent = (34.55-25.1)*np.cos(roll) + (178.95-175.03)*np.sin(roll)
    angle = np.arcsin(tangent / 29.52)
    z = 102.76 + rise*((178.95-175.03)*np.cos(roll)-(34.55-25.1)*np.sin(roll))
    z += 29.52*np.hypot(1,rise)*(np.cos(angle)-1)
    center = develop(np.array([[34.55,178.95,z]]))[0]
    offsets = develop(frame).reshape(460,77,2) - center
    theta = np.unwrap(np.arctan2(offsets[:,8,1], offsets[:,8,0]))
    if not np.all(np.diff(theta) > 0):
        raise ValueError('Unexpected S18 frame vertex order')
    radii = np.linalg.norm(offsets,axis=2)
    angles = np.r_[theta, theta[0]+2*np.pi]
    def periodic(r):
        return CubicSpline(angles, np.r_[r,r[0]], bc_type='periodic')

    # Resample each section from the dark eyeliner to the outer ivory edge.
    grid = np.empty((460,512,3))
    span = (radii[:,8:37] - radii[:,8,None]) / (radii[:,0,None]-radii[:,8,None])
    t = np.linspace(0,1,512)
    for i in range(460):
        for j in range(3):
            grid[i,:,j] = np.interp(t, span[i], colors[i,8:37,j])

    delta = uv - center
    phi = np.arctan2(delta[:,1],delta[:,0])
    r = np.linalg.norm(delta,axis=1)
    inner, outer = (periodic(radii[:,k])(phi) for k in (8,0))
    x = np.interp(theta[0]+(phi-theta[0])%(2*np.pi), angles, np.arange(461))
    y = 511*np.clip((r-inner)/(outer-inner),0,1)
    ink = np.stack([map_coordinates(grid[:,:,i],[x,y],order=1,mode='grid-wrap') for i in range(3)],1)
    a = np.clip((r-inner+.12)/.22, 0., 1.)
    return ink, (a**3*(10+a*(-15+6*a)))[:, None]


def convert(source, target):
    pos, count, rgba = insert_data(source)
    raw = bytearray(source.read_bytes())
    size = struct.unpack_from('<I',raw,12)[0]
    doc = json.loads(raw[20:20+size])
    if [m['name'] for m in doc['meshes']] != ['EyeMesh','WarmWhiteFrame']:
        raise ValueError('Expected the original framed S18 export')
    def attribute(index, dtype, channels):
        acc = doc['accessors'][index]
        view = doc['bufferViews'][acc['bufferView']]
        offset = 28+size+view['byteOffset']+acc.get('byteOffset',0)
        return np.ndarray((acc['count'],channels),dtype,buffer=raw,offset=offset)
    points = attribute(4,'<f4',3)[:460*77].astype(float)*1000
    colors = attribute(7,'u1',4)[:460*77,:3].reshape(460,77,3)/255
    ink, alpha = rim_ink(points,colors,develop(pos[:count].astype(float)*1000))
    for offset in (0,len(pos)//2):
        base = rgba[offset:offset+count,:3]
        attribute(2,'u1',4)[offset:offset+count,:3] = np.rint((1-alpha)*base+255*alpha*ink)

    doc['asset']['generator'] = 'S18 | one printed perforated sheet per eye'
    for key, n in [('meshes',1), ('materials',1), ('nodes',1), ('accessors',4), ('bufferViews',4)]:
        doc[key] = doc[key][:n]
    doc['scenes'][0]['nodes'] = [0]
    doc['meshes'][0]['extras'].update(variant='S18 single sheet', removableFrame=False,
        eyeSurround='Printed directly on PVC', mounting='Prototype only. Retention not included.')
    last = doc['bufferViews'][-1]
    length = last['byteOffset'] + last['byteLength']
    doc['buffers'][0]['byteLength'] = length
    data = raw[28+size:28+size+length]
    header = json.dumps(doc,separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    target.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+length+len(header),len(header),b'JSON')
                       +header+struct.pack('<I4s',length,b'BIN\0\0')+data)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('framed',type=Path)
    parser.add_argument('output',type=Path)
    args = parser.parse_args()
    convert(args.framed,args.output)
