"""Connected whisker pads, soft nose leather, lips, inner cheeks and mandible."""
import numpy as np

from head import H, skull_z
from mesh import Grid, xyz, ease, mix, colors, sphere, curve, PI
from coat import WHITE, velvet_uv

HALF = 88
LIP_STEPS = 88


def lip(x):
    a = np.abs(x)
    return -121.4+9.15*np.exp(-(a/17.2)**2)+31*(a/HALF)**2.61


def lip_z(x):
    return 237-75*(np.abs(x)/HALF)**2.6


def chin_edge(x):
    a = np.abs(x)
    seam = .65+4.2*np.exp(-(x/17)**2)+1.86*np.exp(-((a-63)/22)**2)
    return lip(x)-seam*ease(HALF, 70, a)


def pads(u, v):
    x = (u-.5)*2*(HALF+20*v)
    a = abs(x)
    lower = lip(x)
    upper = -18-54*ease(0, 107, a)
    y = lower+(upper-lower)*v
    base = skull_z(x, y)
    slope = ease(.92, .27, v)
    plump = (17+20*np.exp(-((a-32)/29)**2))*np.abs(np.sin(v*PI))**.56*ease(.84, .34, v)
    groove = np.exp(-(a/8)**2)*(8+4*v)*ease(.47, .23, v)
    z = (base-1)*(1-slope)+lip_z(x)*slope+plump-groove*slope
    z += 13*np.exp(-(x/32)**2-((y+61)/18)**2)
    z = base-1+(z-base+1)*ease(HALF+16*v, 74+14*v, a)
    return xyz(x, y+H, z)


def lower_jaw(u, v):
    # Arc from the hidden hinge, under the chin, up to the lower lip.
    # At the two corners the upper pad, lining and lower lip meet exactly.
    x = 2*HALF*(u-.5)*(.82+.18*np.sin(.5*v*PI))
    edge = chin_edge(x)
    width = ease(128, 0, abs(x))
    chin = curve([[0, -9, 77], [.19, -30, 134], [.42, -36.7, 184], [.67, -30, 222],
                  [.85, -16, 232], [1, 0, 234]])
    h, z = chin(v).T
    oval = -126+23*(x/HALF)**2
    y = oval+(edge-oval)*ease(.6, 1, v)+h*(.49+.51*width)
    z = z+(lip_z(x)-237)*ease(0, .87, v)
    z -= 5.2*np.exp(-(x/16)**2)*ease(.81, 1, v)
    z -= ease(65, HALF, abs(x))*(1-v)*57
    return xyz(x, H+y, z)


def jaw_delta(p):
    x, y, z = p.T
    # The padding follows the hinge around the back of the cheek. Fall
    # off into both commissures to preserve their attachment when speaking.
    hinge = ease(83, 45, abs(x))
    return xyz(-.052*x, -.35*(z-86), .31*(y-H+96)-.06*(z-88))*hinge[:,None]


def chin_delta(p):
    x, y, z = p.T
    # Relax the padding that is pressed up into the philtrum at rest.
    contact = np.exp(-(x/17)**2)*ease(-153, -119, y-H)*ease(198, 227, z)
    return jaw_delta(p)+xyz(0, -8.5*contact, 4*contact)


def lip_warp(p):
    x, y, z = p.T
    corner = ease(16, 72, abs(x))*ease(102, 78, abs(x))*ease(-57, -104, y-H)
    tuck = ease(88, 0, abs(x))*ease(-63, -114, y-H)
    return {"happy": xyz(0, 6*corner, 0), "pucker": xyz(-.084*x*tuck, -3*corner, 7*tuck)}


def mouth(model, coat):
    plush = model.velvet
    salmon = model.material("Tiger • Rose nose", roughness=.81)
    materials = model.doc["materials"]
    materials[salmon]["pbrMetallicRoughness"]["baseColorTexture"] = (
        materials[plush]["pbrMetallicRoughness"]["baseColorTexture"])
    ivory = model.material("Tiger • Milk teeth", "f4e7d6", .48)
    cavity = model.material("Tiger • Inner mouth")
    pink = model.material("Tiger • Tongue", roughness=.49)
    upper = Grid(LIP_STEPS, 34, pads, wrap=False)
    x, y, z = upper.p.T
    whiskers = np.ones(len(upper.p))
    for px, py in [(37,-92), (48,-90), (59,-89), (44,-100), (55,-99), (62,-106)]:
        whiskers -= .33*np.exp(-((abs(x)-px)/2.25)**2-((y-H-py)/2.3)**2)
    # Contact shades at the nose, centre groove and rolled edge of the lip.
    shade = (.24+.76*ease(0, .24, upper.v))*whiskers
    shade -= .49*np.exp(-((y-H+81)/13)**2-(x/32)**2)
    shade -= .36*np.exp(-(x/6.8)**2-((y-H+97)/14)**2)
    pad_targets = lip_warp(upper.p)
    model.add("Whisker pads", plush, velvet_uv(upper), color=WHITE*shade[:, None], targets=pad_targets)
    def pad_flow(p, u, v):
        x, y, z = p.T
        outside = ease(15, 35, abs(x))*ease(104, 80, abs(x))
        length = (8+8*outside)*ease(-.069, .18, v)*ease(.91, .53, v)
        length *= 1-.41*ease(36,63,abs(x))*ease(.34,0,v)
        length *= ease(3, 19, abs(x))+.19
        return xyz(np.sign(x)*.83, -.74+.41*ease(31,78,abs(x)), -.24), length, .57, 7.8

    def pad_tone(p, u, v):
        shade = 1.01-.43*np.exp(-((p[:,1]-H+83)/16)**2-(p[:,0]/33)**2)
        return WHITE*shade[:,None]
    coat.grow(upper, model.weights("head", len(upper.p)), pad_tone, pad_flow, 15,
              "Whisker", pad_targets)

    def nose(x, y, z):
        # Keep a broad base under the pink nose, including the underside
        # where the leather sits on top of the short vertical groove.
        wing = x*(1+.68*y+.19*y*y)
        return xyz(wing, y+.10+.018*x*x+.10*z, z-.32*y*y-.07*y+.09*x*x)
    g = sphere([0, H-67, 250], [28.0, 16.1, 17.9], 60, 40, nose)
    x, y, z = g.p.T
    tint = mix(colors("913b35"), colors("f2a18b"), ease(H-83, H-49, y))
    nares = np.exp(-((abs(x)-19.2)/6.8)**2-((y-H+65-.28*(abs(x)-20))/3.5)**2)*ease(244, 254, z)
    g.p[:, 2] -= 3.1*nares
    g.uv = .5+(g.p[:,:2]-[0,H-67.5])*[.009, -.014]
    g.normals()
    seam = np.exp(-(x/2.4)**2)*ease(H-63, H-80, y)
    model.add("Nose", salmon, g, color=tint*(1-.35*nares-.15*seam)[:,None])

    g = Grid(LIP_STEPS, 42, lower_jaw, wrap=False)
    tint = WHITE*(.92-.62*ease(.59, 1., g.v)-.16*ease(.52,.18,g.v))[:, None]
    # Follow the curved section rather than projecting from the front.
    g.uv = .5*g.uv+.25
    chin_targets = {"open": chin_delta(g.p), **lip_warp(g.p)}
    model.add("Chin", plush, g, color=tint, targets=chin_targets)
    def chin_flow(p, u, v):
        return xyz(.38*np.sign(p[:,0]),-1,-.36), 17*ease(.96, .68, v), .51, 10
    coat.grow(g, model.weights("head", len(g.p)), lambda *_: WHITE*.87, chin_flow, 9, "Chin", chin_targets)

    # The two boundary rows share their samples and all displacements
    # with the lips. Turn in immediately behind the lower lip so that
    # the incisors and the back of the tongue clear the lining.
    def interior(u, v, opened=False):
        low = lower_jaw(u, np.ones_like(v))
        high = pads(u, np.zeros_like(v))
        x = high[:,0]
        if opened:
            low += chin_delta(low)
        pos = mix(low, high, v)
        depth = np.maximum(0, np.sin(v*PI))
        if opened:
            pos[:, 2] -= 57*depth**.43*ease(82, 31, abs(x))
        else:
            pos[:, 2] += depth*1.6
        return pos
    g = Grid(LIP_STEPS, 36, interior, wrap=False)
    tint = mix(colors("432329"), colors("1d1116"), ease(.01, .45, g.v))
    tint *= (.53+.46*ease(1, .36, abs(2*g.u-1)))[:,None]
    model.add("Mouth", cavity, g, color=tint,
              targets={"open": interior(g.u, g.v, True)-g.p, **lip_warp(g.p)})

    for s in (-1, 1):
        def fang(x, y, z):
            return xyz(x*(.74+.48*y)+s*.31*y, y, z*(.85+.35*y)-.24*y-.18*y*y)
        tooth = sphere([s*27.5, H-118.6, 232], [7.25, 9.5, 6.8], 24, 18, fang)
        model.add("Upper teeth", ivory, tooth, targets=lip_warp(tooth.p))
        lower = sphere([s*41, H-128.4, 215], [5.1, 8.6, 5.5], 16, 12,
                       lambda x,y,z: xyz(x*(1-.32*y), y, z))
        model.add("Lower teeth", ivory, lower, targets={"open": jaw_delta(lower.p)})
    for i in range(-2, 3):
        tooth = sphere([10*i, H-103, 213-1.2*i*i], [5, 6, 4.5], 14, 10)
        model.add("Upper teeth", ivory, tooth, targets=lip_warp(tooth.p))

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
    tone = mix(colors("712439"), colors("e68381"), ease(.39, .98, g.v))
    tone *= (1-.23*np.exp(-(x/4)**2))[:, None]
    model.add("Tongue", pink, g, color=tone, targets={
        "open": xyz(-.036*x, -43+4*g.v, -6*free),
        "tongueLift": xyz(0, 13*free, 10.6*free),
        "tongueOut": xyz(-.09*x*free, 13*ease(.06,.46,g.v)-35*tip, 104*free),
        "tongueLeft": xyz(40*tip, 0, -6*tip),
        "tongueRight": xyz(-40*tip, 0, -6*tip),
        "tongueUp": xyz(0, 41*tip, -4*curl),
        "tongueDown": xyz(0, -25*tip, -6*curl),
        "tongueCurlUp": xyz(0, 24*curl, -13*curl),
        "tongueCurlDown": xyz(0, -21*curl, -12*curl)
    })
