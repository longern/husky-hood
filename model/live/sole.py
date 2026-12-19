"""Sample S18 boot support points in mm, in the ankle's rest frame."""
from pathlib import Path

import json
import numpy as np
from softbody import Rig


def support(rig):
    sole = next(m for m in rig.doc['meshes'] if m['name']=='Outsole')
    pos = sole['primitives'][0]['attributes']['POSITION']
    acc = rig.doc['accessors'][pos]
    view = rig.doc['bufferViews'][acc['bufferView']]
    offset = view['byteOffset']+acc.get('byteOffset',0)
    p = np.frombuffer(rig.body,'<f4',acc['count']*3,offset).reshape(-1,3)*1000
    pivot = rig.ib[rig.names.index('leftFoot'),:3,3]
    points = p[p[:,0]>0].astype(float)+pivot
    # Select the actual extreme vertex in the worst remaining direction.
    # The runtime mirrors this support set for the opposite foot.
    a,b = np.mgrid[-.39:.39:35j,-.7:.7:65j]
    heights = points @ np.array([a.ravel(),np.ones(a.size),b.ravel()])
    low = heights.min(axis=0)
    ids = [points[:,1].argmin()]
    while True:
        error = heights[ids].min(axis=0)-low
        if error.max()<.18:
            return points[ids].round(2).tolist()
        ids.append(heights[:,error.argmax()].argmin())


if __name__=='__main__':
    Path(__file__).with_suffix('.json').write_text(json.dumps(support(Rig()))+'\n')
