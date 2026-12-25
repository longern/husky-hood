"""Project the shared husky paint pattern onto the outside of the S18 shell.

Run with the original S18 GLB from the source kit. The fitted collar uses
the same rest coordinates as the live model. No mesh data is resampled.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import sys

import numpy as np
from scipy.interpolate import CubicHermiteSpline
from scipy.special import ndtr
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE/'live'))
from collar import shell as fit_collar
from posture import forward

PATTERN = json.loads((HERE / 'husky-pattern.json').read_text())
SOURCE = 'c92b8e0728d22237fbb544e217de07a634610a4864835f6e101b015b99ace27f'


def fade(lo, hi, x):
    a = np.clip((x-lo)/(hi-lo), 0, 1)
    return a*a*(3-2*a)


def spot(*axes):
    return np.exp(-sum(t*t for t in axes))


def brow(x, y):
    # Sample both sides of the tip. Use the original opening and the two
    # brow arches as one signed stencil, including the near-vertical parts.
    t = np.linspace(0, 1, 401)[:, None]
    s = 1-t
    points = np.array([[0., 242.5]])
    for cx, cy, dx, dy, bx, by in PATTERN['foreheadBezierMm']:
        curve = (points[-1]*s**3 + 3*s*s*t*[cx, cy] +
                 3*s*t*t*[dx, dy] + t**3*[bx, by])
        points = np.vstack((points, curve[1:]))
    points = np.vstack((points[:0:-1] * [-1, 1], points))
    closest = cKDTree(points).query(np.c_[x, y])[1]
    tx, ty = np.gradient(points, axis=0)[closest].T
    dx, dy = (np.c_[x, y] - points[closest]).T
    distance = (dy*tx - dx*ty)/np.hypot(tx, ty)
    # Keep the narrow blaze readable through the soft edge.
    sigma = 3.5 + 1.5*fade(36, 61, x) - .85*fade(20, 5, x)
    return ndtr(distance/sigma)


def paint(v, ao):
    x, y, z = v.T
    x = abs(x)
    # Transfer the stripe back across the collar fit, without moving the print.
    live = fit_collar((v-[0, 15, -15])*[1.19, 1.15, 1.16]+[0, 1503, -15])
    h = live[:, 1]
    depth = live[:, 2]+forward(h)-17
    angle = np.degrees(np.arctan2(abs(live[:, 0]), depth))
    side = CubicHermiteSpline(*np.array(PATTERN['sideHeightMmAngleDegSlope']).T)
    height = np.clip(h, side.x[0], side.x[-1])
    # Project the former brush width onto the normal of the new side curve.
    width = np.interp(y, [30, 70, 105, 130, 151, 173, 193], [5.7, 5.85, 6.55, 7., 8.6, 6.9, 5.])
    radius = np.hypot(x, z+15)
    sigma = width*np.hypot(180/np.pi/np.maximum(radius, 45), 1.15*side(height, 1))
    dark = ndtr((angle-side(height))/sigma)
    face = (angle < 32) & (y > 113)
    blend = fade(31, 25, angle[face])
    dark[face] += (brow(x[face], y[face])-dark[face])*blend

    # Original S18 pigments and square-root mixing, in linear RGB. Retain
    # ambient occlusion, lid creases and faint shading below the orbit.
    ivory = np.sqrt([.915, .841, .772])
    slate = np.sqrt([.067, .062, .065])
    tone = (ivory + (slate-ivory)*dark[:, None])**2
    orbit = fade(65, 88, z)*spot((x-36)/24, (y-175)/15)
    light = np.maximum(.17, 1-(.37*ao + .39*fade(.61, 1, ao))*(1-.59*orbit))
    upper = np.interp(x, [0, 17, 24, 30, 36, 41, 45, 50, 53, 59, 66],
                      [175, 178, 185, 188, 189.4, 189.5, 188.8, 186.2, 183.7, 180.1, 179.5])
    eye = fade(64, 90, z)*fade(18, 30, x)*fade(60, 47, x)
    light *= 1-eye*(.32*spot((y-upper)/2.22)+.21*spot((y-166.2-.035*(x-35)**2)/2.1))
    light *= 1-.72*spot((y-178.7+.27*(x-51))/1.37, (x-52.7)/6.1)*fade(66, 88, z)
    light *= 1-.13*spot((y-143-.84*(x-46))/9, (x-47)/18)*fade(40, 85, z)*fade(133, 104, z)
    light *= 1-.12*spot(x/17.1, (y-164.5)/27.5)*fade(83, 105, z)
    tone *= light[:, None]
    tone *= 1 - (dark*fade(111, 60, y))[:, None]*[.119, .113, .06]

    # Leave the snout, ear bowls, lining, zipper and chin intact. Extend the
    # new sweep to the cut itself, including the vertices beside the neck.
    front = fade(125, 145, y)*fade(154, 134, z)*fade(11, 32, z)*fade(235, 212, y)
    outer = fade(43, 59, angle)*fade(124, 109, angle)*fade(226, 202, y)
    top = fade(190, 210, y)*fade(252, 239, y)*fade(56, 25, x)*fade(48, 69, z)
    return tone, np.maximum.reduce([front, outer, top])


def repaint(source, output):
    data = bytearray(source.read_bytes())
    if hashlib.sha256(data).hexdigest() != SOURCE:
        raise ValueError('Supply the original S18 GLB from the source kit')
    size = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+size])
    attrs = doc['meshes'][0]['primitives'][0]['attributes']

    def attr(key, dtype, channels):
        a = doc['accessors'][attrs[key]]
        v = doc['bufferViews'][a['bufferView']]
        offset = size + 28 + v['byteOffset'] + a.get('byteOffset', 0)
        return np.frombuffer(data, dtype, a['count']*channels, offset).reshape(-1, channels)

    pos = attr('POSITION', '<f4', 3).astype(float)*1000
    rgb = attr('COLOR_0', 'u1', 4)[:, :3]
    outside = np.load(HERE/'layers-S18.npz')['outer']
    ao = np.load(HERE/'spray-ao.npz')['ao']/65535.
    tone, alpha = paint(pos[outside], ao[outside])
    rgb[outside] = np.rint(rgb[outside]*(1-alpha[:,None])+tone*255*alpha[:,None]).clip(0,255)
    output.write_bytes(data)
    print(output, hashlib.sha256(data).hexdigest())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    repaint(args.source, args.output)
