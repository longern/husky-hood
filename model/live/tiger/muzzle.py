"""Connected whisker pads, soft nose leather, lips, inner cheeks and mandible."""
import numpy as np

from head import H, skull_z, fill_bridge
from mesh import Grid, xyz, ease, mix, colors, sphere, curve, PI
from coat import WHITE, velvet_uv

HALF = 88
LIP_STEPS = 88


def lip(x):
    a = np.abs(x)
    # The tiny central split gives way to two round pads. Lift the
    # outer thirds only, preserving the channel between the canines.
    cleft = np.exp(-.64*(a/18.1)**2-.36*(a/18.1)**4)
    return -113.4+7.15*cleft+13.3*(a/HALF)**3.25+13.8*ease(35,68,a)


def lip_z(x):
    a = np.abs(x)
    return 237-75*(a/HALF)**2.6-4.5*ease(35,64,a)*ease(83,72,a)


def chin_edge(x):
    a = np.abs(x)
    seam = 3.50*np.exp(-(x/14.0)**2-.22*(x/15.4)**4)+.045*ease(58, 50, a)
    return lip(x)-seam*ease(58, 53, a)


def pads(u, v):
    x = (u-.5)*2*(HALF+20*v)
    a = abs(x)
    lower = lip(x)
    upper = -18-54*ease(0, 107, a)
    y = lower+(upper-lower)*v
    base = skull_z(x, y)
    slope = ease(.92, .27, v)
    plump = (12.1+16.6*np.exp(-((a-24)/25)**2))*np.abs(np.sin(v*PI))**.54*ease(.87, .37, v)
    groove = np.exp(-(a/10.7)**2)*(5.6-1.8*v)*ease(.42, .05, v)
    z = (base-1)*(1-slope)+lip_z(x)*slope+plump-groove*slope
    # Round the bridge up behind the leather. Recess the pads where they
    # wrap underneath it, leaving the lower outline of the nose intact.
    z += 20.7*np.exp(-(x/41)**2-((y+49.0)/16)**2)
    z += 10.2*np.exp(-((a-31.0)/13.8)**2-((y+56.7)/11.3)**2)
    z -= 7.45*np.exp(-(x/23)**2-((y+72.5)/11)**2)
    z = base-1+(z-base+1)*ease(HALF+15*v, 43+18*v, a)
    return xyz(x, y+H, z)


def lower_jaw(u, v):
    # Arc from the hidden hinge, under the chin, up to the lower lip.
    # At the two corners the upper pad, lining and lower lip meet exactly.
    x = 2*HALF*(u-.5)*(.82+.18*np.sin(.5*v*PI))
    edge = chin_edge(x)
    width = ease(128, 0, abs(x))
    chin = curve([[0, -9, 77], [.19, -24.0, 122], [.42, -29.7, 164], [.67, -20.4, 204],
                  [.85, -10.6, 225], [1, 0, 235]])
    h, z = chin(v).T
    oval = -126+23*(x/HALF)**2
    y = oval+(edge-oval)*ease(.6, 1, v)+h*(.49+.51*width)
    z = z+(lip_z(x)-237)*ease(0, .87, v)
    # Let the side rolls make contact at rest. Only the short central
    # cleft and the space behind the two canines remain recessed.
    contact = pads(u, np.zeros_like(u))[:, 2]
    recess = (5.8+4.5*np.exp(-((abs(x)-24.5)/12)**4))*ease(49, 31, abs(x))
    rest = lip_z(2*HALF*(u-.5))-2
    z += (contact-rest)*ease(.81, 1, v)
    z -= recess*ease(.70, .97, v)
    z -= ease(65, HALF, abs(x))*(1-v)*57
    return xyz(x, H+y, z)


def jaw_delta(p):
    """Rotate the mandible about a transverse hinge, feathering into the cheeks."""
    x, y, z = p.T
    hinge = np.maximum(0, 1-(x/91)**2)**1.20
    angle = .364*hinge
    c, s = np.cos(angle)-1, np.sin(angle)
    rise, reach = y-H+92, z-80
    return xyz(-.04*x*hinge, c*rise-s*reach, s*rise+c*reach)


# The short, rounded opening sits under two nearly stationary whisker pads.
# Rows are distance from the centre at rest, half-width, upper and lower rim.
speech = curve([
    [0, 0, -106.35, -161.8], [10, 9.6, -107.5, -160.6],
    [24, 23, -111.9, -155.3], [34, 32, -112.3, -148.5],
    [42, 38.9, -111.4, -141.3], [48, 43.6, -111.2, -134.3],
    [52, 45.9, -112.2, -128.4], [56, 47.2, -114.8, -121.1],
    [58, 48.05, -117.4, -117.4], [60, 49.0, -117, -117],
    [64, 52.0, -113.3, -113.3], [70, 62.8, -106.6, -106.6],
    [78, 75.1, -96, -96], [88, 88, -86.1, -86.1]
])


def speech_delta(u):
    """The two rims end at the same point just behind each mouth corner."""
    low = lower_jaw(u, np.ones_like(u))
    high = pads(u, np.zeros_like(u))
    x = low[:,0]
    a = abs(x)
    width, top, bottom = speech(a).T
    horizontal = np.sign(x)*width-x
    set_back = -14.5*ease(31,58,a)*ease(81,58,a)
    # Release the lip from behind both fangs into one continuous lower arc.
    lower_z = 219.8-35.2*(np.minimum(a,58)/58)**2.4
    lower_z += (high[:,2]+set_back-lower_z)*ease(49,58,a)
    lower_z -= 4.0*ease(54,17,a)
    lower = xyz(horizontal, H+bottom-low[:,1], lower_z-low[:,2])
    upper = xyz(horizontal, H+top-high[:,1], set_back)
    return lower, upper


def pad_delta(u, v):
    return speech_delta(u)[1]*ease(.78, 0, v)[:,None]


def lower_delta(grid):
    turn = jaw_delta(grid.p)
    edge = lower_jaw(grid.u, np.ones_like(grid.u))
    delta = turn+(speech_delta(grid.u)[0]-jaw_delta(edge))*ease(.56, 1, grid.v)[:,None]
    # Round the lip back over the foam. The frontmost point should sit
    # just below the lining, leaving both stitched boundary rows intact.
    roll = ease(54, 17, abs(edge[:,0]))
    t = 1-grid.v
    delta[:,2] += 5.85*roll*ease(0, .046, t)*ease(.33, .052, t)
    return delta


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
    salmon = model.material("Tiger • Rose nose", roughness=.38)
    materials = model.doc["materials"]
    materials[salmon]["extensions"] = {"KHR_materials_sheen": {
        "sheenColorFactor": [.30,.16,.14], "sheenRoughnessFactor": .47}}
    ivory = model.material("Tiger • Milk teeth", "fffaf1", .47)
    cavity = model.material("Tiger • Inner mouth")
    pink = model.material("Tiger • Tongue", roughness=.72)
    # Reuse the neutral nap texture for the fabric inside the mouth.
    for cloth in (salmon, pink, cavity):
        materials[cloth]["pbrMetallicRoughness"]["baseColorTexture"] = (
            materials[plush]["pbrMetallicRoughness"]["baseColorTexture"])
    from types import SimpleNamespace
    from inset import panel, closest
    upper, cap = panel(LIP_STEPS)
    upper.groom_rest = upper.p.copy()
    fill_bridge(upper.p)
    x, y, z = upper.p.T
    whiskers = np.ones(len(upper.p))
    for px, py in [(37,-92), (48,-90), (59,-89), (44,-100), (55,-99), (62,-106)]:
        whiskers -= .07*np.exp(-((abs(x)-px)/2.25)**2-((y-H-py)/2.3)**2)
    # Contact shades at the nose, centre groove and rolled edge of the lip.
    shade = (1-.32*ease(.12,0,upper.v)*ease(60,33,abs(x)))*whiskers
    shade -= .16*np.exp(-((y-H+78)/9)**2-(x/26)**2)
    shade -= .025*np.exp(-(x/6.5)**2-((y-H+98)/7)**2)
    pad_targets = {"open": pad_delta(upper.u, upper.v), **lip_warp(upper.p)}
    falloff = ease(.75,16,upper.dist)
    pad_targets = {key:delta*falloff[:,None] for key,delta in pad_targets.items()}
    from cheeks import sew, comb_cheek
    lower=Grid(LIP_STEPS,42,lower_jaw,wrap=False)
    chin_targets={"open":lower_delta(lower),**lip_warp(lower.p)}
    sew(model,coat,upper,lower,pad_targets,chin_targets)
    def thread(points):
        return mix(colors("efaa9d"),colors("ffe8dd"),ease(-75,-52,points[:,1]-H))
    colour = mix(thread(upper.p),WHITE*shade[:,None],ease(0,.50,upper.dist))
    model.add("Whisker pads", plush, velvet_uv(upper), color=colour,
              targets=pad_targets, deform_normals=True)
    def pad_flow(p, u, v):
        x, y, z = p.T
        a = abs(x)
        length = (6.7+3.35*ease(36,69,a))*ease(-.123,.117,v)*ease(.97,.58,v)
        length *= ease(91,73,a)*(1-.97*ease(47,20,a)*ease(.145,.007,v))
        _, normal, delta = closest(x,y-H)
        # Short nap feathers onto the pink inset. Hairs outside the seam
        # keep their predominantly downward flow and brush past it.
        tuck = ease(7.5,0,delta)
        length = length*ease(0,12,delta)+3.12*ease(12,0,delta)
        old = comb_cheek(p)
        comb = mix(old,xyz(-normal[:,0],-normal[:,1]-.15,.15),tuck)
        return comb, length, .61, 6.1-2.85*tuck

    def pad_tone(p, u, v):
        shade = (.94+.08*ease(.006,.14,v))-.17*np.exp(-((p[:,1]-H+76)/10)**2-(p[:,0]/25)**2)
        return WHITE*shade[:,None]
    coat.grow(upper, model.weights("head", len(upper.p)), pad_tone, pad_flow, 18.8,
              "Whisker", pad_targets, plush=True)

    # Short nap emerging from the white edge. Use the pad's own skin and
    # lip deltas so this seam cannot swim independently of the face.
    rim = SimpleNamespace(p=upper.p,n=upper.n,u=upper.u,v=upper.v,
                          tri=upper.tri[upper.dist[upper.tri].max(axis=1)<2.45])
    def lip_flock(p,u,v):
        x,y,z = p.T
        _, normal, gap = closest(x,y-H)
        a,b = normal.T
        swirl = .19*np.sin(.43*x+.8*y)+.13*np.sin(x-.25*y)
        tangent = xyz(-a+b*swirl,-b-a*swirl-.12,.42)
        reach = (2.23+.72*gap)*(.94+.13*b+.09*np.sin(x*.31+y*.23))
        return tangent,reach,.48,2.73
    state = coat.rng
    coat.rng = np.random.default_rng(12834)
    coat.grow(rim,model.weights("head",len(rim.p)),lambda *_: WHITE*.985,
              lip_flock,71,"Whisker",pad_targets,plush=True)
    coat.rng = state

    g = cap
    x,y,z = g.p.T
    _,_,d = closest(x,y-H)
    def pink_nap(p):
        a, b, d = p.T
        blush = mix(colors("ee867c"), colors("ffc5bd"), ease(H-80, H-49, b))
        # A short pale roll around the seam, not a uniform specular rim.
        roll = .80*ease(H-64,H-51,b) + .08*ease(17,33,abs(a))
        return mix(blush,colors("ffe9df"),roll)
    tint = pink_nap(g.p)
    nares = np.exp(-((abs(x)-19.2)/6.8)**2-((y-H+65-.28*(abs(x)-20))/3.5)**2)*ease(244, 254, z)
    tint = mix(thread(g.p),tint,ease(0,.86,-d))
    g.uv = .5+(g.p[:,:2]-[0,H-66.5])*[.010, -.020]
    seam = np.exp(-(x/2.4)**2)*ease(H-63, H-80, y)
    model.add("Nose", salmon, g, color=tint*(1-.045*nares-.046*seam)[:,None])

    def flock(p,u,v):
        a,b,d = p.T
        reach = 1.18*ease(.08,1.68,-closest(a,b-H)[2])*(1-.39*ease(261,268,d))
        return xyz(.36*np.tanh(a/11),-1.,-.09),reach,.64,1.65
    coat.grow(g,model.weights("head",len(g.p)),lambda p,*_:pink_nap(p),flock,12,
              "Crown",plush=True)

    g = lower
    tint = WHITE*(.99-.24*ease(.85, 1., g.v)*ease(60,33,abs(g.p[:,0]))-.08*ease(.52,.18,g.v))[:, None]
    # Follow the curved section rather than projecting from the front.
    g.uv = .5*g.uv+.25
    model.add("Chin", plush, g, color=tint, targets=chin_targets, deform_normals=True)
    def chin_flow(p, u, v):
        return xyz(.54*np.tanh(p[:,0]/23),-1,-.26), 14.5*ease(1.07, .76, v), .47, 8.2
    coat.grow(g, model.weights("head", len(g.p)), lambda *_: WHITE*.996, chin_flow, 11, "Chin", chin_targets, plush=True)

    # The two boundary rows share their samples and all displacements
    # with the lips. Turn in immediately behind the lower lip so that
    # the incisors and the back of the tongue clear the lining.
    def interior(u, v, opened=False):
        low = lower_jaw(u, np.ones_like(v))
        high = pads(u, np.zeros_like(v))
        x = high[:,0].copy()
        if opened:
            jaw, pads_open = speech_delta(u)
            low += jaw
            high += pads_open
        pos = mix(low, high, v)
        # Keep a rounded pocket *behind* the closed lips. A flat sheet
        # pulled out from the seam would reverse its normals as the jaw
        # opens. The two lines of stitching stay fixed on their lips.
        depth = np.where((v > 0) & (v < 1), np.sin(v*PI), 0)
        # An oval back wall keeps a little room at the sides even in
        # the closed pose. Unfold the lining as the jaw rotates down.
        span=np.maximum(0.,1.-(x/58.)**2)
        corner=high[np.argmax(x), 2]  # Both boundary rows include the shared end point.
        back=160. if opened else 196.
        bend=5.0 if opened else 17.
        roll=3.35 if opened else 18.
        wall=corner+(back-corner)*span-bend*(1.-span)*np.sqrt(span)
        pos[:,2]-=(pos[:,2]-wall)*depth**.94
        pos[:,1]-=(roll+(6.5-roll)*ease(53,30,abs(x)))*np.sin(2*PI*v)*span**.54
        return pos
    # The contact strips end at a shared point on each side. Distribute
    # interior samples across a slightly narrower row, closing it at the
    # corner with a fan instead of stacking an entire column at the tip.
    from inset import topology_normals
    g = Grid(58,36,lambda u,v:interior(.5+(u-.5)*58/LIP_STEPS,v),wrap=False)
    g.u=.5+(g.u-.5)*np.where((g.v==0)|(g.v==1),58.,55.75)/LIP_STEPS
    g.p=interior(g.u,g.v)
    rows=np.arange(len(g.u)).reshape(37,59)
    strip=g.tri.reshape(36,58,2,3)
    # Split the wider end quads along their short diagonal on each
    # side so the mouth corners stay smooth through the full opening.
    for cells in (strip[0,29:], strip[-1,:29]):
        a,b,c = cells[:,0].T.copy()
        d = cells[:,1,1].copy()
        cells[:,0] = np.stack([a,b,d],axis=1)
        cells[:,1] = np.stack([a,d,c],axis=1)
    middle=strip[1:-1].reshape(-1,3)
    end=strip[[0,-1]].reshape(-1,3)
    faces=[end,middle]
    for side in (0,-1):
        for start,stop,tip in [(1,18,0),(18,35,-1)]:
            # Traverse the sides in the opposite direction to the patch.
            left=rows[start:stop,side]
            right=rows[start+1:stop+1,side]
            cap=np.column_stack([np.full(len(left),rows[tip,side]),left,right])
            faces.append(cap[:,::(-1 if side==-1 else 1)])
    g.tri=np.vstack(faces)
    g.normals_at=lambda p,t=g.tri:topology_normals(p,t)
    g.n=g.normals_at(g.p)
    tint = mix(colors("903f49"), colors("36191e"), ease(.015, .50, g.v))
    tint *= (.42+.58*ease(0,.15,g.v)*ease(1.,.62,g.v))[:,None]
    tint *= (.53+.46*ease(1, .36, abs(2*g.u-1)))[:,None]
    # The lips draw the lining sideways only at its two edges. Let the
    # middle of the pocket lag behind so it cannot cut through the chin
    # when a wide vowel and a fully open jaw are combined.
    lining = lip_warp(g.p)
    slack = .25 * ease(24., 49., abs(g.p[:, 0])) * np.sin(PI * g.v)
    lining["spread"][:, 0] *= 1 - slack
    g.uv = .25+.50*g.uv
    model.add("Mouth", cavity, g, color=tint, deform_normals=True,
              targets={"open": interior(g.u, g.v, True)-g.p, **lining})

    for s in (-1, 1):
        # The canines emerge just below the inside of each pad. Curve
        # the tips inward over the lower lip even when the jaw is shut.
        def fang(x, y, z):
            return xyz(x*(.78+.365*y)+s*(.26*y-.06*y*y), y, z*(.82+.28*y)-.49*y-.04*y*y)
        tooth = sphere([s*24.8, H-111.5, 232.1], [8.3, 11.8, 7.6], 28, 20, fang)
        shade = .44+.56*ease(H-110, H-119, tooth.p[:,1])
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
        move = jaw_delta(np.array([centre]))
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
        x = (31+1.5*ease(.48,.83,v))*width*np.sin(a)
        y = -126-9*width*np.cos(a)-2.3*np.exp(-(x/5.2)**2)*width*ease(1.,.8,v)
        # A soft crown slopes into the sides of the tongue. Taper only the
        # upper face, keeping clearance underneath during speech.
        y -= 2.35*(x/32.5)**2*ease(-124, -118, y)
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
    tone = mix(colors("732b39"), colors("e4887e"), ease(.625, 1., g.v))
    g.uv = .5+.31*np.column_stack((x/33.,g.v-.5))
    tone *= (1.-.44*ease(12,34,abs(x))-.29*ease(-122,-134,y-H))[:,None]
    tone *= (1-.19*np.exp(-(x/3.6)**2)*ease(.99, .78, g.v))[:, None]
    # Show the arched middle of the tongue above the lower lip. Unroll
    # it during extension, so the tip passes through the tooth gap.
    dorsum = ease(.25, .72, g.v)*ease(1.,.75,g.v)
    fold = 10.7*dorsum - 8.1*ease(.76,1.,g.v)
    model.add("Tongue", pink, g, color=tone, deform_normals=True, targets={
        "open": xyz(-.05*x, -39+8*g.v+fold, -10*free),
        "tongueLift": xyz(0, 13*free+4.8*arch, 12*free),
        "tongueOut": xyz(-.09*x*free, 13*ease(.06,.46,g.v)-35*tip+10*arch-.87*fold, 105*free),
        "tongueLeft": xyz(40*tip, 0, -6*tip),
        "tongueRight": xyz(-40*tip, 0, -6*tip),
        "tongueUp": xyz(0, 41*ease(.61,1.,g.v), -4*curl),
        "tongueDown": xyz(0, -25*tip, -6*curl),
        "tongueCurlUp": xyz(0, 24*curl, -13*curl),
        "tongueCurlDown": xyz(0, -21*curl, -12*curl)
    })
