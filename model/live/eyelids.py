"""Two sliding lids per eye, fitted to cross sections of the S18 aperture."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from geom import smooth, lerp, linear, png, Path

# Horizontal distance from symmetry plane and heights above/below the
# tilted eye axis, in the unscaled S18 head's local millimetres.
CENTER = 36.37
HEIGHT = 177.15

def axis(x):
    return HEIGHT+.14*(x-CENTER)

# Ray intersections with the S18 through-opening at 0.05 mm vertical pitch.
profile = PchipInterpolator(
    [18,20,21,22,24,26,28,30,32,34,36,38,40,42,44,46,48,50,52,53,54,56],
    [[-2,-2],[-1,-4],[2,-7.15],[4,-8.49],[5.98,-10.07],[7.3,-11.15],
     [8.62,-11.63],[9.59,-11.76],[10.16,-11.64],[10.48,-11.52],[10.65,-11.5],
     [10.72,-11.33],[10.64,-11.01],[9.91,-10.74],[8.88,-10.47],[7.75,-10.0],
     [6.52,-8.93],[4.94,-6.76],[2.26,-4.14],[-.38,-1.53],[-1,-1],[-1,-1]])

def closure(x):
    top, low = profile(np.clip(x,18,56)).T
    height = top-low
    seam = low+(.17+.114*smooth(abs(x-CENTER),2,15))*height
    return top, low, seam


def build(mesh, surface, origin, sides):
    # The waterline has its own narrow strip of UVs. Its width stays
    # constant even as the rest of the membrane unfolds.
    u = np.linspace(0, 1, 192)
    shade = lerp(np.array([.038,.026,.024]), np.array([.88,.811,.742]),
                 smooth(u,.16,.29)[:,None])
    shade *= (.64+.36*smooth(u,.25,.6))[:,None]
    Path('Lids.png').write_bytes(png(linear(np.tile(shade,(8,1,1)))))
    points, triangles, uv, normals, ids, delta = [], [], [], [], [], []
    rows = np.r_[0., .35, .7, 1., np.linspace(1.2, 2, 13)]
    cols = 69
    for side, label in sides:
        for upper in (True,False):
            col = np.linspace(18.,55.,cols)
            top, low, seam = closure(col)
            midpoint = axis(col)
            # About 83% of central closure is upper-lid travel. Overlap
            # slightly at the end to prevent a bright slit at grazing angles.
            sign = 1 if upper else -1
            edge = (top if upper else low)-sign*.36
            edge_end = seam-sign*.42
            anchor = sign*15.
            t = np.maximum(0,rows[:,None]-1)
            rim = np.minimum(1,rows[:,None])
            x = np.tile(col,(len(rows),1))

            def pose(end):
                h = lerp(end+sign*1.04*rim, anchor,t)
                y = midpoint+h
                # The upper edge runs just ahead of the lower one. Roll
                # both back into the socket at the two corners and roots.
                relief = (.93 if upper else .55)+.33*np.sin(np.pi*t)
                z = surface(x,y)+relief-.13*(1-rim)**2
                z -= 2.3*smooth(t,.57,1)+2.4*smooth(abs(x-CENTER),14,19)
                return np.stack((side*x,y,z),axis=2).reshape(-1,3)

            v = pose(edge)
            moving = pose(edge_end)
            ix = np.arange((len(rows)-1)*cols)
            a = ix[ix%cols < cols-1]
            f = np.r_[np.c_[a,a+1,a+cols],np.c_[a+1,a+cols+1,a+cols]]
            if side*sign<0: f = f[:,::-1]
            triangles.append(f+sum(len(p) for p in points))
            points.append(v)
            delta.append(moving-v)
            ids.append(np.full(len(v),side))
            # Stable normals follow the convex insert, including the small
            # rolled lip. They don't depend on the folded panel's aspect.
            y = v[:,1].reshape(x.shape)
            zx = (surface(x+.05,y)-surface(x-.05,y))*10
            zy = (surface(x,y+.05)-surface(x,y-.05))*10
            n = np.stack((-side*zx,-zy-sign*.42*(1-rim),np.ones_like(x)),axis=2)
            n /= np.linalg.norm(n,axis=2,keepdims=True)
            normals.append(n.reshape(-1,3))
            uv.append(np.c_[np.broadcast_to(.25*rim+.75*t,x.shape).ravel(),np.full(x.size,.5)])

    disp = np.vstack(delta)
    which = np.concatenate(ids)
    keys = {'blink'+label.title():disp*(which==side)[:,None] for side,label in sides}
    mesh('Eyelids',np.vstack(points)+[0,origin,0],np.vstack(triangles),'Lids',
         np.vstack(uv),n=np.vstack(normals),keys=keys,part='Eyes')
