"""Parametric surfaces in mm. u runs around the cross-section, v along the limb."""
import numpy as np
from scipy.interpolate import CubicSpline

PI = np.pi


def xyz(x, y, z):
    return np.stack(np.broadcast_arrays(x, y, z), axis=-1)


def unit(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-10)


def ease(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t*t*(3-2*t)


def mix(a, b, f):
    t = np.asarray(f)[..., None]
    return a*(1-t) + b*t


def curve(points):
    p = np.asarray(points)
    return CubicSpline(p[:, 0], p[:, 1:], bc_type="natural")


def colors(hex_code):
    c = np.frombuffer(bytes.fromhex(hex_code), np.uint8).astype(float) / 255
    return np.where(c < .04045, c/12.92, ((c+.055)/1.055)**2.4)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.rint(255*np.where(c < .0031308, 12.92*c, 1.055*c**(1/2.4)-.055)).astype('u1')


def skin(profile, t):
    """Smooth transitions through overlapping, consecutive bones."""
    stations, names = zip(*profile)
    t = np.broadcast_to(t, np.shape(t))
    masks = [ease(a, b, t) for a, b in zip(stations, stations[1:])]
    result = {}
    for name, w in zip(names, np.diff(np.array([np.ones_like(t), *masks, np.zeros_like(t)]), axis=0)):
        result[name] = result.get(name, 0) - w
    return result


class Grid:
    def __init__(self, cols, rows, surface, flip=False, wrap=True):
        self.cols, self.rows = cols, rows
        self.u, self.v = np.meshgrid(np.linspace(0, 1, cols+1), np.linspace(0, 1, rows+1))
        self.u, self.v = self.u.ravel(), self.v.ravel()
        self.surface = surface
        self.p = surface(self.u, self.v)
        self.uv = np.column_stack((self.u, self.v))
        self.wrap = wrap
        self.flip = flip
        i = np.arange((cols+1)*(rows+1)).reshape(rows+1, cols+1)[:-1, :-1].ravel()
        self.tri = np.column_stack((i, i+1, i+cols+1, i+1, i+cols+2, i+cols+1)).reshape(-1, 3)
        if flip:
            self.tri = self.tri[:, ::-1]
        self.normals()

    def normals(self):
        self.n = self.normals_at(self.p)
        return self

    def normals_at(self, points):
        p = points.reshape(self.rows+1, self.cols+1, 3)
        dv, du = np.gradient(p, axis=(0, 1))
        if self.wrap:
            du[:, -1] = du[:, 0] = .5*(p[:, 1]-p[:, -2])
        n = unit(np.cross(du, dv))
        if not self.wrap:
            # A shared point closes the inner and outer canthi. Copy
            # the adjacent normals only along zero-length end sections.
            for k, neighbour in [(0, 1), (-1, -2)]:
                singular = np.linalg.norm(n[:, k], axis=1) < .01
                n[singular, k] = n[singular, neighbour]
        for k in (0, -1):
            if self.wrap and np.max(np.ptp(p[k], axis=0)) < 1:
                n[k] = unit(np.mean(n[1 if k == 0 else -2], axis=0))
        return n.reshape(-1, 3) * (-1 if self.flip else 1)


def sphere(centre, radius, cols=32, rows=20, warp=None):
    def surface(u, v):
        a, b = 2*PI*u, PI*(v-.5)
        p = xyz(np.sin(a)*np.cos(b), np.sin(b), np.cos(a)*np.cos(b))
        if warp is not None:
            p = warp(*p.T)
        return p*radius + centre
    return Grid(cols, rows, surface)


def tube(points, n, m, radius, reference=(0, 0, 1)):
    """Sweep a circular or elliptical section about a curved path."""
    line = curve(points)
    def surface(u, v):
        tangent = unit(line(v, 1))
        x = unit(np.cross(tangent, reference))
        z = np.cross(x, tangent)
        a = 2*PI*u
        w, d = radius(v)
        return line(v)+x*(w*np.sin(a))[:, None]+z*(d*np.cos(a))[:, None]
    return Grid(n, m, surface)
