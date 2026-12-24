"""Four plush finger pockets over the VRM's five articulated fingers.

All dimensions below are in the wrist frame, in millimetres. Coordinates
run from thumb to little finger, wrist to claw, and back of hand to palm.
"""
from dataclasses import dataclass
from types import SimpleNamespace

import numpy as np
from scipy.interpolate import CubicSpline

from coat import WHITE
from mesh import Grid, PI, colors, ease, mix, skin, tube, xyz


@dataclass(frozen=True)
class Pocket:
    digits: tuple
    centre: tuple  # centre of the exposed pink pad
    width: float   # half width of the fur shell
    pad: tuple     # half width, half length and lean (degrees)
    depth: float   # pad crown, measured from the wrist plane
    claw: tuple    # lateral and longitudinal offset of the tip
    joints: tuple


# The little finger shares the last pocket with the ring finger. Keep
# distinct bones for trackers that animate the two independently.
POCKETS = (
    Pocket(("Thumb",), (-87, 109), 34, (22.3, 29.5, 19), 86.8, (9.8, 59.7),
           ((-84, 16, 61.5), (-77, 88, 45), (-105, 122, 49))),
    Pocket(("Index",), (-34, 162), 44, (30.9, 34, 27), 65.7, (6, 65),
           ((-26, 100, 44), (-29, 143, 52), (-28, 165, 35))),
    Pocket(("Middle",), (36, 164), 43, (29.3, 32, -18), 67.4, (-23, 72),
           ((27, 105, 42), (31, 152, 50), (33, 177, 30))),
    Pocket(("Ring", "Little"), (92, 122), 33, (20.6, 27, -19), 70.4, (6, 59),
           ((74, 48, 46), (85, 95, 37), (92, 115, 30))),
)
# The black tips and the end of the plush pockets flex together over the
# two outer phalanges. A soft mitten cannot fold as tightly as a bare finger.
TIP_FLEX = .5
JOINTS = ("Proximal", "Intermediate", "Distal")


def axes(sign, x, y, z):
    return xyz(sign*y, -z, -x)


def finger_origins(side, sign, wrist):
    for pocket in POCKETS:
        for i, digit in enumerate(pocket.digits):
            for name, (x, y, z) in zip(JOINTS, pocket.joints):
                offset = (2*i+1-len(pocket.digits))*6
                yield side+digit+name, wrist+axes(sign, x+offset, y, z)


def influence(pocket):
    # Keep the outer pad plump when a VRM player folds only one finger.
    # Equal skin weights collapse a shared fingertip at opposing angles.
    return zip(pocket.digits, (1.,) if len(pocket.digits) == 1 else (.91, .09))


def mitt_weights(side, pocket, height):
    """Match the knit shell, pad, and fibres across moving seams."""
    h = pocket.centre[1]
    bands = skin([(h-90, "Hand"), (h-48, JOINTS[0]), (h-23, JOINTS[1]),
                  (h+3, JOINTS[2])], height)
    if pocket.digits[0] != "Thumb":
        bands["Intermediate"] += (1-TIP_FLEX)*bands["Distal"]
        bands["Distal"] *= TIP_FLEX
    weights = {side+"Hand": bands.pop("Hand")}
    for digit, share in influence(pocket):
        for name, weight in bands.items():
            weights[side+digit+name] = weight*share
    return weights


def pad_material(model):
    # Reuse the existing fine velvet weave, with its own warmer tint and
    # a broader specular lobe than the nose leather. Soles stay dark.
    mat = model.material("Tiger • Blush minky", roughness=.48)
    m = model.doc["materials"]
    m[mat]["pbrMetallicRoughness"]["baseColorTexture"] = (
        m[model.velvet]["pbrMetallicRoughness"]["baseColorTexture"])
    model.doc["extensionsUsed"].append("KHR_materials_sheen")
    m[mat]["extensions"] = {"KHR_materials_sheen": {
        "sheenColorFactor": [.39, .27, .25], "sheenRoughnessFactor": .64}}
    return mat


def closed_curve(points):
    return CubicSpline(np.linspace(0, 1, len(points)+1), [*points, points[0]], bc_type="periodic")


# A soft central crown, low rounded wings and a shallow double heel.
PALM = closed_curve([(0, 45.5), (-27, 39.5), (-53, 27), (-70, 9),
                     (-73, -9), (-66, -27), (-44, -38), (-21, -37),
                     (0, -34.5), (24, -37.5), (47, -35), (65, -26),
                     (73, -10), (71, 11), (56, 27), (29, 38)])


def cap(grid, *poles):
    """Keep the UV fan, omitting degenerate faces and their unused vertices."""
    faces = grid.tri
    for pole in poles:
        faces = faces[np.sum(grid.v[faces] == pole, axis=1) < 2]
    used, indices = np.unique(faces.ravel(), return_inverse=True)
    return SimpleNamespace(surface=grid.surface, tri=indices.reshape(-1, 3),
                           p=grid.p[used], n=grid.n[used], uv=grid.uv[used],
                           u=grid.u[used], v=grid.v[used])


def hand(model, coat, sign, side, nails, blush):
    palm = side+"Hand"
    origin = model.origin[palm]
    model.nodes[model.ids[palm]]["extras"] = {"tigerMitt": True}

    def place(x, y, z):
        return origin+axes(sign, x, y, z)

    def local(p):
        x, y, z = (p-origin).T
        return -z, sign*x, -y

    def pocket_pair(pocket):
        main = pocket is None
        if main:
            x0, y0, peak, rise = 0, 73, 91.3, 25
            yc, zc, width, height, depth = 35, -3, 105, 107, 71

            def rim(u):
                return PALM(u).T
        else:
            x0, y0 = pocket.centre
            peak, rise = pocket.depth, 17
            width = pocket.width
            height = width+35
            yc = y0-25
            thumb = pocket.digits[0] == "Thumb"
            zc = 14 if thumb else 5
            depth = width+3
            w, h, tilt = pocket.pad
            tilt = np.deg2rad(tilt)

            def rim(u):
                a = 2*PI*u
                x, y = -w*np.sin(a)*(1-.10*np.cos(a)), h*np.cos(a)
                return x*np.cos(tilt)+y*np.sin(tilt), y*np.cos(tilt)-x*np.sin(tilt)

        def outline(u):
            # Small variations in tension along the stitch, shared by
            # the padding and the fur so there is no geometric crack.
            a, b = rim(u)
            t = 2*PI*u
            gather = 1+.008*np.sin(7*t+x0)+.006*np.sin(13*t+y0)
            return a*gather, b*gather

        def binding(g):
            y = local(g.p)[1]
            if main:
                return skin([(-49, side+"LowerArm"), (26, palm)], y)
            return mitt_weights(side, pocket, y)

        # The white shell and the inset share an entire boundary, including
        # weights. A padded roll hides the seam when the fingers bend.
        def seam(x, y):
            return peak-rise-.113*y-(.0013 if main else .0036)*(x*x+y*y)

        def dome(u, v):
            angle = .5*PI*v
            a, b = outline(u)
            x, y = a*np.cos(angle), b*np.cos(angle)
            z = seam(x, y)+rise*np.sin(angle)
            return place(x0+x, y0+y, z)

        def shell(u, v):
            a, b = outline(u)
            # Project rays from the pad centre onto the outside of the
            # stuffed finger. Interpolate between the two nested outlines.
            offset = (y0-yc)/height
            dx, dy = a/width, b/height
            m, n = dx*dx+dy*dy, offset*dy
            t = (np.sqrt(n*n+m*(1-offset*offset))-n)/m
            ax, ay = x0+a*t, y0+b*t
            back = np.minimum(1., v/.46)*.5*PI
            edge = np.maximum(0., (v-.46)/.54)*.5*PI
            x = x0+(ax-x0)*np.sin(back)+(x0+a-ax)*(1-np.cos(edge))
            y = yc+(ay-yc)*np.sin(back)+(y0+b-ay)*(1-np.cos(edge))
            turned = ease(.85, 1., v)
            z = zc-depth*np.cos(back)+(seam(a,b)-zc+6.8)*np.sin(edge)-6.8*turned
            return place(x, y, z)

        def paint(p, u, v):
            # The compressed fibres in the seam are a warmer cream.
            shade = 1-.44*ease(.88, 1., v)-.015*ease(.43,.84,v)
            return WHITE*shade[:, None]

        def groom(p, u, v):
            x, y, z = local(p)
            drift = .13*np.sin(x*.11+y*.026)+.12*np.cos(y*.085-x*.02)
            turn = ease(.68,.95,v)
            if main:
                cuff = ease(56, 13, y)*ease(-40, -5, z)
                length = 30-16*ease(.49,.76,v)
                length += cuff*ease(.9,.67,v)*(7+4*np.sin(x*.078+y*.22))
                flow = axes(sign, .42*x/104+drift*(1+cuff), 1-2*cuff, -.12)
                width = 13-5*ease(.49,.76,v)
            else:
                # Skip the lining buried inside the base of the palm.
                length = (24-16*ease(.5,.77,v))*ease(y0-65, y0-46, y)
                flow = axes(sign, .28*(x-x0)/32+drift*1.5, 1, .04)
                width = 12-4*ease(.54,.78,v)
            inward = axes(sign, (x0-x)/45+drift, (y0-y)/31, .09)
            if main:
                turn *= 1-.98*cuff
            return (mix(flow, inward, turn), length*(1-.5*ease(.85,1,v)),
                    .47-.18*ease(.6,.92,v), width*(1-.4*turn))

        cols = 56 if main else 36
        cover = cap(Grid(cols, 28, shell, flip=sign < 0), 0)
        coat.patch(cover, binding(cover), paint, groom,
                   (300, 156) if main else (174, 112), 2.1 if main else 1.94, plush=True)

        # Fine flyaways along the rolled hem soften the transition to
        # the much shorter nap on the pressed, pink side.
        fringe = Grid(cols, 6, lambda u, v: shell(u, .87+.13*v), flip=sign < 0)

        def roll(p, u, v):
            x, y, _ = local(p)
            return axes(sign, (x0-x)/48, (y0-y)/35, .16), 10-2.5*v, .69, 5.2

        if coat.scale > 0:
            coat.grow(fringe, model.weights(binding(fringe), len(fringe.p)),
                      lambda p, u, v: WHITE*1.10, roll, 8., "Pelt", plush=True)

        pad = cap(Grid(cols, 15, dome, flip=sign < 0), 1)
        x, y, _ = local(pad.p)
        size = 162 if main else 88
        pad.uv = np.column_stack([.50+(x-x0)/size, .50-(y-y0)/size])
        # Directional, brushed pile. The velvet turns paler on its crown.
        bloom = ease(.11, .84, pad.v) + .72*(y-y0)/size
        c = mix(colors("ef9fa2"), colors("ffd1d2"), np.clip(bloom, 0, 1))
        c *= (.8+.20*ease(-.28,.075,(y-y0)/size))[:,None]
        c = mix(colors("ce8687"), c, ease(0, .18, pad.v))
        model.add("Paw pads", blush, pad, binding(pad), c)
        if main:
            return

        outer = len(pocket.digits) > 1
        dx, dy = pocket.claw

        def radius(v):
            k = np.maximum(0., 1-(2*v-1)**2)**.54*(1.36-.97*v)
            if outer:
                k *= .88
            return 16*k, 13*k

        # Bow both outside claws away from their neighbours where the
        # finger pockets meet, then taper back towards the tip.
        bow = -8 if thumb else 9 if outer else 0
        path = [[0, *place(x0+(8 if outer else 0), y0+14, zc-1)],
                [.48, *place(x0+.46*dx+bow, y0+dy*.71, zc+(2 if outer else 0))],
                [1, *place(x0+dx, y0+dy, zc+(23 if thumb else 16))]]
        g = cap(tube(path, 19, 17, radius), 0, 1)
        # Same end weights as the fingertip so the claw root stays seated.
        model.add("Claws", nails, g, mitt_weights(side, pocket, y0+dy))

    pocket_pair(None)
    for pocket in POCKETS:
        pocket_pair(pocket)
