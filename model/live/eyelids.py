"""Sliding eyelids fitted to the printed S18 eye, in local hood millimetres."""
import numpy as np
from scipy.interpolate import LinearNDInterpolator, PchipInterpolator
from scipy.ndimage import gaussian_filter
from geom import smooth, lerp, linear, png, Path, source

CENTER = 36.37
HEIGHT = 177.15


def axis(x):
    return HEIGHT + .14*(x-CENTER)


# Inner margins of the original black liner, sampled in front projection.
# Each row gives the upper and lower heights at the same horizontal station.
# The ivory surround belongs to the lids. The larger shell cutout stays put.
margin = PchipInterpolator(
    [23.44, 24, 25, 26, 27, 28, 30, 32, 34, 36.37, 38, 40, 42, 44, 46, 47, 48, 49, 50.1],
    [[168.18,168.18], [169.88,167.94], [172.03,168.17], [174.37,168.48],
     [176.17,168.74], [177.71,168.94], [180.12,169.17], [182.36,169.04],
     [183.86,168.57], [184.71,168.39], [184.97,168.48], [184.83,168.94],
     [183.98,169.93], [182.88,171.47], [182.04,173.33], [181.71,174.25],
     [180.7,175.9], [179.48,177.23], [178.48,178.48]])


def closure(x):
    top, low = margin(np.clip(x, *margin.x[[0,-1]])).T
    # Both panels terminate at the same two fixed canthi. Most of the
    # movement is above the pupil, with a small lower-lid lift.
    u = np.clip((x-margin.x[0])/np.ptp(margin.x), 0, 1)
    # A smooth closed seam independent of the open lower lid's tear notch.
    seam = lerp(margin(margin.x[0])[0], margin(margin.x[-1])[0], .44*u + .56*u**2.8)
    return top, low, seam


def lid_texture():
    # Sample only the front of the printed PVC. Re-triangulating its samples
    # spans every perforation and excludes the dark walls and backing.
    meta = {}
    points, _, _, ink = source('Husky-EyeMesh-S18', extras=meta)
    count = meta['frontVerticesPerEye']
    sample = LinearNDInterpolator(points[:count, :2], ink[:count])
    y, x = np.mgrid[196:158:608j, 18:55:592j]
    top, low, _ = closure(x.ravel())
    dist = np.maximum(y-top.reshape(y.shape), low.reshape(y.shape)-y)
    # Feather the printed perimeter into the unprinted skin. This avoids
    # carrying the hard edge of the PVC cut line across a closed eyelid.
    color = sample(x, y)
    valid = np.isfinite(color[:,:,0])
    def blur(z, sigma):
        return gaussian_filter(z, (sigma,sigma,0))
    ink = np.array([.008,.005,.005])
    ivory = np.array([.765,.692,.632])
    color = np.where(valid[:,:,None], color, ivory)
    weight = blur(valid[:,:,None].astype(float), 9)
    ends = smooth(x,22.58,23.45)*smooth(x,50.9,50.08)
    base = lerp(ivory, color, weight*smooth(dist,6,2.9)[:,:,None])
    base = lerp(blur(base, 5), blur(base,1.6), smooth(dist,3,.75)[:,:,None])
    base = lerp(base, ink, (smooth(dist,.57,.15)*ends)[:,:,None])
    color = lerp(ivory, base, (smooth(x,19.6,23.1)*smooth(x,53.3,50.1))[:,:,None])
    # Carry the darker inner corner and a soft shadow under the brow
    # through to the concealed roots instead of leaving a bright cut edge.
    medial = smooth(x, 29, 20)
    under_brow = smooth(y-axis(x), -7, 9)
    falloff = (.94-.32*under_brow)*(.98-.64*medial)*(.91+.09*weight[:,:,0])
    color *= falloff[:,:,None]
    Path('Lids.png').write_bytes(png(linear(color)))


def temporal_support(x, y):
    # On the far eye at 30–45°, the cylindrical tangent recedes behind
    # the lower temple. Continue the lid under the rim instead of exposing
    # the gap, leaving both the central cornea and pupil depth unchanged.
    t = np.maximum(0, x-45)
    return t*t/(t+4) * (.22 + .18*smooth(y, 172, 168)) * smooth(x, 48, 52.6) + 2.25*smooth(x,50.7,55)


def build(mesh, surface, origin, sides):
    lid_texture()
    points, triangles, uv, normals, ids, delta = [], [], [], [], [], []
    # Put a column exactly on each corner, sharing the same X coordinates
    # on both lids. The extension past the canthi stays under the bevel.
    col = np.interp(np.arange(69), [0,10,34,59,68], [18,23.44,CENTER,50.1,55])
    cols = len(col)
    top, low, seam = closure(col)
    height = top-low
    active = smooth(height, 0, 4)
    rows = np.r_[0., .25, .5, .75, 1., np.linspace(1+1/12, 2, 12)][:,None]
    t = np.maximum(0, rows-1)
    rim = np.minimum(1, rows)
    x = np.broadcast_to(col, (len(rows), cols))
    for side, label in sides:
        for upper in (True, False):
            sign = 1 if upper else -1
            edge = top if upper else low
            anchor = axis(col) + sign*16
            band = np.minimum(5.2, abs(anchor-edge)*.95)
            # Compress the thicker liner near the tear duct more strongly.
            fold = PchipInterpolator([21,23.44,26,30,34,39,43,47,50.1,52],
                  [1,.43,.21,.31,.57,.67,.48,.53,.72,1])(np.clip(col,21,52))

            def pose(closed):
                # Roll the liner inward instead of stretching its colour
                # across the whole blink. The upper lid passes in front.
                end = seam-sign*.20*active if closed else edge
                width = band*fold if closed else band
                y = lerp(end+sign*width*rim, anchor, t)
                relief = .53 + .17*sign*active + .18*np.sin(np.pi*t)
                z = surface(x,y)+temporal_support(x,y)+relief-.09*(1-rim)**2
                z -= .46*smooth(t,.62,1)+.24*smooth(abs(x-CENTER),16,19)
                return np.stack((side*x,y,z),axis=2).reshape(-1,3)

            v = pose(False)
            moving = pose(True)
            ix = np.arange((len(rows)-1)*cols)
            a = ix[ix%cols < cols-1]
            f = np.r_[np.c_[a,a+1,a+cols],np.c_[a+1,a+cols+1,a+cols]]
            if side*sign<0: f = f[:,::-1]
            triangles.append(f+sum(len(p) for p in points))
            points.append(v)
            delta.append(moving-v)
            ids.append(np.full(len(v),side))
            y = v[:,1].reshape(x.shape)
            zx = (surface(x+.05,y)-surface(x-.05,y))*10
            zy = (surface(x,y+.05)-surface(x,y-.05))*10
            zx += (temporal_support(x+.05,y)-temporal_support(x-.05,y))*10
            zy += (temporal_support(x,y+.05)-temporal_support(x,y-.05))*10
            n = np.stack((-side*zx,-zy-sign*.22*(1-rim)*active,np.ones_like(x)),axis=2)
            n /= np.linalg.norm(n,axis=2,keepdims=True)
            normals.append(n.reshape(-1,3))
            uv.append(np.c_[(abs(v[:,0])-18)/37, (196-v[:,1])/38])

    disp = np.vstack(delta)
    which = np.concatenate(ids)
    keys = {'blink'+label.title():disp*(which==side)[:,None] for side,label in sides}
    mesh('Eyelids', np.vstack(points)+[0,origin,0], np.vstack(triangles), 'Lids',
         np.vstack(uv), n=np.vstack(normals), keys=keys, part='Eyes')
