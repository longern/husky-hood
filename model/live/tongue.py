"""S18 tongue correctives in fitted avatar space, millimetres, Y up."""
import numpy as np

CHANNELS = ('tongueLift', 'tongueOut', 'tongueLeft', 'tongueRight', 'tongueUp', 'tongueDown', 'tongueCurlUp', 'tongueCurlDown')


def smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0., 1.)
    return t*t*(3.-2.*t)


def shapes(rest, opened):
    """Slide over the incisors before letting the free tip drop or turn."""
    _, y, z = rest.T
    t = (z-z.min()) / np.ptp(z)
    px, py, pz = opened.T
    # Keep the original sulcus, roll and elliptical section of the tongue.
    # Anchor the root. Narrow the neck between the two rows of canines.
    h = y-(1574.1-1.43*t)
    root = smooth(.06,.47,t)
    # Recover the transverse parameter of the elliptical sections in
    # oral.py. A dog's tongue spreads over the incisors into a broad,
    # shallow trough. Keep the sides nearly parallel before the rounded end.
    q = 2*t-1
    radius = (11.8*(1-.32*q) + 1.25*smooth(.28,-.20,q))*1.19*np.sqrt(1-q*q)
    lateral = px/np.maximum(radius, .1)

    def extend(reach):
        zz = pz+reach*smooth(.11,.97,t)
        throat = smooth(141,171,zz)
        free = smooth(184,219,zz)
        width = 12.8+6.2*smooth(178,211,zz)
        end = zz.max()-zz
        cap = np.sqrt(1-np.maximum(0.,1-end/14.)**2)
        xx = px*(1-throat) + lateral*width*cap*throat
        mid = 1563.3-2.2*smooth(153,186,zz)-2.7*smooth(185,215,zz)
        if reach > 32:
            mid -= 2.45*smooth(155,185,zz)+4.7*smooth(189,216,zz)+36*smooth(207,248,zz)
        trough = (1.7*lateral**2-1.0*np.exp(-(xx/2.1)**2)*smooth(0,4,h))*cap
        # Cup the sides over the lower canines instead of cinching
        # the whole tongue at the narrowest point of the arch.
        wing = smooth(5.,12.,np.abs(xx))*smooth(156,176,zz)*smooth(198,184,zz)
        yy = py + root*(mid + h*(.68+.31*free) + trough + 5.3*wing - py)
        return np.column_stack((xx, yy, zz))

    first = extend(32.)
    full = extend(61.)
    bend = smooth(201,244,full[:,2])
    # Side channels are additive on the extended surface only.
    side = np.column_stack((13*bend, 1.8*bend, -2.3*bend))
    # Bend the unsupported part beyond the incisors. The extra reach
    # when straightening follows the tangent of the S18 lip plane.
    arc = smooth(211, 243, full[:,2])
    up = np.column_stack((np.zeros_like(arc), 42*arc, 12.5*arc))
    down = np.column_stack((np.zeros_like(arc), -14*arc, -4.2*arc))
    # Curl changes the tangent of the distal third only. The midline
    # stays anchored, even if the whole tongue is tilted or swept sideways.
    end = smooth(222, 243, full[:,2])
    curl_up = np.column_stack((np.zeros_like(end), 18*end, 2.8*end))
    curl_down = np.column_stack((np.zeros_like(end), -11*end, -3*end))
    return dict(zip(CHANNELS, [first-opened, full-opened, side, side*[-1,1,1],
                               up, down, curl_up, curl_down]))


def normal_changes(rest, faces, keys):
    """Normals add on top of the open jaw, then the extended tongue."""
    def normals(v):
        a, b, c = v[faces].transpose(1, 0, 2)
        out = np.zeros_like(v)
        np.add.at(out, faces.ravel(), np.repeat(np.cross(b-a, c-a), 3, axis=0))
        return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1.e-12)
    opened = rest+keys['open']
    result = {}
    for key in CHANNELS:
        base = opened if key in CHANNELS[:2] else opened+keys['tongueOut']
        result[key] = normals(base+keys[key])-normals(base)
    return result
