"""Repaint the two perforated eye inserts in place. All distances are in mm."""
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

def print_eye(positions, side):
    # +X is the wearer's left. Keep both reflections on the same side of the iris.
    x,y,_=positions.T
    u=x-31.65
    v=y-176.12
    xx=u*side
    rng=np.random.default_rng(56+side)
    r=np.hypot(xx,v)
    t=np.arctan2(v,xx)
    # Tilted almond with a pointed medial canthus and a charcoal waterline.
    a=(u-.28)/10.12
    b=v-.203*u+.17
    height=np.where(b>=0,5.65,5.43)
    margin=5.62*(np.abs(a)**1.69+(np.abs(b)/height)**1.67-1)
    taper=soft(a,-.25,-1.08)
    # Fine, short strokes break up the print's edge. Soft white all around it.
    sky=soft(b,1.1,5)
    rim=1.56+.98*taper+.48*soft(a,.55,1.)
    wisp=.22*np.sin(4*u+.6*b)+.13*np.sin(10*u-1.7*b)+.2*rng.standard_normal(len(u))
    contour=margin-rim
    white=np.array([.895,.831,.76])
    edge=blend(white,[.44,.407,.378],.55*soft(contour,5.,0.))
    edge=blend(edge,[.017,.013,.014],soft(contour+wisp,1.6,-.55))
    edge=blend(edge,[.006,.004,.006],soft(contour,.5,-.8))
    # A broad iris with a narrow limbal ring and a round pupil. Vary the
    # radial pattern between the two eyes while preserving a common gaze.
    rn=r/7.49
    phase=t+.014*np.sin(26*t+4*rn)+.024*np.sin(9*t-6*rn)
    spokes=.11*np.sin(56*phase+3*rn)+.11*np.cos(93*phase-3*rn)+.09*np.sin(172*phase+6*rn)+.058*np.cos(34*phase+5*rn)+.052*rng.standard_normal(len(r))
    fringe=.072*np.sin(53*phase)+.048*np.cos(90*phase)+.05*np.cos(17*phase)
    inner, middle, outer, ring = LEFT if side > 0 else RIGHT
    iris=blend(inner,middle,soft(rn+.6*fringe,.47,.71))
    iris=blend(iris,outer,soft(rn+fringe,.62,.90))
    tone=(.54+.48*soft(v,3.1,-4.4))*(1+spokes+.07*np.cos(13*t+3*r))
    tone*=1-.53*sky
    iris*=tone[:,None]
    iris=blend(iris,ring,soft(rn+.11*fringe,.821,.98))
    iris=blend(iris,[.009,.006,.007],soft(rn,.965,1.053))
    iris=blend(iris,[.002,.002,.004],soft(r,.454*7.49,.405*7.49))
    # Printed softbox highlights and soft reflected light over the cornea.
    iris+=spot(xx+1.3,v-2.35,5.9,2.6)[:,None]*[.055,.065,.088]
    iris+=spot(xx-2.8,v+3.35,1.65,.55)[:,None]*[.043,.048,.061]
    iris=blend(iris,[.004,.003,.004],soft(margin,-1.14,.24))
    iris+=spot(xx+1.94,v-2.0,1.68,1.33)[:,None]*[.32,.32,.32]
    shine=np.hypot((xx+1.92)*.86,(v-2.06)*1.04)
    iris=blend(iris,[1,1,1],np.maximum(soft(shine,1.16,.59),.96*spot(xx-.05,v-2.72,.47,.51)))
    return blend(iris,edge,soft(margin,-.20,.48))

def recolour(path):
    data = bytearray(path.read_bytes())
    length = struct.unpack_from('<I',data,12)[0]
    header = json.loads(data[20:20+length])
    attrs = header['meshes'][0]['primitives'][0]['attributes']
    def array(key, typecode, channels):
        acc = header['accessors'][attrs[key]]
        view = header['bufferViews'][acc['bufferView']]
        start = 28+length+view['byteOffset']+acc.get('byteOffset',0)
        return np.ndarray((acc['count'],channels),typecode,buffer=data,offset=start)
    pos = array('POSITION','<f4',3)
    colours = array('COLOR_0','u1',4)
    if hashlib.sha256(pos.tobytes()).hexdigest() != "11dc907a101847d59e8f1bf094d2b36d22fb38063d5fefc88ddc676e7d037487":
        raise ValueError("Expected Husky-EyeMesh in its original vertex order")
    # Both halves share the same vertex order, mirrored across X.
    n = len(pos)//2
    # Each solid consists of the printed face, black backing and hole walls.
    # Keep the ink on the front only, including when the palette is changed.
    count = header['meshes'][0]['extras']['frontVerticesPerEye']
    half = pos[:count].astype(float) * 1000
    for side, start in [(1, 0), (-1, n)]:
        rgb = print_eye(half, side)
        colours[start+count:start+2*count,:3] = [3, 3, 4]
        colours[start+2*count:start+n,:3] = [13, 13, 14]
        colours[start:start+count,:3] = np.rint(255*rgb).clip(0,255).astype('u1')
    path.write_bytes(data)

if __name__ == '__main__':
    recolour(Path('docs/Husky-EyeMesh.glb'))
