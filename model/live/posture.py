"""Rest-pose fit shared by the HM08 control cage, hood, zipper and rig (mm)."""
import numpy as np
from scipy.interpolate import CubicSpline
from hm_fit import smooth

# Forward displacement in the sagittal plane. Blend the lumbar and thoracic
# curves into a forward sweep above the shoulders. The skull translates as
# one piece so the muzzle, jaw keys, teeth and eye patches stay registered.
_HEIGHT = [970, 1065, 1150, 1280, 1360, 1400, 1420, 1460, 1490, 1520, 1550]
_CURVE = CubicSpline(_HEIGHT, [0, 9, 5, -4, -5, -3, 0, 14, 24, 30, 32],
                     bc_type='clamped')


def forward(y, order=0):
    return _CURVE(np.clip(y, _HEIGHT[0], _HEIGHT[-1]), order)


def fit_accessory(v, n):
    """Shear fitted parts along the centre curve, including the seam normals."""
    y = v[:, 1]
    pos, norm = v.copy(), n.copy()
    pos[:, 2] += forward(y)
    norm[:, 1] -= norm[:, 2]*forward(y, 1)
    norm /= np.linalg.norm(norm, axis=1, keepdims=True)
    return pos, norm


def fit_suit(v):
    x, y, z = v.T
    u = abs(x)
    # Leave the arm contact patches alone. At the waist bias the displacement
    # to the back, preserving the relief already sculpted into the abdomen.
    span = smooth(u, 149, 83)
    rear = smooth(z, 55, -65)
    blend = smooth(y, 1380, 1470)
    depth = (.33 + .67*rear)*(1-blend) + blend
    z += forward(y)*span*depth

    # Lift the calf belly, then ease the lower section into the boot. Keep
    # both joint rings and the anterior shin line fixed at the ends.
    lower = smooth(y, 130, 280)*smooth(y, 412, 254)
    lift = smooth(y, 140, 356)*smooth(y, 511, 356)
    centre = np.sign(x)*(149 - .045*(y-130))
    x -= .155*lower*(x-centre)
    z += smooth(z, 35, -65)*(12*lower-4*lift)
    y += 32*lift
