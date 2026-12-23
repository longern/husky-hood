"""Connected whisker pads, soft nose leather, lips, inner cheeks and mandible."""
import numpy as np

from head import H, skull_z
from mesh import Grid, xyz, ease, mix, colors, sphere, curve, PI
from coat import WHITE, velvet_uv

HALF = 88
LIP_STEPS = 88


def lip(x):
    a = np.abs(x)
    # The tiny central split gives way to two round pads. Lift the
    # outer thirds only, preserving the channel between the canines.
    cleft = np.exp(-.64*(a/18.1)**2-.36*(a/18.1)**4)
    return -114.4+11.4*cleft+23.4*(a/HALF)**3.87+4.9*ease(36,68,a)


def lip_z(x):
    return 237-75*(np.abs(x)/HALF)**2.6


def chin_edge(x):
    a = np.abs(x)
    seam = 4.7*np.exp(-(x/14.0)**2)+.045*ease(HALF, 62, a)
    return lip(x)-seam*ease(HALF, 70, a)


def pads(u, v):
    x = (u-.5)*2*(HALF+20*v)
    a = abs(x)
    lower = lip(x)
    upper = -18-54*ease(0, 107, a)
    y = lower+(upper-lower)*v
    base = skull_z(x, y)
    slope = ease(.92, .27, v)
    plump = (17+18.7*np.exp(-((a-39)/33)**2))*np.abs(np.sin(v*PI))**.54*ease(.87, .37, v)
    groove = np.exp(-(a/10)**2)*(6+3.7*v)*ease(.51, .20, v)
    z = (base-1)*(1-slope)+lip_z(x)*slope+plump-groove*slope
    # Round the bridge up behind the leather. Recess the pads where they
    # wrap underneath it, leaving the lower outline of the nose intact.
    z += 17*np.exp(-(x/35)**2-((y+48)/16)**2)
    z -= 12.5*np.exp(-(x/24)**2-((y+74)/14)**2)
    z = base-1+(z-base+1)*ease(HALF+16*v, 74+14*v, a)
    return xyz(x, y+H, z)


def lower_jaw(u, v):
    # Arc from the hidden hinge, under the chin, up to the lower lip.
    # At the two corners the upper pad, lining and lower lip meet exactly.
    x = 2*HALF*(u-.5)*(.82+.18*np.sin(.5*v*PI))
    edge = chin_edge(x)
    width = ease(128, 0, abs(x))
    chin = curve([[0, -9, 77], [.19, -31, 122], [.42, -39, 164], [.67, -28, 204],
                  [.85, -14, 225], [1, 0, 235]])
    h, z = chin(v).T
    oval = -126+23*(x/HALF)**2
    y = oval+(edge-oval)*ease(.6, 1, v)+h*(.49+.51*width)
    z = z+(lip_z(x)-237)*ease(0, .87, v)
    # Let the side rolls make contact at rest. Only the short central
    # cleft and the space behind the two canines remain recessed.
    contact = pads(u, np.zeros_like(u))[:, 2]
    recess = (1.2+.8*ease(4,18,abs(x)))*ease(46, 18, abs(x))
    rest = lip_z(2*HALF*(u-.5))-2
    z += (contact-rest-recess)*ease(.81, 1, v)
    z -= ease(65, HALF, abs(x))*(1-v)*57
    return xyz(x, H+y, z)


def jaw_delta(p):
    x, y, z = p.T
    # The padding follows the hinge around the back of the cheek. Fall
    # off into both commissures to preserve their attachment when speaking.
    hinge = np.maximum(0, 1-(abs(x)/85)**2.48)**1.25
    return xyz(-.052*x, -.35*(z-86), .31*(y-H+96)-.06*(z-88))*hinge[:,None]


def chin_delta(p):
    x, y, z = p.T
    # Relax the padding that is pressed up into the philtrum at rest.
    contact = np.exp(-(x/20.4)**2)*ease(-149, -119, y-H)*ease(204, 226, z)
    return jaw_delta(p)+xyz(0, -10.5*contact, 5*contact)


# From the centre to the commissure: rest distance across a half lip,
# open half-width, and the open upper and lower borders. Keep the mouth
# round even when the viewer has no procedural facial solver.
speech = curve([
    [0, 0, -105.7, -167.6], [10, 9.7, -107.6, -166.7],
    [24, 23.6, -112.3, -162.8], [34, 33.5, -113.6, -157.4],
    [42, 41.2, -115.2, -151.1], [48, 46.3, -118.4, -144.4],
    [52, 48.6, -122.6, -139.1], [56, 49.7, -127.7, -133.0],
    [58, 50.0, -129.7, -129.7], [60, 50.6, -129, -129],
    [64, 54.3, -124.2, -124.2], [70, 62.8, -113.8, -113.8],
    [78, 75.1, -99, -99], [88, 88, -86.1, -86.1]
])


def speech_delta(u):
    """Shape both rims together, then keep the outer cheeks in contact."""
    low = lower_jaw(u, np.ones_like(u))
    high = pads(u, np.zeros_like(u))
    x = low[:,0]
    a = abs(x)
    width, top, bottom = speech(a).T
    top = np.where(a < 58, top, bottom+lip(x)-chin_edge(x))
    turn = chin_delta(low)
    # The margins share a turn into the cheek. The outer part of the
    # seam follows the hinge and stays closed through the motion.
    blend = ease(85, 74, a)
    horizontal = (np.sign(x)*width-x)*blend+turn[:,0]*(1-blend)
    z = turn[:,2]-10*ease(28,57,a)*ease(81,58,a)
    lower = xyz(horizontal, (H+bottom-low[:,1])*blend+turn[:,1]*(1-blend), z)
    upper = xyz(horizontal, (H+top-high[:,1])*blend+turn[:,1]*(1-blend),
                z*ease(35,58,a))
    return lower, upper


def pad_delta(u, v):
    return speech_delta(u)[1]*ease(.78, 0, v)[:,None]


def lower_delta(grid):
    # Keep the rotating volume of the chin, rolling only the edge.
    delta = chin_delta(grid.p)
    edge = lower_jaw(grid.u, np.ones_like(grid.u))
    return delta+(speech_delta(grid.u)[0]-chin_delta(edge))*ease(.45, .97, grid.v)[:,None]


def lip_warp(p):
    x, y, z = p.T
    a = abs(x)
    margin = ease(-151,-115,y-H)
    corner = ease(16, 72, a)*ease(102, 78, a)*ease(-57, -104, y-H)*margin
    tuck = ease(88, 0, a)*ease(-63, -114, y-H)*margin
    # Move the flexible lip edges inwards for rounded vowels, outwards
    # for wide vowels. Roll off before the canine roots and the hinge.
    front = ease(-62, -107, y-H)*ease(114,159,z)*margin
    edge = np.sign(x)*ease(7,45,a)*ease(87,61,a)*front
    return {"happy": xyz(.071*x*corner, 5*corner, 1.8*corner),
            "pucker": xyz(-9.6*edge, -3.3*corner, 8*tuck),
            "spread": xyz(5.8*edge, 1.9*corner, -1.6*tuck)}


def tooth_warp(tooth):
    # Keep a rigid profile as the surrounding padded fabric moves.
    centre = tooth.p.mean(axis=0, keepdims=True)
    return {key: np.broadcast_to(move, tooth.p.shape)
            for key,move in lip_warp(centre).items()}


def mouth(model, coat):
    plush = model.velvet
    salmon = model.material("Tiger • Rose nose", roughness=.81)
    materials = model.doc["materials"]
    materials[salmon]["pbrMetallicRoughness"]["baseColorTexture"] = (
        materials[plush]["pbrMetallicRoughness"]["baseColorTexture"])
    ivory = model.material("Tiger • Milk teeth", "fffaf1", .47)
    cavity = model.material("Tiger • Inner mouth")
    pink = model.material("Tiger • Tongue", roughness=.49)
    upper = Grid(LIP_STEPS, 34, pads, wrap=False)
    x, y, z = upper.p.T
    whiskers = np.ones(len(upper.p))
    for px, py in [(37,-92), (48,-90), (59,-89), (44,-100), (55,-99), (62,-106)]:
        whiskers -= .33*np.exp(-((abs(x)-px)/2.25)**2-((y-H-py)/2.3)**2)
    # Contact shades at the nose, centre groove and rolled edge of the lip.
    shade = (.42+.58*ease(0, .21, upper.v))*whiskers
    shade -= .45*np.exp(-((y-H+81)/13)**2-(x/34)**2)
    shade -= .095*np.exp(-(x/7.4)**2-((y-H+94)/12)**2)
    pad_targets = {"open": pad_delta(upper.u, upper.v), **lip_warp(upper.p)}
    model.add("Whisker pads", plush, velvet_uv(upper), color=WHITE*shade[:, None],
              targets=pad_targets, deform_normals=True)
    def pad_flow(p, u, v):
        x, y, z = p.T
        outside = ease(15, 35, abs(x))*ease(104, 80, abs(x))
        length = (8+7*outside)*ease(-.069, .18, v)*ease(.91, .53, v)
        length *= 1-.18*ease(36,63,abs(x))*ease(.34,0,v)
        length *= 1-.93*ease(44,17,abs(x))*ease(-91,-75,y-H)
        length *= ease(3, 19, abs(x))+.19
        return xyz(np.sign(x)*.83, -.74+.41*ease(31,78,abs(x)), -.24), length, .57, 7.8

    def pad_tone(p, u, v):
        shade = (.68+.33*ease(.015,.25,v))-.32*np.exp(-((p[:,1]-H+81)/14)**2-(p[:,0]/33)**2)
        return WHITE*shade[:,None]
    coat.grow(upper, model.weights("head", len(upper.p)), pad_tone, pad_flow, 15,
              "Whisker", pad_targets)

    def nose(x, y, z):
        # Keep a broad base under the pink nose, including the underside
        # where the leather sits on top of the short vertical groove.
        wing = x*(1+.58*y+.13*y*y)
        return xyz(wing, y+.085-.048*x*x+.094*z, z-.33*y*y-.07*y+.13*x*x)
    g = sphere([0, H-65.0, 253.6], [28.4, 14.4, 17.5], 60, 40, nose)
    x, y, z = g.p.T
    tint = mix(colors("cd6f66"), colors("ffcbc6"), ease(H-79, H-48, y))
    nares = np.exp(-((abs(x)-19.2)/6.8)**2-((y-H+65-.28*(abs(x)-20))/3.5)**2)*ease(244, 254, z)
    g.p[:, 2] -= 1.8*nares
    g.uv = .5+(g.p[:,:2]-[0,H-66.5])*[.009, -.014]
    g.normals()
    seam = np.exp(-(x/2.4)**2)*ease(H-63, H-80, y)
    model.add("Nose", salmon, g, color=tint*(1-.16*nares-.10*seam)[:,None])

    g = Grid(LIP_STEPS, 42, lower_jaw, wrap=False)
    tint = WHITE*(.99-.47*ease(.71, 1., g.v)-.10*ease(.52,.18,g.v))[:, None]
    # Follow the curved section rather than projecting from the front.
    g.uv = .5*g.uv+.25
    chin_targets = {"open": lower_delta(g), **lip_warp(g.p)}
    model.add("Chin", plush, g, color=tint, targets=chin_targets, deform_normals=True)
    def chin_flow(p, u, v):
        return xyz(.54*np.tanh(p[:,0]/23),-1,-.26), 19*ease(.98, .74, v), .52, 10
    coat.grow(g, model.weights("head", len(g.p)), lambda *_: WHITE*.95, chin_flow, 9, "Chin", chin_targets)

    # The two boundary rows share their samples and all displacements
    # with the lips. Turn in immediately behind the lower lip so that
    # the incisors and the back of the tongue clear the lining.
    def interior(u, v, opened=False):
        low = lower_jaw(u, np.ones_like(v))
        high = pads(u, np.zeros_like(v))
        x = high[:,0]
        if opened:
            jaw, pads_open = speech_delta(u)
            low += jaw
            high += pads_open
        pos = mix(low, high, v)
        # Keep a rounded pocket *behind* the closed lips. A flat sheet
        # pulled out from the seam would reverse its normals as the jaw
        # opens. The two lines of stitching stay fixed on their lips.
        depth = np.where((v > 0) & (v < 1), np.sin(v*PI), 0)
        span = ease(62 if opened else HALF, 32, abs(x))
        pos[:, 2] -= (55 if opened else 27)*depth**.53*span
        pos[:, 1] -= 6.5*np.sin(v*2*PI)*span
        return pos
    g = Grid(LIP_STEPS, 36, interior, wrap=False)
    tint = mix(colors("8b3e4c"), colors("351722"), ease(.015, .49, g.v))
    tint *= (.53+.46*ease(1, .36, abs(2*g.u-1)))[:,None]
    model.add("Mouth", cavity, g, color=tint, deform_normals=True,
              targets={"open": interior(g.u, g.v, True)-g.p, **lip_warp(g.p)})

    for s in (-1, 1):
        # The canines emerge just below the inside of each pad. Curve
        # the tips inward over the lower lip even when the jaw is shut.
        def fang(x, y, z):
            return xyz(x*(.78+.365*y)+s*(.26*y-.06*y*y), y, z*(.82+.28*y)-.49*y-.04*y*y)
        tooth = sphere([s*24.8, H-111.5, 232.1], [8.3, 11.8, 7.6], 28, 20, fang)
        shade = .59+.41*ease(H-112, H-119, tooth.p[:,1])
        model.add("Upper teeth", ivory, tooth, color=shade[:,None], targets=tooth_warp(tooth))
        # Locate the lower pair behind the rolled lip on the same
        # section as the chin. Leave a channel for the moving tongue.
        root = s*38.
        centre = [root, H+chin_edge(root)-12, lip_z(root)-44]
        lower = sphere(centre, [4.6, 6.4, 5.5], 16, 12,
                       lambda x,y,z: xyz(x*(1-.32*y), y, z))
        base = ease(-2, 6, lower.p[:,1]-centre[1])
        tint = mix(colors("71383c"), colors("e7d9c6"), base)
        # Each tooth stays rigid and follows its socket, behind the lip.
        move = jaw_delta(np.array([[root, H+chin_edge(root), lip_z(root)-22]]))
        model.add("Lower teeth", ivory, lower, color=tint,
                  targets={"open": np.broadcast_to(move,lower.p.shape)})
    for i in range(-2, 3):
        tooth = sphere([10*i, H-96, 213-1.2*i*i], [5, 6, 4.5], 14, 10)
        model.add("Upper teeth", ivory, tooth, color="ffffff", targets=tooth_warp(tooth))

    # The tongue rests against the floor of the mouth. The tip moves with
    # the lower jaw before it slides forward and can turn independently.
    def tongue(u, v):
        a = u*2*PI
        width = np.sqrt(1-(v*2-1)**4)
        x = 31*width*np.sin(a)
        y = -126-9*width*np.cos(a)-1.5*np.exp(-(x/4)**2)*width
        return xyz(x, H+y, 144+74*v)
    g = Grid(40, 42, tongue)
    x, y, z = g.p.T
    free = ease(.12, 1., g.v)
    # Forward travel begins at the base. Only the part beyond the lip
    # can bend down or turn sideways without pivoting through the jaw.
    tip = ease(.49, 1., g.v)
    curl = ease(.73, 1., g.v)
    # Arch the middle over the rounded lip during lift and extension.
    # The underside compresses more than the back of the tongue. Leave
    # the root seated and let the tip curl freely after crossing the lip.
    arch = ease(.35, .61, g.v)*ease(1.03, .91, g.v)
    arch *= .42+.58*ease(-119, -135, y-H)
    tone = mix(colors("712439"), colors("e68381"), ease(.39, .98, g.v))
    tone *= (1-.23*np.exp(-(x/4)**2))[:, None]
    model.add("Tongue", pink, g, color=tone, deform_normals=True, targets={
        "open": xyz(-.036*x, -39+8*g.v, -6*free),
        "tongueLift": xyz(0, 13*free+5.5*arch, 10.6*free),
        "tongueOut": xyz(-.09*x*free, 13*ease(.06,.46,g.v)-35*tip+10*arch, 104*free),
        "tongueLeft": xyz(40*tip, 0, -6*tip),
        "tongueRight": xyz(-40*tip, 0, -6*tip),
        "tongueUp": xyz(0, 41*tip, -4*curl),
        "tongueDown": xyz(0, -25*tip, -6*curl),
        "tongueCurlUp": xyz(0, 24*curl, -13*curl),
        "tongueCurlDown": xyz(0, -21*curl, -12*curl)
    })
