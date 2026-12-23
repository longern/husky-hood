"""White tiger head, ears and graphic markings. All measures in millimetres."""
import numpy as np
from scipy.spatial import Delaunay
from mesh import PI, Grid, xyz, unit, curve, ease, mix, colors, sphere, tube
from coat import WHITE, INK, GOLD

H = 1666
EYE_X, EYE_R = 93.5, 45.5
EYE_STEPS = 64  # Shared by each half of the aperture, print, well and lid.

# y, half breadth, front reach, back reach. The width peaks just below
# the eyes. There is more room behind the brow than behind the chin.
head_curve = curve([
    [-160, 1, 92, -88], [-151, 66, 126, -55], [-130, 120, 157, 22],
    [-102, 163, 180, 91], [-76, 194, 189, 130], [-39, 208, 194, 157],
    [4, 209, 197, 172], [48, 201, 191, 174], [93, 184, 175, 160],
    [136, 155, 144, 128], [171, 110, 101, 91], [191, 56, 52, 48],
    [198, 1, 8, -4],
])


def oval(x):
    # Extra breadth across the cheek planes. The eye patches are evaluated
    # on this same surface, so the rims meet the skull in profile.
    return np.sqrt(np.maximum(.0001, 1-x*x))*(1+.18*x*x)


def skull_z(x, y):
    width, fore, back = head_curve(y).T
    r = np.clip(x/width, -.9999, .9999)
    return (fore-back)/2 + (fore+back)/2*oval(r)


def aperture(t, arc):
    # Rounded inner corner and a flatter, rising outer wedge. The same
    # section defines the recess, lining, print and animated lid margins.
    centre = -8.1+14.5*t+7.45*t*t
    return centre-arc*(36.7+10.7*t), centre+arc*(31.5-11.7*t)


def edge(u):
    t = -np.cos(PI*u)
    arc = np.maximum(0, np.sin(PI*u))
    x = EYE_X+EYE_R*t
    low, high = aperture(t, arc)
    closed = .865*low+.135*high
    return x, low, high, closed, arc


def shell(x, y):
    return skull_z(x, y)+.65


def head_surface(u, v):
    a = (u-.5)*2*PI
    y = 19-179*np.cos(v*PI)
    width, fore, back = head_curve(y).T
    r = np.sin(a)
    z = (fore-back)/2+(fore+back)/2*np.cos(a)*(1+.18*r*r)
    return xyz(r*width, H+y, z)


def socket_loop(side, u, v):
    """Closed rings from the sewn lid margin to the short cheek pile."""
    x, low, high, _, arc = edge(2*np.minimum(u, 1-u))
    y = np.where(u <= .5, low-1.8*arc, high+1.8*arc)
    offset = shell(x, y)+4.52-skull_z(x, y)
    x = EYE_X+(x-EYE_X)*(1+.52*v)
    y = y+(y+10)*.50*v
    z = skull_z(x, y)+offset*ease(.96, -.23, v)/ease(.96,-.23,0)
    return xyz(side*x, H+y, z)


def head_grid():
    """Replace only the front panel by two fitted openings in the same coat.

    The new vertices use the inverse mapping of head_surface. UV, light
    response and the direction of the pile are continuous across the join.
    """
    grid = Grid(154, 94, head_surface)
    i = np.rint(grid.u*grid.cols).astype(int)-grid.cols//2
    j = np.rint(grid.v*grid.rows).astype(int)
    panel = (abs(i) <= 30) & (j >= 30) & (j <= 58)
    outer = grid.tri[~panel[grid.tri].all(axis=1)]
    border = (abs(i) == 30) | (j == 30) | (j == 58)
    x, y, _ = grid.p.T
    t = np.clip((abs(x)-EYE_X)/(1.52*EYE_R),-1,1)
    arc = np.sqrt(1-t*t)
    lo, hi = aperture(t, arc)
    # Allow 2 mm at the sides and 3 mm vertically between the last
    # fitted ring and the original sampling of the forehead and cheeks.
    keep = ((abs(abs(x)-EYE_X) > 1.52*EYE_R+2) |
            (y-H < 1.5*(lo-1.8*arc+10)-13) |
            (y-H > 1.5*(hi+1.8*arc+10)-7))
    ids = np.flatnonzero(panel & (border | keep))
    count = EYE_STEPS*2
    u, v = np.meshgrid(np.arange(count)/count, np.linspace(0, 1, 10))
    rim = np.vstack([socket_loop(side, u.ravel(), v.ravel()) for side in (-1, 1)])
    x, y, _ = rim.T
    width = head_curve(y-H)[:,0]
    uv = np.column_stack([.5+np.arcsin(x/width)/(2*PI), np.arccos((H+19-y)/179)/PI])
    triangles = Delaunay(np.vstack([grid.uv[ids], uv])*[2*PI*198, PI*179]).simplices
    # Leave the first loop on each side open, checking every perimeter edge
    # so a future edit to the aperture cannot silently seal an eye.
    stride = u.size
    for start in (len(ids), len(ids)+stride):
        triangles = triangles[~((triangles >= start) & (triangles < start+count)).all(axis=1)]
        sides = {tuple(sorted(pair)) for pair in triangles[:, [0,1,1,2,2,0]].reshape(-1, 2)}
        assert all((start+i, start+i+1) in sides for i in range(count-1))
        assert (start, start+count-1) in sides
    index = np.r_[ids, len(grid.p)+np.arange(len(rim))]
    grid.tri = np.vstack([outer, index[triangles]])
    live, remap = np.unique(grid.tri, return_inverse=True)
    grid.tri = remap.reshape(-1,3)
    grid.p = np.vstack([grid.p,rim])[live]
    grid.uv = np.vstack([grid.uv,uv])[live]
    grid.u, grid.v = grid.uv.T
    a, b, c = grid.p[grid.tri].transpose(1,0,2)
    normals = np.zeros_like(grid.p)
    np.add.at(normals,grid.tri.ravel(),np.cross(b-a,c-a).repeat(3,axis=0))
    original = grid.n
    grid.n = unit(normals)
    # Preserve the closed seam and pole normals of the regular grid.
    fixed = np.isin(live, np.flatnonzero(~panel))
    grid.n[fixed] = original[live[fixed]]
    return grid


def eye_pile(model, coat):
    for side in (-1,1):
        def comb(p, u, v):
            a = 2*np.minimum(u, 1-u)
            lower = u < .5
            length = (6+7*v)*ease(.03,.32,v)
            length *= 1-ease(.62,.9,a)*ease(.84,.47,v)
            return xyz(side*(a+.26),np.where(lower,-.46,.48),-.32),length,.44,5.6
        g = Grid(EYE_STEPS*2, 12, lambda u,v: socket_loop(side,u,v), flip=side>0)
        coat.grow(g,model.weights("head",len(g.p)),head_paint,comb,17,"Crown")

        def under_lid(u, v):
            return socket_loop(side,.10+.255*u,.05+.34*v)

        def fringe(p, u, v):
            reach = (8+7*v)*ease(0,.31,u)*ease(1,.76,u)
            return xyz(side*(.23+.26*u),.87,.41), reach, .63, 4.8

        lower = Grid(48,8,under_lid,flip=side>0,wrap=False)
        coat.grow(lower,model.weights("head",len(lower.p)),lambda *_: WHITE,fringe,64,"Crown")


def head_paint(p, u, v):
    x, y, z = p.T
    x, y = np.abs(x), y-H
    y = y-16*ease(49, 112, y)
    # Long tips interrupt the black felt along the nap, including around
    # the centre mark. Keep the large shapes readable at a distance.
    fuzz = (.88*np.sin(.46*x+.12*y)+.58*np.cos(.94*x-.17*y)+.48*np.sin(.42*y+.13*x))
    y = y+fuzz
    # A pair of sweeping strokes on either side of the central gem.
    def arch(start, end, high, fall, size):
        t = (x-start)/(end-start)
        centre = high - fall*(t-.34)**2 - 10*t
        h = size*(1-ease(.48, 1.04, t))*(1+.21*np.sin(4*t))
        return ease(h+1, h-1, abs(y-centre))*ease(start-6, start+6, x)*ease(end+1, end-1, x)

    gem = (x/40)**1.18 + (abs(y-112)/53)**1.15
    crown = np.maximum.reduce([
        ease(1.07, .94, gem), arch(17, 101, 119, 71, 8.3),
        arch(27, 64, 99, 25, 5.8),
        ease(18, 13, x+abs(y-147)*.49)*ease(176, 145, y)
    ])
    centre = ease(1.13, .90, (x/18.6)**1.38+(abs(y-106)/22.6)**1.21)
    col = mix(WHITE, INK, crown*ease(12, 68, z))
    col = mix(col, GOLD, centre*ease(50, 70, z))

    # From the temples around to the nape. The dark side ruff is streaked
    # with white blades rather than a clean circular border.
    side = ease(115, 90, z+10*np.sin(.056*y)+.09*y)*ease(193, 108, y)
    side *= ease(-89, -21, z+.28*(x-155))
    side = np.maximum(side, ease(192, 202, x)*ease(50, -9, y))
    ear_mark = ease(19, 9, abs(x-104-.21*(y-104)+3*np.sin(.032*y)))
    side = np.maximum(side, ear_mark*ease(71, 138, y)*ease(20, 103, z))
    for sy, slope, start, length, width in (
        (26, .53, 144, 54, 14), (-28, .28, 167, 41, 13),
        (-85, .16, 146, 60, 17),
    ):
        t = (x-start)/length
        h = width*ease(-.12, .82, t)**.59
        d = y-sy-slope*(x-start)-9*np.sin(3.1*t)
        blade = ease(h+1.1, h-1.1, abs(d))*ease(-.06, .06, t)*ease(18, 82, z)
        side = np.maximum(side, blade)
    # The short, down-turned cheek marks narrow to a point above the jaw.
    for x0, y0, length, width, angle in [(101,-71,66,12.3,.44),(82,-95,55,8.6,.43)]:
        t = (y0-y)/length
        w = width*ease(-.07,.27,t)**.63*ease(1.04,.23,t)**.84
        offset = x-x0-angle*(y0-y)+2.2*np.sin(PI*t)+.51*fuzz
        side = np.maximum(side, ease(w+2.3,w-2.3,abs(offset))*ease(-.06,0,t)*ease(1.1,.95,t)*ease(52,94,z))
    # Feathered bands meet a dark nape instead of a single black mass.
    back = ease(-6, -57, z)
    for i, sy in enumerate([145, 88, 25, -44]):
        span = (16+i*2)*ease(14 if i%2 else -10, 113, x)**.56
        band = ease(span+2, span-2, abs(y-sy+.22*x-9*np.sin(x*.044)))
        side = np.maximum(side, band*back)
    side = np.maximum(side, back*ease(-75, -105, y+.16*x))
    col = mix(col, INK, side)
    daub = (abs((x-141)*.78+(y+47)*.63)/17.7)**2.4 + (abs((y+47)*.78-(x-141)*.63)/9.2)**2.4
    accent = mix(WHITE, GOLD, ease(1.24, .84, daub))
    col = mix(col, accent, ease(2.5,1.,daub)*ease(0, 90, z))
    eyelid = np.exp(-((x-100)/69)**4-((y+17-.28*(x-97))/48)**4)*ease(25, 125, z)
    muzzle = np.exp(-((x-60)/53)**2-((y+84)/42)**2)*ease(40, 152, z)
    brow = np.exp(-((x-79)/34)**2-((y-61-.32*(x-79))/18)**2)*ease(90, 149, z)
    inset = np.exp(-((x-126)/38)**2-((y-92)/60)**2)*ease(-12, 87, z)
    shade = 1-.11*eyelid-.19*muzzle-.25*ease(-79, -146, y)-.40*brow-.26*inset
    return col * shade[:, None]


def head_groom(p, u, v):
    x, y, z = p.T
    y = y-H
    s = np.sign(x)
    side = ease(137, 197, abs(x))*ease(137, 28, y)
    crown = ease(99, 173, y)*ease(164, 54, z)
    short = ease(105, 165, z)
    ruff = np.maximum(ease(142, 35, z), side)
    face = ease(106, 67, abs(abs(x)-95))*ease(67, 46, abs(y+12-.28*(abs(x)-97)))*ease(70, 131, z)
    mouth = ease(140, 97, abs(x))*ease(-39, -84, y)*short
    direction = xyz(s*(.41+ruff*.74+side*.34)+.1*np.sin(y*.062),
                    .73*np.tanh((y+9)/55)+.37*np.sin(z*.037)+.14,
                    -.21-.78*ruff)
    # Cluster the longer cheek pile into small swoops. The flow turns
    # upwards over the zygoma and down again at the jaw.
    wave = np.sin(y*.105-.017*z+np.sin(.065*z)+.39*s)
    comb = xyz(s, .29+.58*np.tanh((y+61)/20)+.39*wave, -.57)
    direction = mix(direction, comb, side*ease(-19,90,z))
    direction = mix(direction, xyz(.36*np.sin(.07*x), -.8, -.38), ease(-24,-130,z))
    direction = mix(direction, xyz(.21+.58*np.sin(.054*x), 1, -.5), crown)
    length = 11+ruff*(24+7*np.sin(y*.073))+crown*18+side*(15+11*np.sin(y*.038))
    # Break up the straight line between cheek and temple without
    # expanding the main silhouette or moving the mask of short fur.
    length *= 1+side*(.16*wave-.07*np.sin(.11*y+.034*z))
    length *= 1-np.maximum(face, mouth)
    temples = ease(151, 182, abs(x))*ease(85, 136, z)
    length *= 1-.35*temples*ease(73, 15, abs(y))
    return direction, length, .49+.17*side, np.minimum(length*.48, 19)


def ears(coat, s):
    # Section from the back of the shell over the rolled outer rim, then
    # down inside the concave, peach-coloured concha.
    profile = curve([
        [0, .001, -45], [.12, .55, -41], [.22, .8, -31], [.33, .96, -14],
        [.42, 1, 3], [.5, .97, 21], [.58, .90, 32], [.64, .81, 36],
        [.69, .74, 31], [.78, .61, 11], [.9, .33, -10], [1, .001, -14]
    ])
    # The ear wells point out towards each side. Looking across the muzzle
    # the far concha is mostly hidden behind its black medial wall.
    tilt, yaw = .374, .925
    def surface(u, v):
        r, z = profile(v).T
        a = u*2*PI
        y = 115*r*np.cos(a)
        x = 69*r*np.sin(a)*(1+.15*y/106)
        # The turned-in lip is thicker at the inner root, where a fan of
        # long, warm-white fibres grows forward across the pink lining.
        fold = ease(.62,.81,v)*ease(-6,-29,x)*ease(80,8,y)
        z = z+12*fold+2.8*np.sin(3*a+.4)*ease(.67,.76,v)*ease(.94,.8,v)
        rx = x*np.cos(tilt)+y*np.sin(tilt)
        ry = y*np.cos(tilt)-x*np.sin(tilt)
        return xyz(s*(178+np.cos(yaw)*rx+np.sin(yaw)*z), H+158+ry,
                   15-np.sin(yaw)*rx+np.cos(yaw)*z)

    def paint(p, u, v):
        x, y, z = p.T
        cap = ease(H+199, H+206, y-.13*(np.abs(x)-170)+.17*z)
        outside = mix(INK, GOLD, cap)
        pink = mix(colors("bc595d"), colors("ffae96"), ease(.98, .63, v))
        pink = mix(pink, colors("ffe1c3"), ease(.8,.6,v))
        root = ease(-.15,-.76,np.sin(u*PI*2))*ease(.65,.76,v)*ease(.93,.84,v)
        pink = mix(pink, WHITE, root*ease(H+216,H+131,y))
        return mix(outside, pink, ease(.6, .652, v))

    def groom(p, u, v):
        x, y, z = p.T
        inner = ease(.6, .78, v)
        edge = ease(213, 172, y-H)
        length = 11+edge*10-inner*7
        return xyz(s*(.6-.85*inner), .85-.9*inner, -.48+1.3*inner), length, .49, 9+edge*6

    coat.patch(Grid(64, 38, surface, flip=s>0), "head", paint, groom, (280, 184), 3.8, "Crown")

    def tufts(p, u, v):
        return xyz(s*(.94+.27*np.cos(u*2*PI)), .86, .53), 29+24*v, .53, 18

    g = sphere([s*162, H+130, 65], [20, 47, 17], 24, 20,
               lambda x,y,z: xyz(x*(.95-.35*y)+s*.44*y, y, z-.6*y))
    coat.grow(g, coat.model.weights("head", len(g.p)), lambda *_: WHITE, tufts, 10, "Crown")

    def lining(u,v):
        return surface(.46+.46*u,.675+.14*v)

    def silk(p,u,v):
        flow = xyz(s*(.9+.21*np.sin(v*11)), .95-u*.8, .18)
        return flow, (17+19*np.sin(u*PI))*ease(1,.60,v),.87,12

    fringe = Grid(40,12,lining,flip=s>0,wrap=False)
    coat.grow(fringe, coat.model.weights("head",len(fringe.p)), lambda *_: WHITE,silk,18,"Crown")


def brows(model, coat, s, material):
    def shape(x, y, z):
        x1 = 78+x*28
        y1 = 73.4+18.1*y*(1+.23*x)+7.05*x-2.15*x*x
        y1 += 1.05*np.sin(4.3*x+.61*s)*(.36+.64*y)
        return xyz(s*x1, H+y1, skull_z(x1, y1)+s*z*9.4+1)

    g = sphere([0, 0, 0], [1, 1, 1], 44, 26, warp=shape)
    x = (abs(g.p[:,0])-78)/28
    def pose(rise, angle):
        h = g.p[:,1]-H
        shift = rise+angle*x
        return xyz(0, shift, skull_z(g.p[:,0], h+shift)-skull_z(g.p[:,0], h))
    targets = {
        "happy": pose(4, -3), "sad": pose(6, -17), "angry": pose(-7, 9),
        "surprised": pose(14, -6), "relaxed": pose(-3, -5)
    }
    model.add("Velvet brows", material, g, targets=targets)

    def flecks(p, u, v):
        facing = p[:,2]-skull_z(p[:,0],p[:,1]-H)
        return xyz(s*.66+.23*np.sin(u*15), .95, -.23), (7.1+2*v)*ease(-1,1,facing), .46, 6
    coat.grow(g, model.weights("head", len(g.p)), lambda *_: INK, flecks, 24, "Brow", targets)


def head(model, coat):
    coat.patch(head_grid(), "head", head_paint, head_groom,
               (1080, 616), 2.95, "Crown")
    eye_pile(model, coat)
    ruff(coat)
    brow = model.material("Tiger • Velvet", "121015")
    for s in (1, -1):
        ears(coat, s)
        brows(model, coat, s, brow)
        cheek(model, coat, s)
    forehead(model, coat)


def forehead(model, coat):
    """A shallow fleece follows the forehead, stopping above the moving brows."""
    def surface(u, v):
        x = (u-.5)*(238-69*v)
        y = 46+126*v
        return xyz(x, H+y, skull_z(x, y))

    def nap(p,u,v):
        x, y, _ = p.T
        y = y-H
        across = np.sin(x*.12-.038*y)+.32*np.cos(y*.21+.31*x)
        clear = ease(113, 89, abs(x))*ease(45,63,y)
        clear *= 1-ease(35,53,abs(x))*ease(116,83,y)
        return xyz(.24*across+.005*x,1,-.5), (7+8*v)*clear,.63,6.4

    g = Grid(58,34,surface,wrap=False)
    coat.grow(g,model.weights("head",len(g.p)),head_paint,nap,12,"Crown")


def cheek(model, coat, s):
    # Short directional nap over the two cheek stripes before the white
    # fur fans out in front of the long black side locks.
    def skin(u, v):
        a = .44+v*.86
        return head_surface(.5+s*(.34+u*.92)/(2*PI), a/PI)

    def whiskers(p, u, v):
        x, y, z = p.T
        y = y-H
        ax = np.abs(x)
        mask = ease(-48, -78, y)*ease(58, 98, ax)*ease(-153,-119,y)
        mask *= ease(67, 104, z)
        d = xyz(s*(.64+.51*u), -.73+.66*u+.14*np.sin(.17*y), -.14-.8*u)
        return d, (13+16*u)*mask, .62, 6+5*u

    patch = Grid(44, 32, skin, flip=s<0, wrap=False)
    coat.grow(patch, model.weights("head", len(patch.p)), head_paint, whiskers, 7.8, "Crown")

    # Long, white, upswept tufts form a ledge under each outer corner.
    # Keep the two tear markings clear of the roots.
    def fan(u, v):
        x = 85+u*110
        y = -59+18*(v-.5)-9*np.sin(PI*u)**2+17*u*u
        return xyz(s*x, H+y, skull_z(x,y)+1.8)

    def fan_comb(p, u, v):
        bend = .12*np.cos(u*7+.7*s)+.19*np.sin(v*6+2*u)
        return (xyz(s,.12+.26*u+bend,-.32-.35*u),
                (13+22*u)*ease(0,.24,u), .60, 8+6*u)

    sweep = Grid(46, 10, fan, flip=s<0, wrap=False)
    coat.grow(sweep, model.weights("head", len(sweep.p)), head_paint, fan_comb, 17, "Crown")


def ruff(coat):
    """Guide volumes shape the longer locks without leaving solid spikes."""
    if coat.scale == 0:
        return

    def lock(start, tip, radius, tint, length, slope=.35, density=3.2):
        start, tip = np.array(start)+[0,H,0], np.array(tip)+[0,H,0]
        arc = (start+tip)*.5+[0, 0, .23*radius]
        knots = [[0,*start], [.5,*arc], [1,*tip]]
        guide = curve(knots)

        def section(t):
            r = radius*np.sqrt(1-.97*t**2)
            return r, r*.61

        def flow(p, u, v):
            d = guide(v, 1)
            d[:, 0] += 7*np.sin(3*v+u*PI*2)
            return d, length*(1.15-.33*v), slope, radius*.73

        g = tube(knots, 24, 17, section)
        coat.grow(g, coat.model.weights("head", len(g.p)), lambda *_: tint, flow, density, "Crown")

    # Tufts across the crown are intentionally staggered rather than mirrored.
    lock((-12,149,89), (6,218,48), 24, WHITE, 47)
    lock((3,159,92), (44,192,67), 24, WHITE, 38)
    lock((-38,154,97), (-65,210,82), 27, WHITE, 41)
    lock((-86,139,88), (-109,194,66), 22, WHITE, 37)
    lock((62,144,82), (98,207,67), 29, WHITE, 42)
    for s in (-1,1):
        lock((s*104,100,140), (s*132,205,84), 20, INK, 41, .51, 9)
        lock((s*113,103,106), (s*150,180,74), 17, WHITE, 29)
        lock((s*136,96,85), (s*151,153,72), 25, WHITE, 39)
        lock((s*155,79,112), (s*196,122,50), 24, INK, 31)
        lock((s*148,52,125), (s*205,93,54), 21, WHITE, 37)
        lock((s*165,22,108), (s*211,78,61), 24, INK, 43, .42, 6)
        lock((s*181,37,109), (s*201,75,66), 13, WHITE, 26)
        lock((s*182,-10,104), (s*211,25,67), 20, INK, 36, .45, 6)
        lock((s*165,14,124), (s*200,42,92), 14, WHITE, 25)
        lock((s*165,-59,112), (s*216,-27,79), 22, INK, 36)
        lock((s*154,-62,128), (s*204,-48,99), 21, WHITE, 34)
        lock((s*128,-92,110), (s*183,-81,71), 24, INK, 39)
        lock((s*138,-58,140), (s*203,-30,92), 23, WHITE, 31)
        lock((s*167,-27,116), (s*192,0,103), 15, WHITE, 30)
        lock((s*126,-74,139), (s*165,-69,128), 13, WHITE, 28)
        lock((s*164,42,116), (s*202,86,101), 20, INK, 34, .41, 5)
        lock((s*175,-45,110), (s*219,-1,69), 20, INK, 36, .42, 5)
