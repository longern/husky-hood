"""Plush suit panels and the wrapped markings of the white tiger."""
import numpy as np

from mesh import PI, Grid, xyz, curve, ease, mix, skin, unit, tube
from coat import WHITE, INK, GOLD

# Profile section tables for a padded, relaxed silhouette. Coordinates are
# measured along the spine and limbs, rather than on a projected photograph.
torso = curve([
    [707, 2, 10, 3], [730, 96, 79, 5], [789, 175, 140, 1], [882, 212, 160, 2],
    [987, 204, 161, 3], [1065, 202, 164, 2], [1160, 216, 177, 0],
    [1267, 243, 184, -1], [1342, 248, 171, -6], [1399, 230, 148, -5],
    [1457, 164, 136, -9], [1516, 134, 123, -2], [1590, 121, 112, 0],
    [1655, 92, 79, 4], [1679, 4, 4, 3]
])


def yoke(p):
    """A continuous signed stripe across the chest, scapula and sleeve cap."""
    x, y, z = p.T
    x = abs(x)
    front = ease(-65, 65, z)
    r = x/229
    # Intersect the ascending collar and the stripe wrapping the arm.
    # Round off the turn so that a single guard hair can span the join.
    collar = 1300+80*r+16*r*r+16*ease(60, 175, x)+(54-16*ease(50, 155, x))*(1-front)
    chest = (y-collar)*.90
    arm = (228+.46*(y-1378)-18*front-x)*.92
    radius = 29
    band = np.minimum(chest, arm)-np.maximum(0, radius-abs(chest-arm))**2/(4*radius)
    return mix(WHITE, mix(GOLD, INK, ease(21, 29, band)), ease(-29, -21, band))


def shoulder_flow(p):
    x = p[:, 0]
    sweep = ease(88, 225, abs(x))
    return xyz(np.sign(x)*(.28+.72*sweep), -.96+.90*sweep, -.1*np.sin(x*.022)**2)


def round_yoke(grid):
    """Lift the seam onto a soft union, keeping the underside of the sleeve free."""
    x, y, _ = grid.p.T
    joint = (abs(x) > 129) & (abs(x) < 305) & (y > 1270) & (y < 1520)
    p = grid.p[joint]

    def fields(q):
        x, y, z = q.T
        w, d, centre = torso(y).T
        chest = (np.hypot(x/w, (z-centre)/d)-1)*d
        up, out, w, d = arm_shape(abs(x)).T
        cap = (np.hypot((y-up)/w, (z-out)/d)-1)*d
        return np.stack((chest, cap), axis=-1)

    # The gradient of a smooth union gives a common normal at the seam.
    # Restrict the transfer to the length of the pile. Buried faces keep
    # their own normals for when the upper arm rotates away.
    chest, cap = fields(p).T
    gradient = np.stack([fields(p+axis)-fields(p-axis) for axis in np.eye(3)], axis=-1)
    a, b = unit(gradient).transpose(1, 0, 2)
    radius = 62
    target = unit(mix(a, b, np.clip(.5+(chest-cap)/(2*radius), 0, 1)))
    distance = np.maximum(abs(chest), abs(cap))
    zone = ease(1270, 1350, p[:, 1])*ease(130, 161, abs(p[:, 0]))
    height = zone*np.maximum(0, radius-distance)**2/(4*radius)
    if not hasattr(grid, "groom_rest"):
        grid.groom_rest = grid.p.copy()
    grid.p[joint] += height[:, None]*target
    w = zone*ease(radius, 12, distance)
    grid.n[joint] = unit(mix(grid.n[joint], target, w))


def trunk(coat):
    def surface(u, v):
        a = 2*PI*(u-.5)
        y = 708+971*v
        w, d, z = torso(y).T
        chest = np.exp(-((y-1370)/117)**2)
        bib = 34*np.exp(-(a/.56)**2)*chest
        return xyz(w*np.sin(a), y, z+d*np.cos(a)+bib)

    def paint(p, u, v):
        x, y, z = p.T
        x = abs(x)
        front = ease(-22, 20, z)
        # The cream throat tapers into the central point of the black yoke.
        bib = ease(42, 32, x-.55*(y-1360))*front*ease(1317, 1339, y)
        col = mix(yoke(p), WHITE, bib)
        col = mix(col, GOLD, ease(38, 31, abs(x)+.73*abs(y-1183-.62*x))*front)
        col = mix(col, GOLD, ease(75, 63, x+.72*abs(y-1002))*front)
        bib_tip = ease(40, 30, abs(y-1347-.87*x))*ease(91, 35, x)*front
        col = mix(col, GOLD, bib_tip)
        # Curved side slashes. The black tips deliberately end at different
        # heights so they are legible behind both bent and relaxed arms.
        for origin, reach, slope, thickness in [(1230, 117, .62, 33), (1126, 144, .72, 23), (975, 139, .93, 29)]:
            t = (x-reach)/(208-reach)
            width = thickness*ease(-.17, .88, t)**.65
            centre = origin+(x-206)*slope+12*np.sin(3.8*t)
            stripe = ease(width+2, width-2, abs(y-centre))*ease(-.1, .08, t)
            col = mix(col, INK, stripe)
        # Continue the stripe sequence around the shoulder blades, spine
        # and tail root. These parts are not visible in the front views.
        back = 1-front
        for k in range(5):
            reach = 213-23*(k%2)
            centre = 1270-105*k-.23*x+12*np.sin(x/34+k*.7)
            band = (39-2*k)*ease(reach+13, 0, x)**.5
            col = mix(col, INK, ease(band+3, band-3, abs(y-centre))*back)
        # Extend the inner tips of the hip stripes across the front panel.
        flank = ease(6, 45, x)*ease(927, 855, y)
        col = mix(col, INK, ease(28, 20, abs(y-696-.82*x))*front*flank)
        col = mix(col, INK, ease(22, 17, abs(x-107-.26*(y-830)))*front*ease(805,845,y)*ease(958,865,y))
        return col

    def comb(p, u, v):
        x, y, z = p.T
        tuft = np.exp(-((y-1385)/101)**2-(x/81)**2)*ease(0, 96, z)
        flare = np.exp(-((y-1285)/120)**2)-.55*np.exp(-((y-1090)/145)**2)
        d = xyz(.43*np.tanh(x/72)*flare, -1, -.13*ease(70, 210, abs(x)))
        clavicle = ease(1235, 1380, y)*ease(65, 160, abs(x))
        d = mix(d, shoulder_flow(p), clavicle)
        # Shorten the pile under the moving chin. Longer locks start
        # just below the throat and fall down over the upper chest.
        jaw = ease(1379, 1452, y)*ease(48, 120, z)*ease(118, 75, abs(x))
        # Inside the skull the collar is lined with short pile. Shorten
        # and narrow only those cards so that turning the shorter nape
        # never pulls the dark collar tips through the white undercoat.
        lining = ease(1505, 1551, y)*ease(18, -43, z)
        length = (43+25*tuft+5*clavicle)*(1-.97*jaw)*(1-.92*lining)
        return d, length, .39+.32*tuft, (27+5*tuft)*(1-.85*lining)

    g = Grid(80, 66, surface)
    # Loft beneath the bib and the soft turn under the rib cage. Keep
    # the grain and the dyed shapes on the original cut of cloth.
    g.groom_rest = g.p.copy()
    x, y, z = g.p.T
    chest = np.exp(-((y-1252)/90)**2)
    roll = np.exp(-((y-1147)/43)**2)
    flare = np.exp(-((abs(x)-90)/78)**2)
    pad = (12+9*flare)*chest-6*roll
    g.p += (pad*ease(33, 150, z))[:, None]*g.n
    g.normals()
    round_yoke(g)
    weights = skin([(911, "hips"), (1048, "spine"), (1170, "chest"), (1338, "upperChest"),
                    (1478, "neck"), (1610, "head")], g.p[:, 1])
    # Carry the top of the bodice with the clavicle, just like the
    # adjoining sleeve, while leaving room for the arm below the fold.
    x, y, _ = g.p.T
    for s, side in ((1, "left"), (-1, "right")):
        w = ease(110, 170, s*x)*ease(1255, 1340, y)*ease(1478, 1440, y)
        for key in ("chest", "upperChest", "neck"):
            weights[key] *= 1-w
        weights[side+"Shoulder"] = w
    # Metres of uncompressed pile, usable foam travel and the sewn margins.
    coat.patch(g, weights, paint, comb, (736, 524), 1.05, padding=(.019, .022, .19, .24))
    if coat.scale > 0:
        chest_ruff(coat)


def chest_ruff(coat):
    """A second, downward combed layer over the gold shoulder markings."""
    def fan(u, v):
        t = 2*u-1
        y = 1454-115*v+28*t*t
        width = 87-24*v
        x = width*t
        z = 126+91*ease(0, .86, v)+16*np.sin(PI*v)-26*t*t
        return xyz(x, y, z)

    def guides(p, u, v):
        t = 2*u-1
        return xyz(-.28*t+.11*np.sin(15*t), -1, .32-.57*v), 52+22*v, .41, 22

    def color(p, u, v):
        return mix(WHITE, GOLD, ease(.65, .86, v+.29*abs(u-.5)+.071*np.sin(16*u)))

    g = Grid(31, 26, fan, flip=True, wrap=False)
    weights = skin([(1346, "upperChest"), (1482, "neck")], g.p[:,1])
    coat.grow(g, coat.model.weights(weights, len(g.p)), color, guides, 8.7, "Pelt")


leg_shape = curve([
    [89, 195, 60, 72, -11], [150, 200, 102, 111, -27],
    [213, 197, 119, 138, -40], [296, 195, 151, 166, -42],
    [384, 188, 164, 184, -25], [483, 173, 164, 182, 12],
    [553, 158, 157, 181, 30], [634, 148, 152, 181, 13],
    [756, 136, 146, 158, -1], [844, 128, 123, 143, -17],
    [911, 116, 93, 116, -19], [981, 113, 6, 11, -21]
])


def leg(coat, s, side):
    def surface(u, v):
        a = (u-.5)*2*PI
        y = 89+892*v
        x, w, d, z = leg_shape(y).T
        return xyz(s*(x+w*np.sin(a)), y, z+d*np.cos(a))

    def paint(p, u, v):
        x, y, z = p.T
        a = np.sin((u-.5)*2*PI)
        # Gold flame on each outside thigh, enclosed by ink strokes. The
        # stripes turn under the quadriceps before tapering at the knee.
        wedge = 591+193*a+24*a**3+44*ease(82, -72, z)
        spread = 61*ease(-.73, .26, a)**.86
        stripe = y-wedge
        mask = ease(-.73, -.47, a)
        col = mix(WHITE, INK, ease(spread+44, spread+36, abs(stripe))*mask)
        col = mix(col, GOLD, ease(spread+2, spread-5, abs(stripe+3))*mask)
        # A forked upper stripe and a second taper below the flame.
        hip = 817+124*a
        fork = ease(36, 26, abs(y-hip))*ease(-.78, -.38, a)
        col = mix(col, INK, fork*ease(.78,.52,a))
        lo = 382+96*a+16*np.sin(a*4)
        col = mix(col, INK, ease(34, 25, abs(y-lo))*ease(-.49, .26, a))
        ankle = 231-31*a
        col = mix(col, INK, ease(31, 24, abs(y-ankle)))
        col = mix(col, GOLD, ease(17, 11, abs(y-ankle-6))*ease(-.01,.76,a))
        return col

    def groom(p, u, v):
        x, y, z = p.T
        shank = ease(148, 261, y)
        # The grain fans over the haunch, turns in above the knee and
        # rolls out again along the calf. Follow the local circumference.
        a = (u-.5)*2*PI
        thigh = np.exp(-((y-735)/162)**2)
        knee = np.exp(-((y-536)/99)**2)
        turn = .42*thigh-.32*knee+.18*np.exp(-((y-344)/102)**2)
        flow = xyz(s*turn*np.cos(a), -1, -turn*np.sin(a))
        return flow, 28+22*shank-7*knee+4*thigh, .45-.12*knee, 24+6*shank

    g = Grid(58, 56, surface, flip=s<0)
    g.groom_rest = g.p.copy()
    a = (g.u-.5)*2*PI
    y = g.p[:, 1]
    # Plush sweeps from the outside of the haunch toward the kneecap.
    pad = 18*np.exp(-((y-673-70*np.sin(a))/118)**2)*ease(-.46, .86, np.cos(a-.39))
    crease = 12*np.exp(-((y-488+26*np.sin(a))/50)**2)
    calf = 11*np.exp(-((y-352)/91)**2)*ease(.51, -.85, np.cos(a+.52))
    # Keep the front of the knee on its original support plane.
    support = ease(.58, .91, np.cos(a))*ease(104, 40, abs(y-476))
    g.p += ((pad-crease+calf)*(1-support))[:, None]*g.n
    g.normals()
    weights = skin([(96, side+"Foot"), (184, side+"LowerLeg"), (448, side+"LowerLeg"),
                    (626, side+"UpperLeg"), (792, side+"UpperLeg"), (940, "hips")], g.p[:, 1])
    coat.patch(g, weights, paint, groom, (480, 452), .97, padding=(.022, .029, .14, .18))


arm_shape = curve([
    [110, 1386, -1, 4, 4], [145, 1387, -1, 70, 79],
    [200, 1378, 1, 98, 113], [245, 1380, 4, 105, 114],
    [306, 1386, 8, 101, 103], [394, 1395, 15, 92, 94],
    [474, 1401, 27, 79, 82], [553, 1408, 25, 86, 90],
    [615, 1407, 22, 80, 87], [702, 1406, 17, 68, 75],
    [743, 1405, 15, 53, 61], [778, 1402, 14, 5, 5]
])


def sleeve(coat, s, side):
    def surface(u, v):
        a = (u-.5)*2*PI
        x = 110+668*v
        y, z, w, d = arm_shape(x).T
        return xyz(s*x, y+w*np.sin(a), z+d*np.cos(a))

    def paint(p, u, v):
        x, y, z = p.T
        x = abs(x)
        outer = (y-1397)*.01
        col = yoke(p)
        # Each band wraps across the triceps with an open inner seam.
        for start, slope, r in [(309, .34, 34), (408, .34, 30), (556, -.37, 31)]:
            centre = start+slope*(y-1400)+12*np.sin(z*.025+.05*start)
            width = r*ease(-.95, .58, outer)**.32
            col = mix(col, INK, ease(width+4, width-4, abs(x-centre))*ease(-1, -.42, outer))
        gold = 626-.27*(y-1406)-.085*(z-26)
        # The warm stripe wraps over the back of the wrist. Leave the
        # palm-facing side of the cuff white, as on the raised paw.
        back = ease(-.41, .08, outer)
        col = mix(col, INK, ease(53, 47, abs(x-gold+8))*back)
        col = mix(col, GOLD, ease(45, 38, abs(x-gold-4))*back)
        return col

    def groom(p, u, v):
        x, y, z = p.T
        outer = ease(1325, 1430, y)
        # Taper the white cuff into the mitt behind its main pad.
        pad = ease(694, 746, abs(x))*ease(1421, 1378, y)
        elbow = np.exp(-((abs(x)-468)/68)**2)
        a = (u-.5)*2*PI
        turn = -.22+.42*elbow
        axis = xyz(s, turn*np.cos(a), -turn*np.sin(a))
        d = mix(shoulder_flow(p), axis, ease(195, 315, abs(x)))
        length = (28+18*outer-7*elbow)*(1-pad)
        return d, length, .4-.1*elbow, 22+4*outer

    g = Grid(48, 54, surface, flip=s>0)
    round_yoke(g)
    weights = skin([(110, "upperChest"), (170, side+"Shoulder"), (278, side+"UpperArm"),
                    (391, side+"UpperArm"), (530, side+"LowerArm"),
                    (679, side+"LowerArm"), (750, side+"Hand")], abs(g.p[:,0]))
    coat.patch(g, weights, paint, groom, (380, 440), 1.25, padding=(.016, .018, .23, .14))


def tail(model, coat):
    knots = [[k/6, *p] for k, p in enumerate(model.tail)]
    def radius(v):
        r = (55-10*v)*np.sqrt(np.maximum(.00002, 1-v**24))
        return r, r

    def paint(p, u, v):
        rings = np.cos(v*PI*13+.63*np.cos(PI*2*u))
        band = ease(.04, -.19, rings)
        return mix(WHITE, INK, np.maximum(band, ease(.9, .915, v)))

    def groom(p, u, v):
        return curve(knots)(v, 1), 41, .56, 30

    g = tube(knots, 32, 70, radius, reference=(0, 0, 1))
    bones = skin([(k/6, f"Tail{k:02}") for k in range(7)], g.v)
    coat.patch(g, bones, paint, groom, (208, 584), 1.1, padding=(.021, .009, .13, .12))


def body(model, coat):
    from paws import foot
    from mitts import hand
    trunk(coat)
    tail(model, coat)
    claws = model.fabric("Tiger • Onyx claw", .58, "15141a", sheen=([.065, .063, .075], .59))
    pads = model.material("Tiger • Pads", "75534b", .77)
    blush = model.fabric("Tiger • Blush minky", .48, sheen=([.39, .27, .25], .64))
    for s, side in ((1, "left"), (-1, "right")):
        sleeve(coat, s, side)
        leg(coat, s, side)
        foot(model, coat, s, side, claws, pads)
    for s, side in ((1, "left"), (-1, "right")):
        coat.rng = np.random.default_rng(895+s)
        hand(model, coat, s, side, claws, blush)
