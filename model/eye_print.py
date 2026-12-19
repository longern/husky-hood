"""S18 single-sheet inks and the original S17b live iris. All distances are in mm."""
from pathlib import Path
import hashlib, json, struct
import numpy as np

# Wearer's left and right. Each palette lists linear RGB from the pupil
# outwards, ending with the dark ring at the outer edge of the iris.
LEFT = (
    [.134, .225, .328],
    [.464, .706, .96],
    [.735, .877, .965],
    [.012, .026, .052],
)
RIGHT = (
    [.159, .044, .014],
    [.475, .157, .039],
    [.704, .317, .099],
    [.043, .013, .005],
)

def soft(t,a,b):
    v=np.clip((t-a)/(b-a),0,1)
    return v*v*(3-2*v)

def blend(a,b,t):
    return np.asarray(a)+(np.asarray(b)-a)*t[:,None]

def spot(x,y,w,h):
    return np.exp(-((x/w)**2+(y/h)**2))

def print_eye(positions, side, *, height_scale=1.0, iris_radius=7.13):
    # +X is the wearer's left. Keep both reflections on the same side of the iris.
    x,y,_=positions.T
    u=x-32.55
    v=y-176.60
    xx=u*side
    rng=np.random.default_rng(56+side)
    r=np.hypot(xx,v)
    t=np.arctan2(v,xx)
    # Tilted almond with a pointed medial canthus and a charcoal waterline.
    a=(u+.30)/9.1
    b=(v-.185*u+.58)/height_scale
    height=np.where(b>=0,5.88,5.94)
    margin=5.62*(np.abs(a)**1.79+(np.abs(b)/height)**1.74-1)
    taper=soft(a,-.25,-1.08)
    # Fine, short strokes break up the print's edge. Soft white all around it.
    sky=soft(b,1.0,4.6)
    rim=1.19+1.44*taper+.42*soft(a,.55,1.)+.25*soft(b,0,-4.8)
    wisp=.22*np.sin(4*u+.6*b)+.13*np.sin(10*u-1.7*b)+.2*rng.standard_normal(len(u))
    contour=margin-rim
    white=np.array([.895,.831,.76])
    edge=blend(white,[.31,.272,.244],.68*soft(contour,6.,.45))
    edge=blend(edge,[.017,.013,.014],soft(contour+wisp,2.05,-.52))
    edge=blend(edge,[.006,.004,.006],soft(contour,.5,-.8))
    # A broad iris with a narrow limbal ring and a round pupil. Vary the
    # radial pattern between the two eyes while preserving a common gaze.
    rn=r/iris_radius
    phase=t+.014*np.sin(26*t+4*rn)+.024*np.sin(9*t-6*rn)
    spokes=.11*np.sin(56*phase+3*rn)+.11*np.cos(93*phase-3*rn)+.09*np.sin(172*phase+6*rn)+.058*np.cos(34*phase+5*rn)+.052*rng.standard_normal(len(r))
    fringe=.072*np.sin(53*phase)+.048*np.cos(90*phase)+.05*np.cos(17*phase)
    inner, middle, outer, ring = LEFT if side > 0 else RIGHT
    iris=blend(inner,middle,soft(rn+.6*fringe,.47,.71))
    iris=blend(iris,outer,soft(rn+fringe,.62,.90))
    tone=(.63+.46*soft(v,3.1,-4.4))*(1+spokes+.07*np.cos(13*t+3*r))
    tone*=1-.50*sky
    iris*=tone[:,None]
    iris=blend(iris,ring,soft(rn+.11*fringe,.821,.98))
    iris=blend(iris,[.009,.006,.007],soft(rn,.965,1.053))
    iris=blend(iris,[.002,.002,.004],soft(r,.458*iris_radius,.396*iris_radius))
    # Printed softbox highlights and soft reflected light over the cornea.
    iris+=spot(xx+1.3,v-2.35,5.9,2.6)[:,None]*[.055,.065,.088]
    iris+=spot(xx-2.8,v+3.35,1.65,.55)[:,None]*[.043,.048,.061]
    iris=blend(iris,[.004,.003,.004],soft(margin,-1.14,.24))
    iris+=spot(xx+1.94,v-2.0,1.68,1.33)[:,None]*[.32,.32,.32]
    shine=np.hypot((xx+1.92)*.86,(v-2.06)*1.04)
    iris=blend(iris,[1,1,1],np.maximum(soft(shine,1.09,.53),.96*spot(xx-.05,v-2.72,.47,.51)))
    return blend(iris,edge,soft(margin,-.20,.48))

def print_ink(pos,side,style):
    # Match the S18 pupil line. Keep the irises circular when enlarging
    # the three alternate prints to fit the taller, wider aperture.
    u=(pos[:,0]-36.37)/1.24
    v=(pos[:,1]-177.15)/1.24
    rng=np.random.default_rng(56+side)
    if style=='soft':
        half,center,offset,slope,upper,lower,exponent=9.38,.06,-.36,1.62,6.62,6.61,.64
        radius,pupil,light=8.48,4.82,1.38
    elif style=='keen':
        half,center,offset,slope,upper,lower,exponent=9.94,.07,-.52,2.82,4.94,5.24,.81
        radius,pupil,light=7.74,3.50,1.12
    elif style=='balanced':
        half,center,offset,slope,upper,lower,exponent=9.72,.16,-.41,2.26,5.56,5.95,.77
        radius,pupil,light=7.95,3.97,1.23
    else:
        raise ValueError(f'Unknown eye print: {style}')
    # Two independent eyelids, softly tapered on the inside. The upper edge
    # runs comparatively straight near the tear duct, steeper towards the temple.
    a=(u-center)/half
    b=v-offset-slope*a
    f=np.maximum(0,1-a*a)
    cap=upper*f**exponent*(1+.02*a)
    floor=lower*f**(.72 if style=='soft' else .77)*(1-.16*a)
    top=b-cap
    base=-b-floor
    corner=half*(abs(a)-1.)
    d=np.maximum(np.maximum(top,base)*np.clip(1-.40*a*a,.54,1.),corner)
    up=soft(b,-.87,.84)
    wt=(1.14+.47*up)*(.98-.46*soft(abs(a),.48,1.15))
    contour=d-wt
    # Keep the corners continuous without wrapping into a broad oval outline.
    tip=2.46 if style=='keen' else (1.74 if style=='soft' else 2.16)
    temporal=np.sqrt(((u-(half-.62))/tip)**2+((b-.10)/.84)**2)-1
    medial=np.sqrt(((u+(half-.42))/1.96)**2+((b+.32)/.88)**2)-1
    contour=np.minimum(contour,np.minimum(temporal,medial))
    wisp=.12*np.sin(4.3*u+.4*b)+.095*np.sin(10*u-1.3*b)+.08*rng.standard_normal(len(u))
    white=np.array([.895,.831,.76])
    edge=blend(white,[.30,.268,.239],.54*soft(contour,3.9,.4))
    edge=blend(edge,[.024,.017,.017],soft(contour+wisp,1.19,-.34))
    edge=blend(edge,[.004,.003,.004],soft(contour,.2,-.65))
    # Sight line and specular reflections stay aligned between both eyes.
    x=side*u
    y=v+.16
    t=np.arctan2(y,x)
    r=np.hypot(x,y)
    rn=r/radius
    inner,mid,outer,ring=LEFT if side==1 else RIGHT
    phase=t+.024*np.sin(15*t+5*rn)+.017*np.sin(8*t-4*rn)
    rays=.104*np.sin(58*phase+3*rn)+.091*np.cos(101*phase-4*rn)+.062*np.sin(164*phase+8*rn)+.064*np.cos(27*phase+6*rn)+.052*rng.standard_normal(len(r))
    fringe=.050*np.sin(53*phase)+.056*np.cos(32*phase)+.043*np.cos(21*phase)
    ringpos=(r-pupil)/(radius-pupil)
    iris=blend(inner,mid,soft(ringpos+.82*fringe,-.09,.31))
    iris=blend(iris,outer,soft(ringpos+.89*fringe,.29,.76))
    lum=(.74+.50*soft(y,2.5,-4.6))*(1+rays+.065*np.cos(t*16+r*4))
    lum*=1-.48*soft(top,-4.1,-.29)
    if side==-1:lum*=1.08
    iris*=lum[:,None]
    iris=blend(iris,ring,soft(rn+.12*fringe,.839,.996))
    iris=blend(iris,[.016,.010,.010],soft(rn,.985,1.049))
    iris=blend(iris,[.0016,.0016,.0032],soft(r,pupil+.19,pupil-.19))
    iris+=spot(x+1.45,y-2.2,5.6,2.35)[:,None]*[.045,.060,.088]
    iris+=spot(x-3.23,y+3.28,1.92,.60)[:,None]*[.062,.059,.053]
    iris=blend(iris,[.004,.003,.004],soft(d,-1.28,.22))
    # A shared soft box above camera left plus a pinprick bounce.
    lx=x+2.24
    ly=y-(2.31 if style=='soft' else 1.98)
    iris+=spot(lx,ly,1.70,1.32)[:,None]*[.29,.30,.33]
    shine=np.hypot(lx*.87,ly*1.06)
    iris=blend(iris,[1,1,1],np.maximum(soft(shine,1.13*light,.59*light),.94*spot(lx-2.29,ly-.58,.57,.54)))
    iris+=spot(x-2.46,y+2.60,.66,.40)[:,None]*[.38,.39,.39]
    return blend(iris,edge,soft(d,-.14,.38))

def insert_data(path):
    data = bytearray(path.read_bytes())
    length = struct.unpack_from('<I',data,12)[0]
    header = json.loads(data[20:20+length])
    mesh = next(m for m in header['meshes'] if m['name'] == 'EyeMesh')
    attrs = mesh['primitives'][0]['attributes']
    def array(key, typecode, channels):
        acc = header['accessors'][attrs[key]]
        view = header['bufferViews'][acc['bufferView']]
        start = 28+length+view['byteOffset']+acc.get('byteOffset',0)
        return np.ndarray((acc['count'],channels),typecode,buffer=data,offset=start)
    pos = array('POSITION','<f4',3)
    if hashlib.sha256(pos.tobytes()).hexdigest() != "ae701cd030dd5aae32991bfc0fcc7cf02ca131bd2fbc8412e0c968eaca1041fa":
        raise ValueError("Expected Husky-EyeMesh-S18 in its original vertex order")
    # Both halves share the same vertex order, mirrored across X.
    # Each solid consists of the printed face, black backing and hole walls.
    # Keep the ink on the front only, including when the palette is changed.
    count = mesh['extras']['frontVerticesPerEye']
    return pos, count, array("COLOR_0", "u1", 4)


def surround_weight(pos):
    # Inner edge of the S18 eyeliner in the front view, measured in mm.
    # Reuse the master print outside this curve, including the warm white,
    # without drawing a second lid or changing the perforations.
    outline = np.array([
        [48.79,176.40], [50.36,177.69], [50.08,179.02], [48.89,179.93],
        [47.64,181.67], [45.77,183.03], [43.56,184.22], [42.18,184.68],
        [40.60,184.91], [39.00,184.95], [36.09,184.69], [34.62,184.36],
        [33.17,183.88], [31.79,183.24], [30.52,182.45], [29.33,181.52],
        [27.46,179.55], [26.10,177.32], [25.10,174.54], [24.18,171.41],
        [23.30,168.93], [24.17,167.31], [27.37,168.55], [29.15,168.60],
        [32.14,168.30], [33.77,168.03], [35.53,167.87], [37.34,167.93],
        [39.14,168.23], [40.84,168.72], [43.51,170.06], [45.69,171.85],
        [46.76,172.90], [47.63,174.02], [48.21,175.22],
    ])
    origin = [34.55, 178.95]
    x, y = (pos[:, :2] - origin).T
    dx, dy = (outline - origin).T
    radius = np.interp(np.arctan2(y, x), np.arctan2(dy, dx), np.hypot(dx, dy), period=2*np.pi)
    return soft(np.hypot(x, y) - radius, -.30, .24)


def write_prints(path, output):
    # Packed RGB8 for both printed faces per style. The original ink, backing,
    # hole walls and all geometry remain in the shared GLB.
    pos, count, base = insert_data(path)
    half = pos[:count].astype(float) * 1000
    # S18 extends farther into the inner corner. Continue the original
    # tear duct into the printed edge without painting over the pupil or iris.
    x, y = half[:, :2].T
    radius = np.hypot(x-36.37, y-177.15)
    corner = soft(radius, 9.3, 12.6) * soft(x, 34.8, 27.5)
    corner = np.maximum(corner, soft(y, 173, 166.7)*soft(x, 35, 26))

    surround = surround_weight(half)
    packed = bytearray()
    for style in ('soft', 'balanced', 'keen'):
        for side, start in [(1, 0), (-1, len(pos)//2)]:
            rgb = print_ink(half, side, style)
            original = base[start:start+count, :3] / 255
            # A narrower iris needs its own outline. Only transfer the pale
            # portion of the outer print, otherwise a second black line shows.
            pale = soft(original[:,0] - .70*rgb[:,0], .015, .28)
            rgb = blend(rgb, original, np.maximum(corner, surround*pale))
            packed.extend(np.rint(255 * rgb).clip(0, 255).astype('u1').tobytes())
    output.write_bytes(packed)


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--prints-only', action='store_true', help='Accepted for older build scripts. The original S18 print is always preserved.')
    parser.parse_args()
    docs = Path(__file__).resolve().parents[1] / 'docs'
    write_prints(docs / 'Husky-EyeMesh-S18.glb', docs / 'Eye-Prints-S18.bin')
