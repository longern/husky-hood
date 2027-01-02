"""Inset amber eye inserts with a shaded return, fur and a moving felt rim."""
import numpy as np

from head import H, EYE_STEPS, edge, shell
from mesh import Grid, PI, xyz, ease, mix, srgb, colors, unit
from coat import WHITE, INK, velvet_uv


def iris_texture():
    """Printed pigment and glints. The viewer shades the clear surface."""
    yy, xx = np.mgrid[:512, :512]
    x = (xx-256)/256*74
    y = (256-yy)/256*74
    angle = np.arctan2(y, x)
    grain = np.random.default_rng(450).standard_normal(x.shape)
    # Long radial streaks divide the pigment without making a row of spokes.
    r0 = np.hypot(1.055*x, y-.25)/40.8
    phase = angle+.026*np.cos(11*angle+.9*r0)+.012*np.sin(21*angle-3*r0)
    rays = sum(np.sin(phase*n+.35*np.sin(r0*n*.18)+n)
               for n in [17, 31, 56, 89, 151, 229])
    r = r0+.008*np.sin(9*angle+.5)+.004*np.sin(16*angle)+.002*rays
    pupil = np.hypot(x, (y-.7)*.962)/19.9
    # The amber band wraps under the pupil. The pale, pearly return
    # belongs near the outside of the insert, beyond the warm band.
    ochre = mix(colors("673424"), colors("c18436"), ease(.43,.7,r))
    low = ease(2,-26,y-.078*x+.42*rays)
    ochre = mix(ochre, colors("dcc282"), low*ease(.41,.59,r))
    iris = mix(ochre, colors("b6b4c0"), low*ease(.56,.76,r+.007*rays))
    iris = mix(iris, colors("54281b"), ease(-8,21,y)*.95)
    iris *= (1+.036*rays*ease(.44,.62,r)+.039*grain)[:,:,None]
    limbus = mix(colors("431e1e"), colors("77768f"), ease(6,-38,y))
    iris = mix(iris, limbus, ease(.8,.963,r))
    ink = mix(colors("362e30"), colors("1e1a20"), ease(-22,8,y))
    ink = mix(ink, colors("39384c"), .61*ease(5,17,y))
    iris = mix(ink, iris, ease(.90,1.12,pupil+.007*rays))
    sclera = mix(colors("dbe6fb"), colors("947785"), ease(-30,27,y))
    sclera *= (.80+.20*ease(.97,1.13,r0))[:,:,None]
    eye = mix(iris, sclera, ease(.977,1.024,r))
    # Leave a small, subdued catchlight in the artwork for unlit players.
    # The larger reflection comes from the surface and follows the camera.
    glint = (abs((x+8.7-.13*(y-16))/7.2)**2.46+abs((y-17.9-.21*x)/5.65)**2.46)**(1/2.46)
    eye = mix(eye, colors("fff4eb"), .31*ease(1.12,.58,glint)+.038*ease(1.9,.61,glint))
    lower = np.hypot((x-22.8)/4.3,(y+17-.39*(x-23))/3.7)
    eye = mix(eye, colors("fff1de"), .24*ease(1.03,.25,lower))
    weave = np.sin(x*4.6+y*.23)*np.sin(y*4.6-x*.23)
    return srgb(eye*(1+.081*weave+.020*grain)[:,:,None])


def insert(x, y):
    # A nearly planar print, canted towards the temple. It sits just
    # inside the opening so the iris is visible across the cheek in
    # profile and a sliver of the pale return appears at the bridge.
    dx = x-74
    return 176.8-.494*dx-.0018*dx**2-.0018*(y+10)**2


def lens_mesh(surface, flip):
    """Weld the two ends of each ring and fan into one central vertex.

    Lens UVs are planar, so neither the seam nor the pole needs duplicate
    vertices in the exported mesh or any of its four gaze targets.
    """
    lens = Grid(2*EYE_STEPS, 20, surface, flip=flip)
    indices = np.arange(len(lens.p)).reshape(lens.rows+1, lens.cols+1)
    indices[:, -1] = indices[:, 0]
    indices[-1, :] = indices[-1, 0]
    faces = indices.ravel()[lens.tri]
    valid = np.all(np.diff(np.sort(faces, axis=1), axis=1) != 0, axis=1)
    used, remap = np.unique(faces[valid], return_inverse=True)
    lens.tri = remap.reshape(-1, 3)
    lens.p, lens.u, lens.v = lens.p[used], lens.u[used], lens.v[used]
    return lens


def eyes(model, coat):
    eye = model.material("Tiger • Amber iris", image=iris_texture(), roughness=.20)
    # Clear-coated mesh print. The optional glTF factor softens panel
    # reflections without requiring a special lamp or a runtime shader.
    model.doc["extensionsUsed"].append("KHR_materials_specular")
    model.doc["materials"][eye]["extensions"] = {"KHR_materials_specular": {"specularFactor": .52}}
    skin = model.velvet
    for s, blink in [(1, "blinkLeft"), (-1, "blinkRight")]:
        def disk(u, v, gx=0, gy=0):
            # From the fixed perimeter to the optical centre. Radial rings
            # avoid the narrow strips that fold over at the two canthi
            # when horizontal and vertical expressions are mixed.
            x, low, high, *_ = edge(2*np.minimum(u, 1-u))
            y = np.where(u <= .5, low, high)
            rate = 1.45*v
            shift = np.where(rate < .82, rate, 1-np.maximum(1.18-rate,0)**2/.72)
            y = y*(1-v)-10*v+gy*shift
            x = x*(1-v)+80*v+s*gx*shift
            return xyz(s*x, H+y, insert(x, y))

        globe = lens_mesh(disk, flip=s<0)
        globe.uv = np.clip(.5+(globe.p[:, :2]-[s*71.8, H-8])*[1/142, -1/147], 0, 1)
        # Normals for a shallow clear lens in front of the recessed print.
        # They move with the skinned eye even in a generic glTF viewer.
        lens = 148*(globe.uv-.5)
        # Shape the optical dome about the pupil. The eye frame is
        # canted further out than the forward-facing gaze of each dome.
        globe.n = unit(xyz(.325*s+.238*np.tanh(lens[:,0]/17), -lens[:,1]*.0138, 1))
        # Sidewall contact follows the outer fold. Keep the top of
        # the iris clear as the lid moves across it.
        outer = ease(95, 127, abs(globe.p[:,0]))
        shade = 1-outer**2*(.27+.41*ease(-32,10,globe.p[:,1]-H))
        model.add("Eyes", eye, globe, color=shade[:,None], targets={
            key: disk(globe.u, globe.v, dx, dy)-globe.p for key, dx, dy in [
                ("lookLeft", 15, 0), ("lookRight", -15, 0), ("lookUp", 0, 10), ("lookDown", 0, -10)
            ]
        })

        for upper in (False, True):
            d = 1 if upper else -1

            def lining(u, v):
                x, low, high, closed, arc = edge(u)
                t = v if upper else 1-v
                y = high if upper else low
                z = insert(x, y)*(1-t)+shell(x, y)*t
                return xyz(x*s, H+y, z+3*t)

            well = Grid(EYE_STEPS, 10, lining, flip=s<0, wrap=False)
            t = well.v if upper else 1-well.v
            shade = ease(-28, 2, well.p[:,1]-H)
            inner = mix(colors("dce5f1"), colors("9e7e86"), shade)
            outer = mix(colors("eef1fc"), colors("806673"), ease(-31, 0, well.p[:,1]-H))
            tint = mix(inner, outer, t)*(.76+.21*t)[:,None]
            # A folded strip continues around the outside corner only.
            tint = mix(tint, colors("321f25"), ease(.55,.87,well.u)*ease(.28,.91,t))
            model.add("Eye sockets", skin, velvet_uv(well), color=tint)

            def lid(u, v, close=0, rim=False):
                x, low, high, closed, arc = edge(u)
                rest = high if upper else low
                seam = rest+(closed-rest)*close
                t = v if upper else 1-v
                if rim:
                    bevel = ease(0, .18, t)*ease(1, .82, t)
                    t = np.clip((t-.2)/.6, 0, 1)
                    size = (1.25+22.8*u**2.26 if upper else .92+15.5*u**4.1)*(1-.55*close)
                    y = seam+d*(t*size*arc**(.44 if upper else .74)-(2.5-1.6*close)*ease(0, .33, arc))
                    wing = 12.4*u**4.6-1.65*(1-u)**4
                    x = x+(t-.30)*wing*(1-.85*close)
                    # Roll the outer corner in over the sclera. Let it
                    # retract with the eyelid instead of painting a shadow.
                    fold = (1-t)*ease(.54,.94,u)*(1-close)
                    x -= 4.1*fold
                    if upper:
                        y -= 3.8*fold*arc
                    roll = 4.1 if upper else 2.4+1.7*ease(.53,.73,u)
                    z = shell(x, y)+3.34+roll*bevel+.55*np.sin(t*PI)
                else:
                    y = (seam-d*.35)*(1-t)+(rest+d*arc*1.8)*t
                    z = shell(x, y)+4.52+.54*np.sin(v*PI)
                return xyz(s*x, H+y, z)

            for rim in (False, True):
                part = Grid(EYE_STEPS, 20 if rim else 12, lambda u,v: lid(u,v,rim=rim), flip=s<0, wrap=False)
                shut = lid(part.u, part.v, close=1, rim=rim)
                targets = {blink: shut-part.p}
                t = part.v if upper else 1-part.v
                rise = np.sin(PI*part.u)*(1 if rim else 1-t)
                targets["happy"] = xyz(0, rise*(1.5 if upper else 6.6), 0)
                targets["relaxed"] = xyz(0, -rise*(1.95 if upper else .65), 0)
                tone = .82+.11*np.sin(PI*t) if upper else .50+.34*ease(.08, .94, t)
                tint = WHITE*tone[:,None]
                if rim:
                    taper = np.maximum(ease(.62,.735,part.u), ease(.17,.04,part.u))
                    tint = INK*.58 if upper else mix(tint*.80, INK*.59, taper)
                model.add("Eyeliner" if rim else "Eyelids", skin, velvet_uv(part, shut),
                          color=tint, targets=targets, deform_normals=True)
                if rim:
                    # A short felt nap is sewn into the rim. Keep the
                    # roots attached during partial and one-sided blinks.
                    def nap(p, u, v):
                        t = v if upper else 1-v
                        reach = (3.1+2.5*u)*ease(.17,.36,t)*ease(.93,.75,t)
                        if not upper:
                            reach *= ease(.625,.775,u)
                        return xyz(s*(u+.05), d*(.95-.58*u), -.35),reach,.69,3.7

                    coat.grow(part, model.weights("head", len(part.p)), lambda *_: INK,
                              nap, 27, "Lid", targets)
