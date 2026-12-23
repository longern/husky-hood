"""Oversized, padded feet and articulated mitts, with curved claws."""
import numpy as np

from coat import WHITE
from mesh import Grid, PI, colors, curve, ease, mix, skin, sphere, tube, xyz


def claw(model, material, bone, root, span, bow, size):
    def radius(v):
        r = np.sqrt(np.maximum(.0001, 1-(2*v-1)**2))*(1.32-.91*v)
        return size*r, .91*size*r
    root, span = np.array(root), np.array(span)
    path = [[0, *root], [.44, *(root+.44*span+bow)], [1, *(root+span)]]
    g = tube(path, 16, 18, radius, (0, 1, 0))
    model.add("Claws", material, g, bone)
    return g.p


def foot(model, coat, s, side, nails, leather):
    # A broad rounded heel; each toe has its own projection and claw.
    foot = side+"Foot"
    toes = side+"Toes"
    samples = []
    def frost(p, u, v):
        x, y, z = p.T
        return WHITE*(.72+.28*ease(10, 68, y))[:, None]

    def comb(p, u, v):
        x, y, z = p.T
        length = 32*ease(26, 69, y)*(1-.72*ease(252, 315, z))
        return xyz((x-s*205)*.0036, -.88, .51+.002*z), length, .35, 19

    def boot(x, y, z):
        return xyz(x*(1+.14*z-.16*y)+s*.25*z, np.maximum(y, -.77), z-.22*y)

    g = sphere([s*207, 91, 18], [157, 114, 203], 46, 29, boot)
    samples.append(g.p)
    weights = skin([(54, foot), (183, toes)], g.p[:,2])
    coat.patch(g, weights, frost, comb, (236, 184), .91)
    sole = sphere([s*202, 7, 10], [108, 7, 106], 30, 14)
    model.add("Paw soles", leather, sole, foot)
    samples.append(sole.p)
    for i, offset in enumerate((-123, -41, 41, 124)):
        x0 = s*(238+offset)
        z0 = (163, 209, 204, 138)[i]
        w = (55, 61, 61, 54)[i]
        def toe(x, y, z):
            return xyz(x+.18*s*offset*z/115, np.maximum(y, -.81), z+.05*y)
        g = sphere([x0, 73, z0], [w, 87, 105], 24, 18, toe)
        coat.patch(g, toes, frost, comb, (86, 78), .72)
        pad = sphere([x0, 6, z0+11], [38, 6, 48], 22, 12)
        model.add("Paw soles", leather, pad, toes)
        samples.extend((g.p, pad.p))
        samples.append(claw(model, nails, toes, [x0+s*.041*offset, 132, z0+44],
                            [s*.21*offset, -105, 92], [0, 6, 17], 15.5))
    if s == 1:
        # Sample the support function through the complete stance-to-kneel
        # arc. Keep only points that improve the floor height by > 1 mm.
        p = np.unique(np.concatenate(samples), axis=0)-model.origin[foot]
        pitch, tilt = np.meshgrid(np.linspace(-.93, 1.98, 92), np.linspace(-.36, .36, 9))
        normals = xyz(np.sin(tilt), np.cos(pitch)*np.cos(tilt),
                      -np.sin(pitch)*np.cos(tilt)).reshape(-1, 3)
        support = p @ normals.T
        actual = support.min(0)
        keep = [support[:, np.argmax(normals[:, 1])].argmin()]
        while True:
            error = support[keep].min(0)-actual
            if error.max() <= 1:
                break
            keep.append(support[:, error.argmax()].argmin())
        model.nodes[model.ids[foot]]["extras"] = {"tigerSole": np.round(p[keep], 2).tolist()}


def hand(model, coat, s, side, nails, leather):
    palm = side+"Hand"
    def paint(p, u, v):
        return WHITE*(.84+.16*ease(1338, 1408, p[:,1]))[:,None]

    def comb(p, u, v):
        return xyz(s, .17, -.12), 31*ease(1356,1390,p[:,1]), .47, 18

    g = sphere([s*772, 1405, 16], [96, 74, 110], 34, 24)
    weights = skin([(669, side+"LowerArm"), (752, palm)], np.abs(g.p[:,0]))
    coat.patch(g, weights, paint, comb, (172, 144), 1.13)
    def bean(x,y,z):
        return xyz(x*(1-.19*z*z)+s*(.125*np.cos(6*z)-.17*z*z), y, z*(1+s*.24*x))
    model.add("Paw pads", leather, sphere([s*774, 1333, 13], [49, 18, 74], 32, 20, bean), palm)

    for j, name in enumerate(["Index", "Middle", "Ring", "Little", "Thumb"]):
        start, middle, end = [side+name+key for key in ("Proximal", "Intermediate", "Distal")]
        base, bend, tip = [model.origin[node] for node in (start, middle, end)]
        axis = tip-bend
        last = tip + axis*(1.36 if j < 4 else 1.1)
        knots = [[0, *(base-.45*axis)], [.25, *base], [.55, *bend], [.78, *tip], [1, *last]]
        def radius(v):
            d = np.maximum(.00001, 1-(2*v-1)**4)**.5
            return (41-1.3*j)*d, (40-1.*j)*d
        g = tube(knots, 19, 21, radius, (0,1,0))
        weights = skin([(.04, palm), (.31, start), (.6, middle), (.82, end)], g.v)
        def digit(p, u, v):
            return axis, 20*ease(tip[1]-26,tip[1]-8,p[:,1]), .44, 13
        coat.patch(g, weights, paint, digit, (67, 64), 1)
        model.add("Paw pads", leather, sphere(tip+[0,-31,0], [25, 13, 20], 18, 12), end)
        claw(model, nails, end, tip+.52*axis+[0, 14, 0],
             axis*(1.55 if j < 4 else 1.31)+[0, -24, 0], [0, 8, 0], 14)
