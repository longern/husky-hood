"""Local surface fairing in millimetres. Preserve the cut-outs and mesh connectivity."""
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates


def fade(x, start, end):
    t = np.clip((x-start)/(end-start), 0., 1.)
    return t*t*t*(10. + t*(6.*t-15.))


def envelope(u, v, depth, faces, region, us, vs):
    """Intersect a grid of parallel rays with the outermost wall."""
    ids = faces[region[faces].all(axis=1)]
    a, b, c = np.column_stack((u, v, depth))[ids].transpose(1, 0, 2)
    du, dv, dw = (b-a).T
    eu, ev, ew = (c-a).T
    det = du*ev-eu*dv
    lo = np.minimum(np.minimum(a[:, 1], b[:, 1]), c[:, 1])
    hi = np.maximum(np.maximum(a[:, 1], b[:, 1]), c[:, 1])
    grid = np.full((len(vs), len(us)), -np.inf)
    for row, y in enumerate(vs):
        k = (lo <= y) & (y <= hi) & (np.abs(det) > 1e-10)
        if not k.any():
            continue
        x0 = us[:, None] - a[k, 0]
        y0 = y - a[k, 1]
        s = (x0*ev[k] - y0*eu[k])/det[k]
        t = (y0*du[k] - x0*dv[k])/det[k]
        z = a[k, 2] + s*dw[k] + t*ew[k]
        hit = (s >= -1e-9) & (t >= -1e-9) & (s+t <= 1+1e-9)
        grid[row] = np.where(hit, z, -np.inf).max(axis=1)
    return grid


def filtered(h, sigma):
    # Normalize at the boundary of a sampled patch.
    valid = np.isfinite(h)
    w = gaussian_filter(valid.astype(float), sigma)
    return gaussian_filter(np.where(valid, h, 0.), sigma)/np.maximum(w, 1e-9)


def fair(vertices, faces):
    """Move both walls together along each ray, with a smooth return to the shell."""
    p = vertices.copy()
    x, y, z = vertices.T
    side = np.sign(x)
    u = np.abs(x)
    # Crown, on a 1 mm grid. Fair the deviation from a rounded vault so
    # that the transition from the head clearance to the ears is gradual.
    xs, zs = np.arange(-82, 83), np.arange(-89, 66)
    h = envelope(x, z, y, faces, y > 217, xs, zs)
    h = .5*(h + h[:, ::-1])
    vault = 289.9 - .0048*xs**2 - .0046*(zs[:, None]-4)**2
    residual = h - vault
    # Apply the broadest blend over the two creases just behind the roots.
    # Use a smaller kernel where the ears rise so their bases stay distinct.
    narrow = filtered(residual, (4.3, 4.5))
    broad = filtered(residual, (7.8, 8.3))
    new = narrow + fade(zs[:, None], 8, -25)*(broad-narrow)
    base = filtered(residual, .9)
    weight = (fade(u, 2, 18)*fade(u, 76, 47)*fade(z, -68, -36)*
              fade(z, 39, 6)*fade(y, 249, 272)*fade(y, 318, 288))
    k = weight > 0
    ij = [z[k]-zs[0], x[k]-xs[0]]
    # Project exterior vertices directly to the smooth patch to remove
    # the crease even where a vertex falls between two grid samples.
    surface = map_coordinates(base + vault, ij)
    outer = fade(np.abs(y[k]-surface), 1.55, .45)
    change = map_coordinates(new-base, ij) + outer*(surface-y[k])
    p[k, 1] += weight[k]*change

    # The oblique cheek plane remains single-valued as it rolls toward
    # the muzzle. Work along each horizontal section under the eyes.
    scale = np.sqrt(.5)
    t = (z-u)*scale
    r = (z+u)*scale
    ts, ys = np.arange(-75, 91), np.arange(80, 168)
    left = envelope(t, y, r, faces, (x < -3) & (r > 65), ts, ys)
    right = envelope(t, y, r, faces, (x > 3) & (r > 65), ts, ys)
    cheek = (left+right)*.5
    # Retain the cheek's volume on the lateral half of the patch, then
    # let it fall away toward the muzzle. Keep the eye rims stationary.
    delta = filtered(cheek, (5., 14.5)) - filtered(cheek, .9)
    delta += 1.8*np.exp(-((ts-3.)/26.)**2)
    limit = 164. + 10.*fade(u, 55, 69)
    weight = (fade(y, 101, 138)*fade(y, limit, 144)*fade(t, -29, 1)*
              fade(t, 68, 26)*fade(u, 24, 42)*fade(r, 70, 90))
    k = weight > 0
    d = scale*weight[k]*map_coordinates(delta, [y[k]-ys[0], t[k]-ts[0]])
    p[k, 0] += side[k]*d
    p[k, 2] += d
    return p
