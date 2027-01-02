"""Oversized padded feet with curved claws."""
import numpy as np
from scipy.spatial import ConvexHull

from coat import WHITE
from mesh import ease, skin, sphere, tube, xyz


def claw(model, material, bone, root, span, bow, size):
    def radius(v):
        r = np.sqrt(np.maximum(.0001, 1-(2*v-1)**2))*(1.32-.91*v)
        return size*r, .91*size*r
    root, span = np.array(root), np.array(span)
    path = [[0, *root], [.44, *(root+.44*span+bow)], [1, *(root+span)]]
    g = tube(path, 16, 18, radius, (0, 1, 0))
    model.add("Claws", material, g, bone, color=1.)
    return g.p


def support_profile(samples, ankle, toes):
    """Approximate the support plane of a rolling, flexing boot in millimetres."""
    surface = np.unique(np.concatenate(samples), axis=0)
    p, weight = surface[:, :3]-ankle, surface[:, 3]
    pitch, tilt = np.meshgrid(np.linspace(-.93, 1.98, 92), np.linspace(-np.pi/2, np.pi/2, 31))
    normals = xyz(np.sin(tilt), np.cos(pitch)*np.cos(tilt),
                  -np.sin(pitch)*np.cos(tilt)).reshape(-1, 3)
    keep = [(p @ normals[np.argmax(normals[:, 1])]).argmin()]
    pivot = toes-ankle
    for angle in np.radians([0, -20, 20]):
        c, s = np.cos(angle), np.sin(angle)
        rotation = np.array([[1, 0, 0], [0, c, s], [0, -s, c]])
        posed = p+((p-pivot) @ rotation+pivot-p)*weight[:, None]
        # Only hull vertices can touch a plane. Retain the worst missing
        # support until the sampled planes agree to within one millimetre.
        hull = ConvexHull(posed).vertices
        support = posed[hull] @ normals.T
        actual = support.min(0)
        best = (posed[keep] @ normals.T).min(0)
        while True:
            error = best-actual
            if error.max() <= .8:
                break
            index = support[:, error.argmax()].argmin()
            keep.append(hull[index])
            best = np.minimum(best, support[index])
    return {"footSupport": np.round(p[keep], 2).tolist(),
            "footSupportToeWeights": np.round(weight[keep], 4).tolist()}


def foot(model, coat, s, side, nails, leather):
    # A broad rounded heel; each toe has its own projection and claw.
    foot = side+"Foot"
    toes = side+"Toes"
    samples = []

    def support_points(p, toe=0.):
        if s == 1:
            samples.append(np.column_stack((p, np.broadcast_to(toe, len(p)))))
    def frost(p, u, v):
        x, y, z = p.T
        return WHITE*(.72+.28*ease(10, 68, y))[:, None]

    def comb(p, u, v):
        x, y, z = p.T
        length = 33*ease(12, 60, y)*(1-.36*ease(215, 307, z))
        return xyz((x-s*205)*.0041, -.88, .51+.002*z), length, .32, 19

    def boot(x, y, z):
        press = ease(.11, -.76, y)
        return xyz(x*(1+.14*z-.16*y+.16*press)+s*.25*z,
                   np.maximum(y, -.78), z*(1+.12*press)-.22*y)

    g = sphere([s*207, 91, 18], [157, 114, 203], 46, 29, boot)
    weights = skin([(54, foot), (183, toes)], g.p[:,2])
    support_points(g.p, weights[toes])
    coat.patch(g, weights, frost, comb, (236, 184), .91)
    sole = sphere([s*202, 7, 10], [108, 7, 106], 30, 14)
    model.add("Paw soles", leather, sole, foot)
    support_points(sole.p)
    for i, offset in enumerate((-123, -41, 41, 124)):
        x0 = s*(238+offset)
        z0 = (163, 209, 204, 138)[i]
        w = (55, 61, 61, 54)[i]
        # A single padded slipper spreads over the sole. The shorter
        # outside digits tuck into the dome over the ball of the foot.
        rise = (83, 90, 87, 77)[i]
        def toe(x, y, z):
            press = ease(.26, -.78, y)
            return xyz(x*(1+.16*press)+.18*s*offset*z/115,
                       np.maximum(y, -.82), z*(1+.12*press)+.05*y)
        g = sphere([x0, rise*.82+1, z0], [w, rise, 105], 24, 18, toe)
        def nap(p, u, v):
            x, y, z = p.T
            across = x-x0-s*offset*.0017*(z-z0)
            margin = ease(9, 26, abs(across))
            cut = ease(49, 96, z-z0)
            length = (30-cut*(22-15*margin))*ease(14, 44, y)
            return xyz(.015*across+s*.0014*offset, -.98, .54), length, .35, 15
        coat.patch(g, toes, frost, nap, (86, 78), .61)
        pad = sphere([x0, 6, z0+11], [38, 6, 48], 22, 12)
        model.add("Paw soles", leather, pad, toes)
        support_points(g.p, 1.)
        support_points(pad.p, 1.)
        # Keep the forward support of the two middle claws when kneeling.
        dip = (5, 0, 0, 10)[i]
        nail = claw(model, nails, toes, [x0+s*.041*offset, 132-dip, z0+44],
                    [s*.21*offset, -105, 92], [0, 6, 17], 15.5-.17*dip)
        support_points(nail, 1.)
    if s == 1:
        hints = support_profile(samples, model.origin[foot], model.origin[toes])
        model.nodes[model.ids[foot]]["extras"] = hints
