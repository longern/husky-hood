"""Compare the two post-GLR solvers with noisy, known GNM OpenXR projections.

python3 tests/gnm-benchmark.py build/glr
python3 tests/gnm-benchmark.py build/glr --mixed
Uses the same unmodified model and metadata as model/live/gnm-basis.py.
No camera, inference or network. These projections measure retargeting only.
"""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy.spatial.transform import Rotation

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('root', type=Path)
parser.add_argument('--mixed', action='store_true', help='Add lid, lip and corner motions on a separate set of faces')
args = parser.parse_args()
root = args.root
xr = np.load(root / 'gnm_openxr_head.npz')
task = json.loads((root / 'metadata.json').read_text())['signatures'][0]['tasks'][0]
ids = task['landmarks']['landmark_indices']
assert len(ids) == 729 and xr['expression_names'][24] == 'jaw_drop'
base = xr['template_vertex_positions'][ids]*1000 - [0, 300, 106]
identity = xr['vertex_identity_basis'][:16, ids]*1000
basis = xr['expression_basis'][:, ids]*1000
rng = np.random.default_rng(79403 if args.mixed else 17061)


def project(points, pose):
    rotation = Rotation.from_euler('YXZ', pose, degrees=True).as_matrix()
    xy = (points @ rotation.T)[:, :2]*[2, -2] + [224, 165]
    return (xy + rng.normal(0, .7, xy.shape)).ravel().tolist()


def trial():
    head = base + np.einsum('i,ijk->jk', rng.normal(0, .45, len(identity)), identity)
    home = project(head, [0, 0, 0])
    frames = []
    for i in range(60):
        c = np.zeros(68)
        action = i % 6
        if action == 0:
            c[12:14] = rng.uniform(0, 1)
        elif action == 1:
            c[12 + i//6 % 2] = rng.uniform(.3, 1)
        elif action == 2:
            c[32:34] = rng.uniform(.1, .95)
        elif action == 3:
            c[40:42] = rng.uniform(.1, .95)
        elif action == 4:
            c[14:16] = rng.uniform(.1, .95)
        if action != 4:
            c[24] = rng.uniform(.1, .9)
        if args.mixed:
            # A smile can reveal teeth without an extra jaw rotation.
            # Independently perturb the two lips and stretch the corners.
            if action in (2, 5):
                c[61:63] = rng.uniform(0, .6)
                c[51:53] = rng.uniform(0, .35)
                c[42:44] = rng.uniform(0, .45)
            if action != 3:
                c[28:30] = rng.uniform(0, .4)
        shape = head + np.einsum('i,ijk->jk', c, basis)
        pose = rng.uniform([-40, -23, -15], [40, 23, 15])
        frames.append([project(shape, pose), c[[12, 13, 24, 32, 40]].tolist()])
    return [home, frames]


subprocess.run(['node', Path(__file__).with_suffix('.mjs')],
               input=json.dumps([trial() for _ in range(6)]), text=True, check=True)
