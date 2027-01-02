"""White tiger head, ears and graphic markings. All measures in millimetres."""
import numpy as np
from scipy.spatial import Delaunay
from mesh import PI, Grid, xyz, unit, curve, ease, mix, colors, sphere, tube
from coat import WHITE, INK, GOLD

H = 1666
EYE_X, EYE_R = 86.5, 42.5
EYE_STEPS = 64  # Shared by each half of the aperture, print, well and lid.

# y, half breadth, front reach, back reach. The width peaks just below
# the eyes. Keep the short, upright nape clear of the rotating collar.
head_curve = curve([
    [-160, 1, 92, -88], [-151, 66, 126, -56], [-130, 120, 157, 7],
    [-102, 163, 180, 93], [-76, 191, 189, 101], [-39, 208, 194, 95],
    [4, 214, 197, 88], [48, 206, 203, 85], [93, 186, 207, 76],
    [136, 155, 181, 50], [171, 110, 130, 16], [191, 56, 81, -10],
    [198, 1, 35, -31],
])


def oval(x):
    # Extra breadth across the cheek planes. The eye patches are evaluated
    # on this same surface, so the rims meet the skull in profile.
    return np.sqrt(np.maximum(.0001, 1-x*x))*(1+.18*x*x)


def fill_bridge(p):
    """Round the white stop into the forehead, clear of the eye inserts and rose panel."""
    x, y, z = p.T
    y = y-H
    # Allow the bridge to fan out past the ends of the nose, below the eye line.
    radius = 43.7+21*ease(-32, -55, y)
    falloff = np.maximum(0., 1-(x/radius)**2)**2.18
    depth = ease(-47.5, -25, y)*ease(64, -4, y)
    p[:, 2] += 18.5*falloff*depth*ease(115, 175, z)


def orbital_contour(x, y):
    # The two inserts turn away from one another. Blend the bridge into
    # the temples across the whole face, including the sewn socket loops.
    a = abs(x)
    band = ease(90, 46, abs(y+9-.16*(a-86)))
    return (12-21*ease(0,140,a))*ease(185,143,a)*band


def skull_z(x, y):
    width, fore, back = head_curve(y).T
    r = np.clip(x/width, -.9999, .9999)
    return (fore-back)/2 + (fore+back)/2*oval(r) + orbital_contour(x, y)


def aperture(t, arc):
    # Rounded inner corner and a flatter, rising outer wedge. The same
    # section defines the recess, lining, print and animated lid margins.
    centre = -8.8+13*t+6*t*t
    return centre-arc**.91*(37.6+10*t), centre+arc**.83*(31.2-10.7*t)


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
    z += orbital_contour(r*width, y)*ease(0,.42,np.cos(a))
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
    grid.groom_rest = grid.p.copy()
    fill_bridge(grid.p)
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
            return socket_loop(side,.074+.283*u,.012+.23*v)

        def fringe(p, u, v):
            reach = (8+3*v)*ease(0,.25,u)*ease(1,.69,u)
            return xyz(side*(.19+.25*u),.99,.14), reach, .48, 4.4

        lower = Grid(48,8,under_lid,flip=side>0,wrap=False)
        coat.grow(lower,model.weights("head",len(lower.p)),lambda *_: WHITE,fringe,97,"Crown")


def head_paint(p, u, v):
    x, y, z = p.T
    s = np.sign(x)
    x, y = np.abs(x), y-H
    y = y-16*ease(49, 112, y)
    # Long tips interrupt the black felt along the nap, including around
    # the centre mark. Keep the large shapes readable at a distance.
    fuzz = (.88*np.sin(.46*x+.12*y)+.58*np.cos(.94*x-.17*y)+.48*np.sin(.42*y+.13*x))
    y = y+fuzz+1.34*s*np.sin(.068*x+.023*y)
    # Staggered brush strokes break away from the sides of the central gem.
    def arch(start, end, high, fall, size):
        t = (x-start)/(end-start)
        centre = high - fall*(t-.34)**2 - 10*t
        h = size*(1-ease(.48, 1.04, t))*(1+.21*np.sin(4*t))
        return ease(h+1, h-1, abs(y-centre))*ease(start-6, start+6, x)*ease(end+1, end-1, x)

    gem = (x/40)**1.18 + (abs(y-112)/53)**1.15
    crown = np.maximum.reduce([
        ease(1.05, .93, gem), arch(17, 91, 114, 49, 8.6),
        arch(25, 54, 96, 12, 5.3), arch(9, 57, 144, 14, 5.1),
        ease(18, 13, x+abs(y-147)*.49)*ease(176, 145, y)
    ])
    centre = ease(1.13, .90, (x/18.6)**1.38+(abs(y-105.6)/24.0)**1.31)
    col = mix(WHITE, INK, crown*ease(12, 68, z))
    col = mix(col, GOLD, centre*ease(50, 70, z))

    # From the temples around to the nape. The dark side ruff is streaked
    # with white blades rather than a clean circular border.
    side = ease(142, 128, z+6*np.sin(.051*y)+.11*y)*ease(190, 114, y)
    side = np.maximum(side, ease(196, 205, x)*ease(56, -12, y))
    ear_mark = ease(14, 7, abs(x-120-.29*(y-104)+3*np.sin(.043*y)))
    side = np.maximum(side, ear_mark*ease(98, 147, y)*ease(37, 116, z))
    for sy, slope, start, length, width in (
        (4, .62, 172, 42, 15), (-29, .35, 180, 37, 12),
        (-85, .16, 146, 60, 17),
    ):
        t = (x-start)/length
        h = width*ease(-.12, .82, t)**.59
        d = y-sy-slope*(x-start)-9*np.sin(3.1*t)
        blade = ease(h+1.1, h-1.1, abs(d))*ease(-.06, .06, t)*ease(18, 82, z)
        side = np.maximum(side, blade)
    # Leave a white break under the whisker pad. From the front the
    # swept black cheek field should never draw a line around the chin.
    side *= 1-ease(-69,-109,y)*ease(161,113,x)
    # The short, down-turned cheek marks narrow to a point above the jaw.
    for x0, y0, length, width, angle in [(91,-71,66,12.6,.38),(73,-100,42,5.6,.40)]:
        t = (y0-y)/length
        w = width*ease(-.07,.27,t)**.63*ease(1.04,.23,t)**.84
        offset = x-x0-angle*(y0-y)+3.2*np.sin(PI*t)+.37*fuzz
        side = np.maximum(side, ease(w+2.3,w-2.3,abs(offset))*ease(-.06,0,t)*ease(1.1,.95,t)*ease(52,94,z))
    # A white cape starts behind the ear. The dark cheek patch follows
    # the rear edge of the concha before sweeping forward under the jaw.
    margin = 63+.32*(22-y)+6*np.sin(.061*y)+5*np.cos(.027*x+.02*y)
    side *= ease(margin-15, margin+12, z)
    col = mix(col, INK, side)
    daub = (abs((x-133)*.78+(y+37)*.63)/15.0)**2.4 + (abs((y+37)*.78-(x-133)*.63)/9.25)**2.4
    accent = mix(WHITE, GOLD, ease(1.24, .84, daub))
    col = mix(col, accent, ease(2.5,1.,daub)*ease(0, 90, z))
    eyelid = np.exp(-((x-91)/66)**4-((y+17-.28*(x-88))/48)**4)*ease(25, 125, z)
    muzzle = np.exp(-((x-60)/53)**2-((y+84)/42)**2)*ease(40, 152, z)
    brow = np.exp(-((x-72)/34)**2-((y-56-.41*(x-72))/18)**2)*ease(90, 149, z)
    inset = np.exp(-((x-126)/38)**2-((y-92)/60)**2)*ease(-12, 87, z)
    shade = 1-.075*eyelid-.12*muzzle-.21*ease(-79, -146, y)-.34*brow-.28*inset
    return col * shade[:, None]


def head_groom(p, u, v):
    x, y, z = p.T
    y = y-H
    s = np.sign(x)
    side = ease(137, 197, abs(x))*ease(137, 28, y)
    crown = ease(99, 173, y)*ease(164, 54, z)
    short = ease(105, 165, z)
    ruff = np.maximum(ease(142, 35, z), side)
    face = ease(106, 67, abs(abs(x)-87))*ease(67, 46, abs(y+12-.28*(abs(x)-89)))*ease(70, 131, z)
    mouth = ease(140, 97, abs(x))*ease(-39, -84, y)*short
    direction = xyz(s*(.41+ruff*.74+side*.34)+.1*np.sin(y*.062),
                    .73*np.tanh((y+9)/55)+.37*np.sin(z*.037)+.14,
                    -.21-.78*ruff)
    # Cluster the longer cheek pile into small swoops. The flow turns
    # upwards over the zygoma and down again at the jaw.
    wave = np.sin(y*.105-.017*z+np.sin(.065*z)+.39*s)
    comb = xyz(s, .21+.47*np.tanh((y+54)/20)+.55*wave, -.57)
    direction = mix(direction, comb, side*ease(-19,90,z))
    direction = mix(direction, xyz(.21+.58*np.sin(.054*x), 1, -.5), crown)
    # Comb over the crown before the pile drops down the rear of the
    # skull. Opposing brushes across the back leave a bare horizontal band.
    part = np.sin(.057*x+.019*y)
    nape = ease(88+7*part,28,z)*ease(204,182,y)
    wisp = np.sin(.103*x+.013*y+.84*part)
    direction = mix(direction, xyz(.16*part+.14*wisp, -1, -.15-.95*ease(78,182,y)), nape)
    length = 11+ruff*(24+7*np.sin(y*.073))+crown*18+side*(15+11*np.sin(y*.038))
    # Break up the straight line between cheek and temple without
    # expanding the main silhouette or moving the mask of short fur.
    length *= 1+side*(.2*wave-.12*np.sin(.11*y+.034*z)+.14*np.tanh((y+14)/28))
    length *= 1-np.maximum(face, mouth)
    temples = ease(151, 182, abs(x))*ease(85, 136, z)
    length *= 1-.54*temples*ease(90, 13, abs(y))
    length *= 1-.30*side*ease(61,122,z)*ease(125,44,abs(y))
    fall = 30+6*np.sin(y*.057)+7*wisp+ease(-8,-86,y)*(23+6*part+6*np.cos(.12*x-.02*y))
    length = length*(1-nape)+fall*nape
    return direction, length, .49+.17*side-.22*nape, np.minimum(length*.48, 19)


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
    tilt, yaw = .362, 1.018
    def surface(u, v):
        r, z = profile(v).T
        a = u*2*PI
        y = 113*r*np.cos(a)
        x = 86*r*np.sin(a)*(1-.026*y/106)
        # The turned-in lip is thicker at the inner root, where a fan of
        # long, warm-white fibres grows forward across the pink lining.
        fold = ease(.62,.81,v)*ease(-6,-29,x)*ease(80,8,y)
        z = z+12*fold+2.8*np.sin(3*a+.4)*ease(.67,.76,v)*ease(.94,.8,v)
        rx = x*np.cos(tilt)+y*np.sin(tilt)
        ry = y*np.cos(tilt)-x*np.sin(tilt)
        root = ease(5, -101, ry)
        # Sink the foot of the ear into the ruff without pinching its
        # rolled edge. The upright portion stays broad in side view.
        return xyz(s*(170+np.cos(yaw)*rx+np.sin(yaw)*z-11*root), H+150+ry+8*root,
                   56-np.sin(yaw)*rx+np.cos(yaw)*z-16*root)

    def paint(p, u, v):
        x, y, z = p.T
        # The gold panel follows the rolled top rather than cutting
        # horizontally across the black root of the ear.
        join = y-H+.69*(np.abs(x)-173)-.19*(z-52)
        cap = ease(176, 185, join+8*np.sin(PI*2*u+.7)+2.5*s)
        outside = mix(INK, GOLD, cap)
        pink = mix(colors("e79da4"), colors("fab499"), ease(.98, .63, v))
        pink = mix(pink, colors("ffd4c2"), ease(.77,.58,v))
        root = ease(-.15,-.76,np.sin(u*PI*2))*ease(.65,.76,v)*ease(.93,.84,v)
        pink = mix(pink, WHITE, root*ease(H+209,H+138,y))
        roll = .072*ease(171,235,y-H)
        return mix(outside, pink, ease(.572, .622, v-roll))

    def groom(p, u, v):
        x, y, z = p.T
        inner = ease(.6, .78, v)
        edge = ease(213, 172, y-H)
        # Clip the lining to a fine nap. Only the small white fan at the
        # inner fold projects across the hollow of the ear.
        length = (12+edge*11)*(1-inner)+inner*(4+edge*2)
        wave = np.sin(8*PI*u+v*6+.22*s)
        flow = xyz(s*(.58-1.02*inner+.22*wave), .85-1.15*inner, -.48+1.3*inner)
        return flow, length, .54-.16*inner, (7+edge*6)*(1-.58*inner)

    coat.patch(Grid(64, 38, surface, flip=s>0), "head", paint, groom, (280, 184), 3.8, "Crown")

    def tufts(p, u, v):
        return xyz(s*(.54+.27*np.cos(u*2*PI)), 1.3, -.14), 26+28*v, .42, 12

    g = sphere([s*185, H+138, 86], [13, 31, 11], 24, 20,
               lambda x,y,z: xyz(x*(.95-.35*y)+s*.44*y, y, z-.6*y))
    opening = unit(np.array([s*np.sin(yaw), .22, np.cos(yaw)]))
    g.pile_normal = np.broadcast_to(opening, g.p.shape)
    coat.grow(g, coat.model.weights("head", len(g.p)), lambda *_: WHITE, tufts, 16, "Crown")

    def lining(u,v):
        return surface(.473+.145*u,.777+.151*v)

    def silk(p,u,v):
        flow = xyz(s*(.36+.21*np.sin(v*11)), 1.17-u*.17, -.18)
        return flow, (16+53*np.sin(u*PI))*ease(1,.73,v),.55,9

    fringe = Grid(40,12,lining,flip=s>0,wrap=False)
    fringe.pile_normal = np.broadcast_to(opening, fringe.p.shape)
    coat.grow(fringe, coat.model.weights("head",len(fringe.p)), lambda *_: WHITE,silk,29,"Crown")


def brows(model, coat, s, material):
    def shape(x, y, z):
        x1 = 72+x*27
        y1 = 65.6+17.4*y*(1+.31*x)+9.6*x-1.25*x*x
        y1 += 1.05*np.sin(4.3*x+.61*s)*(.36+.64*y)
        return xyz(s*x1, H+y1, skull_z(x1, y1)+s*z*9.4+1)

    g = sphere([0, 0, 0], [1, 1, 1], 44, 26, warp=shape)
    x = (abs(g.p[:,0])-72)/27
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
        return xyz(s*(.38+.30*np.sin(u*15)), .71, -.23), (9+3*v)*ease(-1,1,facing), .51, 5.4
    coat.grow(g, model.weights("head", len(g.p)), lambda *_: INK, flecks, 39, "Brow", targets)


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
    mantle(model, coat)


def mantle(model, coat):
    """Fine, overlapping tips break up the join between the crest and nape."""
    def surface(u, v):
        return head_surface((u-.5)*.46, .645+.349*v)

    def fall(p, u, v):
        x, y, _ = p.T
        wisp = .28*np.sin(.064*x+.033*y)+.12*np.sin(.105*x-.03*y)
        taper = ease(.5, .34, abs(u-.5))*ease(0, .38, v)
        return xyz(wisp, -.93, -.82), (37+13*wisp)*taper, .58, 12

    g = Grid(48, 27, surface, wrap=False)
    coat.grow(g, model.weights("head", len(g.p)), head_paint, fall, 5.4, "Crown")

    # Comb over the high point of the skull, following the natural part
    # between the ears. A single patch bridges the two sides of the UV seam.
    def crown(u, v):
        # Map a patch around the pole back into the actual undercoat
        # instead of approximating the asymmetric nape with a sphere.
        x = .44*(2*u-1)
        z = .37-.98*v
        return head_surface(.5+np.arctan2(x,z)/(2*PI),1-np.hypot(x,z)/PI)

    def over(p, u, v):
        wave = np.sin(.103*p[:,0]+1.2*v)
        length = (47+12*wave)*ease(0,.24,v)*ease(1,.76,v)
        length *= ease(.50,.36,abs(u-.5))
        return xyz(.24*wave,-1.31*(v-.37),-1), length, .66, 14

    cap = Grid(47, 32, crown, wrap=False)
    coat.grow(cap,model.weights("head",len(cap.p)),lambda *_: WHITE,over,6.3,"Crown")


def forehead(model, coat):
    """A shallow fleece follows the forehead, stopping above the moving brows."""
    def surface(u, v):
        x = (u-.5)*(238-69*v)
        y = 44+144*v
        return xyz(x, H+y, skull_z(x, y))

    def nap(p,u,v):
        x, y, _ = p.T
        y = y-H
        across = np.sin(x*.12-.038*y)+.32*np.cos(y*.21+.31*x)
        clear = ease(113, 89, abs(x))*ease(45,63,y)
        clear *= 1-ease(35,53,abs(x))*ease(116,83,y)
        return xyz(.24*across+.005*x,1,-.5), (7+9*v)*clear*ease(190,161,y),.63,6.4

    g = Grid(58,34,surface,wrap=False)
    coat.grow(g,model.weights("head",len(g.p)),head_paint,nap,12,"Crown")

    # Feather the short forehead into the longer locks. Keep the dark
    # point on the crown clear of overlapping white fibres.
    def ridge(u, v):
        y = 146+49*v
        x = (2*u-1)*head_curve(y)[:,0]*.87
        return xyz(x, H+y, skull_z(x,y))

    def loft(p, u, v):
        x, y, _ = p.T
        part = .48*np.sin(.086*x+.041*(y-H))+.28*np.sin(.11*x-.07*(y-H))
        # Carry the forehead pile over the horizon of the skull. Open the
        # centre part only above the tip of the dark marking.
        lift = ease(0, .40, v)*ease(1, .78, v)
        lift *= np.maximum(ease(4, 26, abs(x)), ease(.46, .67, v))
        # The dark embroidery is clipped short. Only the surrounding
        # white pile grows into the crest, even with glTF alpha testing.
        lift *= ease(.15, .93, head_paint(p, u, v)[:, 0])
        return xyz(.002*x+.45*part, 1, .26), (49+13*part)*lift, 1.76, 16

    bridge = Grid(52, 14, ridge, wrap=False)
    bridge.pile_normal = unit(bridge.n+np.array([0, 0, 1.22]))
    coat.grow(bridge,model.weights("head",len(bridge.p)),head_paint,loft,11.6,"Crown")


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

    def lock(start, tip, radius, tint, length, slope=.35, density=3.2, bend=0):
        start, tip = np.array(start)+[0,H,0], np.array(tip)+[0,H,0]
        arc = (start+tip)*.5+[0, bend, .29*radius]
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
        # A guide tube is a volume of fur, not a solid horn. Transport
        # the broad skull normal through it for softer light at the tips.
        g.pile_normal = unit((g.p-[0, H, 50])/np.square([214, 184, 152]))
        coat.grow(g, coat.model.weights("head", len(g.p)), lambda *_: tint, flow, density, "Crown", guide=guide)

    # Short, swept crowns are staggered like overlapping tufts of fleece.
    lock((-12,158,77), (13,214,77), 29, WHITE, 44)
    lock((5,159,90), (56,204,89), 26, WHITE, 46, .43, 4, -4)
    lock((-42,154,103), (-68,210,100), 28, WHITE, 45)
    lock((-86,139,112), (-109,194,90), 22, WHITE, 37)
    lock((62,144,115), (103,201,101), 29, WHITE, 42)
    for s in (-1,1):
        lock((s*118,108,145), (s*130,178,113), 16, INK, 33, .49, 7)
        lock((s*120,118,139), (s*126,165,128), 12, INK, 24)
        lock((s*134,98,88), (s*151,142,73), 22, INK, 30)
        lock((s*101,89,173), (s*128,137+4*s,154), 17, WHITE, 32, .46, 6, -3)
        lock((s*91,107,176), (s*100,153-4*s,149), 14, WHITE, 36, .45, 5, -6)
        lock((s*138,85,141), (s*165,112,131), 16, WHITE, 36, .44, 6)
        lock((s*156,80,124), (s*196,129,87), 22, INK, 34)
        lock((s*148,52,157), (s*190,89,136), 22, WHITE, 35)
        lock((s*176,23,112), (s*215,69,88), 24, INK, 37, .49, 6, -3)
        lock((s*186,-14,115), (s*216,16,96), 23, INK, 38, .49, 6, -4)
        lock((s*173,-60,130), (s*215,-38,109), 21, INK, 37, .45, 6, -4)
        lock((s*154,-62,145), (s*197,-50,126), 15, WHITE, 28)
        lock((s*128,-92,110), (s*181,-78,71), 22, INK, 38)
        lock((s*138,-58,147), (s*189,-35,125), 16, WHITE, 30)
        lock((s*126,-74,139), (s*165,-69,128), 13, WHITE, 28)
        lock((s*168,44,118), (s*202,84,105), 20, INK, 36, .49, 7)
        # The white fans pass over the dark ruff in alternating layers.
        # Their roots sit just behind the cheek plane; the tips roll back
        # into the side view instead of forming a hard edge at the temples.
        lock((s*135,65,162), (s*192,95+6*s,145), 17, WHITE, 41, .51, 5, -5)
        lock((s*143,54,157), (s*202,77-3*s,134), 10, WHITE, 30, .44, 6, -4)
        lock((s*149,31,153), (s*207,54-6*s,122), 14, WHITE, 39, .42, 6, -2)
        lock((s*143,20,157), (s*186,32-3*s,145), 12, WHITE, 30, .50, 5, 2)
        lock((s*149,0,150), (s*209,20+8*s,117), 9, WHITE, 33, .50, 6, -4)
        lock((s*154,-17,145), (s*195,-21,130), 8, WHITE, 28, .38, 5, -2)
        lock((s*149,-37,150), (s*205,-25+4*s,119), 14, WHITE, 44, .43, 5, -4)
        lock((s*188,-42,117), (s*219,-7,93), 18, INK, 34, .52, 5)
        lock((s*119,-71,154), (s*172,-69,114), 13, WHITE, 39, .42, 5, -4)
        lock((s*116,-84,133), (s*164,-95,98), 15, INK, 34, .41, 4, -2)
        # Let the rear wisps fall into the collar instead of ending in
        # a straight line where the jaw curves beneath the head.
        lock((s*132,-43,-48), (s*114,-109+6*s,-63), 19, WHITE, 40, .46, 3.9, 5)
        lock((s*64,-45,-78), (s*76,-106-4*s,-84), 22, WHITE, 39, .42, 3.9, -4)
        lock((s*31,-48,-87), (s*20,-103+7*s,-94), 18, WHITE, 39, .36, 3.6)
