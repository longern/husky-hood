"""Offline grooming and transport bake. Geometry is in metres, guides in mm."""
import ctypes
import os
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from scipy.cluster.vq import kmeans2, vq
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree

from mesh import ease, unit

BED = {"Crown": .35, "Cheeks": .27, "Pelt": .51}
# Minimum draw fractions apply only to the two interleaved card buffers.
# Expression-controlled tufts always use their complete index range.
MINIMUM = {"Crown fringe": .41, "Pelt fringe": .22}


def fibre_profile(nodes, panels, slide):
    meshes = [(i, node["name"]) for i, node in enumerate(nodes) if "mesh" in node]
    patches = [[i, MINIMUM.get(name, 1)] for i, name in meshes if name.endswith(" fringe")]
    if not patches:
        return None
    profile = {"id": "fibre-cards", "version": 1, "patches": patches, "detail": [258, 1620],
               "transport": {"undercoat": [i for i, name in meshes if name in BED],
                             "span": 2.45, "occlusion": .9, "scatter": .9},
               "coverage": "vertex-alpha", "range": "suffix"}
    if panels and slide:
        ids = {name: i for i, name in meshes}
        profile["padding"] = {"base": ids["Pelt"], "fringe": ids["Pelt fringe"],
                              "panels": panels, "slide": slide, "floor": 0,
                              "recovery": .085, "frequency": 6.2}
    return profile


def norm(v):
    return np.linalg.norm(v, axis=-1)


def load_baker(directory):
    source = Path(__file__).with_name("visibility.cpp")
    target = Path(directory) / "visibility.so"
    subprocess.run([os.environ.get("CXX", "c++"), "-std=c++17", "-O3", "-ffast-math",
                    "-fPIC", "-shared", str(source), "-o", str(target)], check=True)
    fn = ctypes.CDLL(str(target)).bake
    vec = np.ctypeslib.ndpointer(dtype="f4", flags="C_CONTIGUOUS")
    dims = np.ctypeslib.ndpointer(dtype="i4", shape=(3,), flags="C_CONTIGUOUS")
    count = ctypes.c_int
    fn.argtypes = [dims, ctypes.c_float, vec, count, vec, vec, count, vec, vec,
                   count, vec, vec, vec, vec, count]
    fn.restype = None
    return fn


# Integrated optical coverage of the 4 x 4 guide set at calibration, in
# 8-bit alpha texels. Keep this stable across edits to the display mask so
# filtering or trimming the transparent margins cannot change extinction.
MASS = np.array([1358688, 1311182, 1382018, 1407141, 1315424, 1517972, 1348526, 1324264,
                 1574789, 1810878, 1680735, 1618375, 1605905, 1656285, 1544613, 1500532]) / (255*144*256)


def visibility(bake, meshes, head, collar=False):
    """Return incident flux and a bent normal offset at the surface and along each guide."""
    if head:
        step = 1.9
        patches = [k for k in meshes if k.endswith(" fringe") and k != "Pelt fringe"]
        solids = ["Crown", "Cheeks", "Whisker pads", "Chin", "Nose", "Eyeliner", "Velvet brows", "Eye sockets", "Eyes"]
    else:
        step = 4.3
        patches = ["Pelt fringe"]
        solids = ["Pelt", "Paw pads", "Claws", "Paw soles"]
    geometry, opacity, ribbons, mass, points, normals, reach = [], [], [], [], [], [], []
    sizes = {}

    def add_surface(k, strength, rotation=None):
        p = meshes[k].p.astype(float)*1000
        if rotation is not None:
            p = p @ rotation
        triangles = p[meshes[k].tri.reshape(-1, 3)]
        geometry.append(triangles)
        opacity.append(np.full(len(triangles), strength))

    for key in solids:
        add_surface(key, 3.)
    # Use averaged head turns for shading the collar. A second body-only
    # pass decides which ribbons are safe to prune when the head turns.
    if collar:
        for key in ("Crown", "Cheeks", "Chin", "Whisker pads"):
            for theta in (-.62, 0., .62):
                c, s = np.cos(theta), np.sin(theta)
                add_surface(key, .62, np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]))
    for key in patches:
        batch = meshes[key]
        q = batch.p.reshape(-1, 4, 3).astype(float)*1000
        n = unit(batch.n.reshape(-1, 4, 3).mean(1))
        start, end = q[:, :2].mean(1), q[:, 2:].mean(1)
        length = norm(end-start)
        tile = (batch.uv[::4].astype(float)*4/65535).astype(int)
        ribbons.append(q)
        mass.append(MASS[tile[:, 0]+4*tile[:, 1]]*(.57 if head else .52))
        samples = np.stack([start+n*np.minimum(length*.19, 2.5)[:, None],
                            start*.45+end*.55, end*.92+start*.08], 1)
        points.append(samples.reshape(-1, 3))
        normals.append(np.repeat(n, 3, axis=0))
        reach.append(np.repeat(np.clip(length*1.45+25, 30, 75 if head else (134 if collar else 100)), 3))
        sizes[key] = len(q)*3
    for key in solids:
        p, n = meshes[key].p.astype(float)*1000, meshes[key].n
        points.append(p+n*(2.2 if head else 4.1))
        normals.append(n)
        reach.append(np.full(len(p), 50 if head else (124 if collar else 86)))
        sizes[key] = len(p)

    def join(data):
        return np.ascontiguousarray(np.concatenate(data), "f4")

    triangles, weights, cards, alpha, p, n, span = map(join, (geometry, opacity, ribbons, mass, points, normals, reach))
    origin = (p.min(0)-step*5).astype("f4")
    dims = np.ceil((p.max(0)-origin)/step+5).astype("i4")
    result = np.empty((len(p), 4), "f4")
    bake(dims, step, origin, len(triangles), triangles, weights, len(cards), cards,
         alpha, len(p), p, n, span, result, 72)
    out, i = {}, 0
    for key, size in sizes.items():
        block = result[i:i+size]
        out[key] = block.reshape(-1, 3, 4) if key in patches else block
        i += size
    return out


def comb(key, batch, noise):
    """Deflect tips with a shared flow field and return its shading gradients."""
    def field(p, scale, offset):
        coords = np.array([3.12, 28.95, 52.31])*(1+offset)+p/scale
        return map_coordinates(noise, coords.T, mode="grid-wrap", order=1)/.556

    xyz = batch.p.reshape(-1, 4, 3)
    p = xyz.astype(float)*1000
    root, tip = p[:, :2].mean(1), p[:, 2:].mean(1)
    mid, length, direction = (tip+root)*.5, norm(tip-root), unit(tip-root)

    def stream(scale, offset):
        taps = [(-1.3, .25), (-.65, .36), (0, .44), (.65, .36), (1.3, .25)]
        return sum(field(mid+direction*t*scale, scale, offset)*a for t, a in taps)

    base = batch.n.reshape(-1, 4, 3)
    n = unit(base.mean(1))
    across = unit(p[:, 1]-p[:, 0])
    a = unit(across-n*(across*n).sum(1, keepdims=True))
    t = unit(np.cross(n, a))
    head = key != "Pelt fringe"
    short = key not in MINIMUM
    scale = 8 if short else (15 if head else 21)
    broad = field(mid, scale*2.2, 1)
    f = np.clip(stream(scale, 4.8), -2.4, 2.4)
    g = np.clip(stream(scale*.56, 9.3), -2.4, 2.4)
    roll = np.tanh(.50*field(mid, scale*2.9, 8)+.45*stream(scale*1.15, 7))
    rise = np.tanh(.58*f+.35*g+.28*broad)
    strength = .42 if short else 1.
    limit = np.clip((length-8)/28, 0, 1)*(.80 if head else 1)*strength
    sway = (.22*roll+.048*g)*limit*(1.73 if head else .99)
    lift = rise*limit*(.199 if head else .089)
    if not head:
        # Gather tips toward the ridges of the same field along the nap.
        offset = a*(scale*.33)
        slope = np.tanh(field(mid+offset, scale, 4.8)-field(mid-offset, scale, 4.8))
        sway += .19*slope*limit
        lift += .045*f*limit
    delta = (a*sway[:, None]+n*lift[:, None])*length[:, None]
    xyz[:, 2:] += delta[:, None]*.001
    angle = stream(scale*.76, 4.1)
    smooth = (a*np.tanh(.48*angle+.45*roll)[:, None]*.35+
              t*np.tanh(.55*rise+.46*field(mid, scale*1.3, 11))[:, None]*.24)
    if not head:
        smooth -= .29*a*(slope*limit)[:, None]
    value = 1+.72*strength*(.077*f+.035*g+.058*broad)
    return strength*smooth, value, rise


def shade_pile(key, batch, flux, groom):
    smooth, value, rise = groom
    short = key not in MINIMUM
    # Light pile returns more indirect light. Keep bright tips distinct
    # from roots even in a standard viewer with no volume support.
    col = batch.color.reshape(-1, 4, 4)
    lin = col[:, :, :3].astype(float)/255.
    scatter = .78
    r, m, end = flux[:, :, 0].T
    warm = np.clip((lin[:, 0, 1]-.02)*1.3, 0, 1)
    ao0 = .55+.09*warm+.40*(.62*r+.38*m)
    ao1 = .85+.04*warm+.22*(.25*m+.75*end)
    ambient = np.stack([ao0, ao0, ao1, ao1], axis=1)
    ambient = 1+scatter*(ambient-1)*(.80 if short else 1)
    fres = (1-np.clip(lin[:, 0].sum(1)*1.45, 0, 1))[:, None, None]
    tone = lin*ambient[:, :, None]*value[:, None, None]
    rim = np.array([.003, .003, .009, .009])[:, None]*np.array([.86, .98, 1.08])
    tone += fres*rim*scatter*(.89+.58*rise[:, None, None])
    col[:, :, :3] = np.rint(255*np.clip(tone, 0, 1))
    bent = flux[:, 0, 1:]*.30+flux[:, 1, 1:]*.50+flux[:, 2, 1:]*.20
    base = batch.n.reshape(-1, 4, 3)
    if key == "Pelt fringe":
        # Keep the broad light wrap on the backing. The long tips turn
        # toward the shared lock tangent while roots retain its normal.
        fall = np.array([.19, .19, .84, .84])
        base[:] = unit(base+bent[:, None]+smooth[:, None]*fall[None, :, None])
    else:
        base[:] = unit(base+(bent*.83+smooth)[:, None]*1.20)


def shade_bed(key, batch, flux):
    """Smooth ambient attenuation along the surface without bleeding through it."""
    n = batch.n
    n[:] = unit(n+.60*flux[:, 1:]*1.20)
    v = flux[:, 0]
    p = batch.p.astype(float)*1000
    dist, idx = cKDTree(p).query(p, k=19)
    sigma = 18 if key == "Pelt" else 8
    w = np.exp(-dist**2/(2*sigma**2))*np.maximum(0, (n[idx]*n[:, None]).sum(2))**2
    v = .14*v+.86*(v[idx]*w).sum(1)/w.sum(1).clip(min=1e-6)
    a = 1-.81*BED[key]*(1-v)
    batch.color = np.full((len(p), 4), 255, "u1")
    batch.color[:, :3] = np.rint(np.clip(a[:, None], 0, 1)*255)


def crop(batch, bounds):
    """Crop the geometry and its UVs together to reduce overdraw."""
    p = batch.p.reshape(-1, 4, 3)
    n = batch.n.reshape(-1, 4, 3)
    uv = batch.uv.reshape(-1, 4, 2)
    tile = np.floor(uv[:, 0]/65535*4).astype(int)
    ends = bounds[tile[:, 0]+4*tile[:, 1]]
    x = np.rint((ends+tile[:, :1])*(65535/4))
    left, right = [0, 0, 2, 2], [1, 1, 3, 3]
    u = uv[:, left, 0].astype(float)
    f = ((x-u)/(uv[:, right, 0]-u))[:, :, None]
    p[:] = p[:, left]*(1-f)+p[:, right]*f
    n[:] = unit(n[:, left]*(1-f)+n[:, right]*f)
    uv[:, :, 0] = x


def prune(key, batch, visibility):
    """Keep short pile, moving joints and every expression-driven card."""
    p = batch.p.reshape(-1, 4, 3)
    root = p[:, :2].mean(1)
    extent = norm(p[:, 2:].mean(1)-root)*1000
    body = key == "Pelt fringe"
    keep = (visibility[:, :, 0].max(1) > (.022 if body else .052)) | (extent < 12)
    if body:
        keep |= (abs(root[:, 0]) > .25) | (root[:, 1] > 1.395) | (root[:, 1] < .90)
    assert batch.ordered
    assert np.array_equal(batch.tri.reshape(-1, 6), np.arange(len(p))[:, None]*4+[0, 1, 2, 1, 3, 2])
    ids = np.flatnonzero(keep)
    if body:
        # Composite short nap before the guard hairs. Repeat the order in
        # each density band so the smallest draw range retains both layers.
        n = unit(batch.n.reshape(-1, 4, 3).mean(1))
        lift = ((p[:, 2:].mean(1)-root)*n).sum(axis=1)
        cuts = np.linspace(0, 1-MINIMUM[key], 5)[1:]
        bands = np.split(ids, np.rint(len(ids)*cuts).astype(int))
        ids = np.concatenate([b[np.argsort(lift[b], kind="stable")] for b in bands])
        if batch.pile is not None:
            batch.pile = batch.pile.reshape(-1, 4, 4)[ids].reshape(-1, 4)
    vertices = (ids[:, None]*4+np.arange(4)).ravel()
    for attr in ("p", "n", "uv", "joints", "weights", "color"):
        setattr(batch, attr, getattr(batch, attr)[vertices])
    batch.tri = batch.tri[:6*len(ids)]


def bake_slide(batch):
    """Bend long guards along their actual grain, without another vertex stream."""
    packed = batch.pile.reshape(-1, 4, 4)
    p = batch.p.reshape(-1, 4, 3).astype(float)
    d = p[:, 2:].mean(1)-p[:, :2].mean(1)
    n = unit(batch.n.reshape(-1, 4, 3).mean(1))
    # On flattening a tuft of height h and length L, its projection t
    # grows by L-t = h²/(L+t). Store the slide per unit of lost height.
    h = np.clip((d*n).sum(1), 0, .08)*(packed[:, 0, 2] != 0)
    packed[:, 2:, 3] = np.rint(h[:, None]*(255/.08))
    tangent = d-h[:, None]*n
    slide = unit(tangent)*np.minimum(.64, h/np.maximum(1e-6, norm(d)+norm(tangent)))[:, None]
    # Use the upper four bits of the panel byte for a small direction
    # table. Weight longer guards more heavily, keeping slot zero still.
    active = h > .004
    if active.sum() < 16:
        return [[0., 0., 0.]]
    weight = np.clip((h[active]/.010)**2, 1, 12).astype(int)
    samples = np.repeat(slide[active], weight, axis=0)
    centres = kmeans2(samples, 15, minit="++", seed=21)[0]
    table = np.vstack(([0., 0., 0.], centres)).round(5)
    indices = vq(slide, table)[0]
    packed[:, 2:, 2] |= (indices[:, None] << 4).astype("u1")
    return table.tolist()


def filter_pile(batch):
    """Denoise the per-card shading within a clump, protecting dye boundaries."""
    geom = batch.p.reshape(-1, 4, 3)*1000
    root = geom[:, :2].mean(1)
    length = norm(geom[:, 2:].mean(1)-root)
    width = norm(geom[:, 1]-geom[:, 0])
    loft = .72*ease(3, 31, length)+.28*ease(.55, 2.30, length/np.maximum(.1, width))
    normals = batch.n.reshape(-1, 4, 3)
    n = unit(normals.mean(1))
    color = batch.color.reshape(-1, 4, 4)
    pigment = color[:, :, :3].astype(float)/255
    mean = pigment.mean(1)
    dist, idx = cKDTree(root).query(root, k=list(range(1, min(17, len(root))+1)))
    trust = np.sum(n[:, None]*n[idx], axis=2).clip(0, 1)**8
    chroma = unit(mean+.005)
    hue = (1-(chroma[:, None]*chroma[idx]).sum(axis=2)).clip(0, 1)
    value = (np.sqrt(mean[:, None, 1])-np.sqrt(mean[idx, 1]))**2
    r = np.maximum(3, dist[:, -1:]*.61)
    trust *= np.exp(-.5*(dist/r)**2-21*hue-20*value)
    w = trust/np.maximum(1e-6, trust.sum(axis=1, keepdims=True))
    guide = unit((n[idx]*w[:, :, None]).sum(axis=1))
    # Keep curvature across each blade while reducing variation between neighbours.
    delta = normals-n[:, None]
    avg = .85-.52*loft
    revised = unit(n+(guide-n)*avg[:, None])
    normals[:] = unit(revised[:, None]+delta*(1-.55*avg[:, None, None]))
    bed = np.einsum("ij,ijkl->ikl", w, pigment[idx])
    p = pigment+(bed-pigment)*(.91-.49*loft)[:, None, None]
    tone = p.mean(axis=1, keepdims=True)
    c = tone+(p-tone)*(.30+.56*loft)[:, None, None]
    color[:, :, :3] = np.rint(255*c.clip(0, 1))
    # Short, squat tufts contribute nap instead of a full sheet of opaque hair.
    alpha = np.column_stack([.50+.50*loft, .61+.39*loft])
    color[:, :, 3] = np.rint(alpha.repeat(2, axis=1)*255)


def bake_groom(meshes, bounds):
    noise = np.random.default_rng(3117319).normal(size=(80, 80, 80))
    # Use the actual layered, combed geometry for both visibility passes.
    # Keep the portrait's existing visibility and morph calibration intact.
    if "Pelt fringe" in meshes:
        body = meshes["Pelt fringe"]
        groom = comb("Pelt fringe", body, noise)
        p = body.p.reshape(-1, 4, 3)
        span = p[:, 2:].mean(1)-p[:, :2].mean(1)
        trim = .04+.15*ease(38, 70, norm(span)*1000)
        p[:, 2:] -= (span*trim[:, None])[:, None]
    with tempfile.TemporaryDirectory() as directory:
        bake = load_baker(directory)
        flux = visibility(bake, meshes, head=True)
        safe = {"Crown fringe": flux["Crown fringe"]}
        if "Pelt fringe" in meshes:
            safe["Pelt fringe"] = visibility(bake, meshes, head=False)["Pelt fringe"]
            flux.update(visibility(bake, meshes, head=False, collar=True))
    contacts = {"Nose": .16, "Eye sockets": .18, "Chin": .37, "Whisker pads": .50,
                "Paw pads": .28, "Claws": .28}
    for key, samples in flux.items():
        batch = meshes[key]
        if key.endswith(" fringe"):
            field = groom if key == "Pelt fringe" else comb(key, batch, noise)
            shade_pile(key, batch, samples, field)
            crop(batch, bounds)
            if key in safe:
                prune(key, batch, safe[key])
            filter_pile(batch)
            if batch.pile is not None:
                batch.slide = bake_slide(batch)
        elif key in BED:
            shade_bed(key, batch, samples)
        elif key in contacts and batch.color is not None:
            rgb = batch.color[:, :3]
            rgb[:] = np.rint(rgb.astype(float)*(1-.78*contacts[key]*(1-samples[:, :1])))
