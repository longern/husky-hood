"""S18 VRM 1.0 export pass. Fit a portable shoulder skin to the solved poses.

The default mesh must work without an expression driver. Re-project only
the missing motion onto the existing s18_* expressions for live playback.
All local lengths are millimetres and the training angles are radians.
"""

import argparse
from pathlib import Path

import arm_psd
import numpy as np
from axillary import compression, contact_rows
from scipy.optimize import minimize
from scipy.sparse import csr_matrix, diags, eye, vstack
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree
from softbody import Rig, arm_pose, hand_graph, normals, smooth, unit, write_vrm


def optimize(m, sign, strength=1.24, cap=5, reg=1, clearance=0.75, bank=4.5):
    """Solve for three transfers of joint weight and XYZ rest offsets per vertex.

    Constrain only the active patch, retaining a one-ring continuation over the
    neighbouring skin. Re-linearize skinning (joint weights times positions) and
    the contact pairs at each increase in penalty.
    """
    side = "left" if sign > 0 else "right"
    A, C, P = (m.keys[side + k] for k in ("Axilla", "ArmContact", "AxillaPress"))
    full = compression(1.36) * (A + C) + P
    v = m.rest + m.keys["ArmContours"]
    x, y, z = m.rest.T
    x = x * sign
    active = np.linalg.norm(A, axis=1) + np.linalg.norm(C, axis=1) + np.linalg.norm(P, axis=1) > 0.015
    sel = active | ((x > 100) & (x < 360) & (y > 1130) & (y < 1450) & (abs(z) < 91))
    ii, f = np.unique(m.tri[sel[m.tri].all(1)], return_inverse=True)
    f = f.reshape(-1, 3)
    ed = np.unique(np.sort(np.vstack([f[:, (0, 1)], f[:, (1, 2)], f[:, (2, 0)]]), axis=1), axis=0)
    p = v[ii]
    n = len(ii)
    w = m.w[ii]
    j = m.j[ii]
    main = w.argmax(1)
    order = np.argsort(-w, axis=1)
    rows = np.arange(n)
    can = np.isin(
        j,
        [
            m.names.index(k)
            for k in ["upperChest", side + "Shoulder", side + "ShoulderSupport", side + "UpperArm"]
        ],
    )
    allow = can[rows[:, None], order[:, 1:]] & can[rows, main, None] & active[ii, None]
    # Scale the unknowns to mm. Bounds keep all four weights in the simplex.
    lower = np.where(allow, -w[rows[:, None], order[:, 1:]] * 100, 0.0)
    upper = np.where(allow, np.minimum(10, w[rows, main, None] * 33), 0.0)
    bound = active[ii, None] * np.full((1, 3), float(cap))
    lo = np.c_[lower, -bound]
    hi = np.c_[upper, bound]

    def get(d, r, t):
        pose = arm_pose(sign, d, r, turn_offset=t)
        K = m.skin(pose)[ii]
        R = m.joint_matrices(pose)[j]
        q = np.einsum("nbij,nj->nbi", R, np.c_[p, np.ones(n)])
        diff = (q[rows[:, None], order[:, 1:]] - q[rows, main, None]).transpose(0, 2, 1) / 100
        M = np.concatenate([diff, K[:, :, :3]], axis=2)
        y = np.einsum("nij,nj->ni", K, np.c_[p, np.ones(n)])
        dK = (R[rows[:, None], order[:, 1:], :, :3] - R[rows, main, None, :, :3]) / 100
        return y, M, dK

    H = np.zeros((n, 6, 6))
    rhs = np.zeros((n, 6))

    def train(d, r, t, wgt, delta):
        _, M, _ = get(d, r, t)
        target = np.einsum("nij,nj->ni", M[:, :, 3:], delta[ii])
        if d > 1.2:
            target += shear[ii]
        H[:] += wgt * M.transpose(0, 2, 1) @ M
        rhs[:] += wgt * np.einsum("nij,ni->nj", M, target)

    # Encourage a continuous tangent into the axillary vault across the motion.
    target, _, _ = get(1.25, -0.093, 0)
    xx, yy, zz = target.T
    path = (
        smooth(1278, 1303, yy)
        * smooth(1350, 1312, yy)
        * smooth(71, 31, abs(zz))
        * smooth(67, 23, abs(xx * sign - 170))
    )
    shear = np.zeros_like(v)
    shear[ii, 0] = sign * path * bank
    for d, wgt in [(1.255, 1), (1.303, 5), (1.36, 3)]:
        train(d, -0.093, 0, wgt, (A + C if d < 1.36 else full) * strength)
    for d, r, t, b in arm_psd.POSES.values():
        train(d, r, t, 0.32, np.zeros_like(v))
    H += np.diag([0.56] * 3 + [reg] * 3)
    G = csr_matrix(
        (np.tile([1.0, -1.0], len(ed)), (np.repeat(np.arange(len(ed)), 2), ed.ravel())), shape=(len(ed), n)
    )
    lap = G.T @ G
    # Fair the folded surface on the material graph in the lowered pose.
    q, M, _ = get(1.22, -0.093, 0)
    x1, y1, z1 = q.T
    zone = (
        smooth(1240, 1280, y1)
        * smooth(1340, 1310, y1)
        * smooth(42, 15, abs(z1))
        * smooth(36, 15, abs(x1 * sign - 170))
    )
    zone *= smooth(142, 170, x[ii]) * smooth(275, 235, x[ii])
    L = lap
    L = csr_matrix(L.multiply(1 / np.maximum(L.diagonal(), 1)[:, None]))
    L = (L.T @ L.multiply((zone * 108)[:, None])).tocsr()

    # smooth spatial changes to bone contribution over the garment
    def obj(u):
        z = u.reshape(n, 6)
        grad = np.einsum("ijk,ik->ij", H, z) + (lap @ z) * np.array([1.0, 1.0, 1.0, 1.2, 1.2, 1.2])
        val = np.sum(z * (0.5 * grad - rhs))
        grad -= rhs
        pp = q + np.einsum("nij,nj->ni", M, z)
        lapgrad = L @ pp
        val += 0.5 * np.sum(pp * lapgrad)
        grad += np.einsum("nij,ni->nj", M, lapgrad)
        if constraints is not None:
            dist = np.minimum(constraints @ u - thresh, 0)
            val += 0.5 * stiff * dist.dot(dist)
            grad += stiff * (transpose @ dist).reshape(n, 6)
        return val, grad.ravel()

    def build(x, tests):
        ux = m.rest[ii, 0] * sign
        zs = x.reshape(n, 6)
        blocks = []
        bias = []
        for d, r, t in tests:
            q, M, R = get(d, r, t)
            q += np.einsum("nij,nj->ni", M, zs) + np.einsum("nbij,nb,nj->ni", R, zs[:, :3], zs[:, 3:])
            M[:, :, :3] += np.einsum("nbij,nj->nib", R, zs[:, 3:])
            M[:, :, 3:] += np.einsum("nbij,nb->nij", R, zs[:, :3])
            mask = (abs(q[:, 0] * sign - 170) < 53) & (abs(q[:, 1] - 1254) < 81) & (abs(q[:, 2]) < 70)
            if r > 1:
                mask = (
                    (abs(q[:, 0] * sign - 170) < 48) & (abs(q[:, 1] - 1350) < 52) & (abs(q[:, 2] - 70) < 47)
                )
            part, face = np.unique(f[mask[f].all(1)], return_inverse=True)
            face = face.reshape(-1, 3)
            edges = np.unique(
                np.sort(np.vstack([face[:, (0, 1)], face[:, (1, 2)], face[:, (2, 0)]]), axis=1), axis=0
            )
            axis = np.array([sign, 0, 0]) if r < 1 else np.array([sign * 0.55, 0.835, 0])
            basis = np.stack((axis, [-axis[1] * sign, axis[0] * sign, 0], [0, 0, 1]))
            local = q[part] @ basis.T
            ids, c, normal = contact_rows(local, face, edges, ux[part], spatial=True)
            ids = part[ids]
            # barycentric material coordinate on each side
            a = (np.maximum(c, 0) * ux[ids]).sum(1)
            b = (-np.minimum(c, 0) * ux[ids]).sum(1)
            gap = (c * (q[ids] @ axis)).sum(1)
            flip = a < b
            c[flip] *= -1
            gap[flip] *= -1
            aa, bb = np.maximum(a, b), np.minimum(a, b)
            ok = (aa > 208) & (bb < 224) & (aa - bb > 6) & (gap < 2.0) & (gap > -17)
            ids = ids[ok]
            c = c[ok]
            nn = normal[ok] @ basis
            coeff = np.einsum("kbij,ki,kb->kbj", M[ids], nn, c)
            residual = np.einsum("kbi,ki,kb->k", q[ids], nn, c)
            I = 6 * ids[:, :, None] + np.arange(6)
            B = csr_matrix(
                (coeff.ravel(), I.ravel(), np.arange(len(ids) + 1) * 24), shape=(len(ids), 6 * n)
            )
            blocks.append(B)
            bias.append(B @ x + clearance - residual)
        return vstack(blocks), np.concatenate(bias)

    tests = [
        (1.36, r, t)
        for r in [-0.21, -0.093, -0.04, 0.04, 0.145, 0.3]
        for t in [-0.45, -0.25, -0.1, 0, 0.15, 0.38, 0.54]
    ]
    tests += [
        (1.36, 0.42, 0.74),
        (1.36, 0.44, 0.63),
        (1.36, 0.52, 0.57),
        (1.02, 1.13, 1.18),
        (1.04, 1.1, 1.14),
        (1.303, -0.093, -0.70),
    ]
    constraints = None
    x0 = np.zeros(6 * n)
    for stiff in [0, 40, 220, 1200, 2800]:
        if stiff:
            constraints, thresh = build(x0, tests)
            transpose = constraints.T.tocsr()
        res = minimize(
            obj,
            x0,
            jac=True,
            method="L-BFGS-B",
            bounds=list(zip(lo.ravel(), hi.ravel())),
            options={"maxiter": 135, "ftol": 1e-9},
        )
        x0 = res.x
        if not np.isfinite(res.fun) or not np.isfinite(x0).all() or res.status not in (0, 1):
            raise RuntimeError(res.message)
    dv = np.zeros_like(v)
    dw = np.zeros_like(m.w)
    q = x0.reshape(n, 6)
    dw[ii[:, None], order[:, 1:]] = q[:, :3] / 100
    dw[ii, main] = -q[:, :3].sum(1) / 100
    dv[ii] = q[:, 3:]
    return dv, dw


def sample(m, sign, d, r, t, weights=None):
    pose = arm_pose(sign, d, r, turn_offset=t)
    if weights is None:
        return m.skin(pose)
    return np.einsum("ij,ijkl->ikl", weights, m.joint_matrices(pose)[m.j])


def xyz(S, V):
    return np.einsum("nij,nj->ni", S[:, :, :3], V) + S[:, :, 3]


def solve(M, b):
    return np.linalg.solve(M[:, :, :3], b[:, :, None])[:, :, 0]


def changes(m):
    """Mirror by position and bone name, not by the order of joint slots."""
    d, w = optimize(m, 1)
    # Leave margin between training samples.
    d *= 0.92
    w *= 0.92
    x, y, z = m.rest.T
    changed = np.flatnonzero(np.any(w != 0, axis=1) | np.any(d != 0, axis=1))
    dist, mirror = cKDTree(m.rest).query(m.rest[changed] * [-1, 1, 1])
    if dist.max() >= 0.02:
        raise ValueError("Unpaired shoulder vertices")

    def mirror_name(j):
        return m.names.index(m.names[j].replace("left", "right"))

    target = np.array([mirror_name(j) for j in range(len(m.names))])[m.j[changed]]
    wr = (w[changed, None, :] * (m.j[mirror, :, None] == target[:, None, :])).sum(2)
    if np.max(abs(wr.sum(1))) >= 1e-5:
        raise ValueError("Unpaired shoulder joints")
    w[mirror] = wr
    d[mirror] = d[changed] * [-1, 1, 1]
    # The rear fold also has to slide past the chest at full forward reach.
    for side, sign in [("left", 1), ("right", -1)]:
        window = (
            smooth(32, 11, abs(y - 1334))
            * smooth(33, 11, abs(sign * x - 220))
            * smooth(36, 15, abs(z + 10))
        )
        v0 = m.rest + m.keys["ArmContours"]
        a = sample(m, sign, 1.02, 1.13, 1.18)
        b = sample(m, sign, 1.02, 1.13, 1.18, m.w + w)
        d += 0.45 * window[:, None] * solve(b, xyz(a, v0 + m.keys[side + "AxillaFold"]) - xyz(b, v0 + d))
    return w, d


def fair(m, s, posed, amount):
    # Smooth mean curvature along the folded material when the arm is in motion.
    X, Y, Z = posed.T
    low = smooth(1230, 1283, Y) * smooth(1350, 1311, Y)
    band = low * smooth(42, 14, abs(Z)) * smooth(38, 17, abs(s * X - 170))
    u = s * m.rest[:, 0]
    band *= smooth(139, 169, u) * smooth(275, 235, u)
    h = hand_graph(m)
    ix = np.flatnonzero(band > 0.001)
    L = (eye(len(posed)) - h).tocsr()[ix]
    cols = np.unique(L.indices)
    M = L[:, cols]
    W = diags(band[ix] * amount)
    E = M.T @ W
    disp = spsolve((eye(len(cols)) + E @ M).tocsc(), -(E @ (M @ posed[cols])))
    out = np.zeros_like(posed)
    out[cols] = disp
    # Align the top of the fold with the adjoining torso before contact.
    # Use the same shear on both walls to preserve the opening.
    lateral = (
        smooth(1285, 1309, Y)
        * smooth(1354, 1315, Y)
        * smooth(63, 29, abs(Z))
        * smooth(58, 23, abs(s * X - 170))
    )
    out[:, 0] += s * lateral * 8.4
    return out


def residuals(m, w, d, amount=70):
    v = m.rest + m.keys["ArmContours"]
    out = {}
    for side, s in [("left", 1), ("right", -1)]:
        A, C, P = (m.keys[side + k] for k in ("Axilla", "ArmContact", "AxillaPress"))
        active = s * m.rest[:, 0] > 0

        def fit(down, field, bend=False, reach=-0.093, turn=0.0, *, s=s, active=active):
            old = sample(m, s, down, reach, turn)
            new = sample(m, s, down, reach, turn, m.w + w)
            dest = xyz(old, v + field)
            if bend:
                dest += fair(m, s, dest, amount)
            res = solve(new, dest - xyz(new, v + d))
            res[~active] = 0
            res[abs(res) < 1.0e-7] = 0
            return res

        # Form a broad fold by unloading part of the contact, then blend
        # the remaining pressure into it on adduction.
        proximal = smooth(1260, 1283, xyz(sample(m, s, 1.303, -0.093, 0), v + A)[:, 1])
        a = fit(1.23, A + 0.32 * C * proximal[:, None], True)
        c = fit(1.303, A + C) - a
        p = fit(1.36, compression(1.36) * (A + C) + P) - compression(1.36) * (a + c)
        out.update({side + "Axilla": a, side + "ArmContact": c, side + "AxillaPress": p})
        # Project the movement left by the new skin onto the measured support curves.
        names = [side + "Sleeve" + k for k in arm_psd.POSES] + [side + "AxillaFold"]
        curves = []
        error = []
        cases = list(arm_psd.POSES.values()) + [
            [1.02, 0.52, 1.23, 1.75],
            [1.117, 0.346, 1.228, 1.70],
            [1.228, 0.206, 1.184, 1.75],
            [1.31, 0.81, 0.71, 1.9],
            [1.22, 0.99, 0.88, 1.9],
            [1.02, 1.13, 1.18, 1.75],
            [1.36, 0.42, 0.67, 1.9],
            [1.36, 0.47, 0.65, 1.8],
            [1.36, 0.6, 0.48, 1.4],
            [0.8, 0.44, 0.8, 1.2],
        ]
        for angles in cases:
            down, reach, turn, _ = angles
            fold = (
                smooth(0.70, 1.19, turn + 0.3 * smooth(0.5, 0.9, reach))
                * smooth(0.5, 0.95, down)
                * smooth(0.06, 0.44, reach)
            )
            coeff = list(arm_psd.blend(angles).values()) + [fold]
            field = sum(m.keys[k] * b for k, b in zip(names, coeff))
            broad = (
                smooth(1.04, 1.295, down)
                * compression(down)
                * (1 - 0.76 * smooth(-0.093, 0.115, reach))
                * (1 - smooth(0.28, 0.70, reach))
            )
            diff = fit(down, field + broad * A, False, reach, turn) - field - broad * a
            curves.append(coeff)
            error.append(diff.ravel())
        curves = np.array(curves)
        correction = np.linalg.solve(curves.T @ curves + 0.004 * np.eye(len(names)), curves.T) @ error
        for key, z in zip(names, correction.reshape(len(names), -1, 3)):
            z[np.linalg.norm(z, axis=1) < 0.01] = 0
            out[key] = m.keys[key] + z
    return out


def export(m, delta, weights, shapes, output, *, normal_fields=None):
    """Write the default skin and the residual expressions on one VRM mesh."""
    doc = m.doc
    extra = m.mesh["extras"]
    extra["shoulderFit"] = 1
    attrs = m.part["attributes"]
    data = bytearray(m.body)
    views = doc["bufferViews"]
    edits = {}

    def array(name, width):
        acc = doc["accessors"][attrs[name]]
        view = views[acc["bufferView"]]
        return np.frombuffer(data, "<f4", acc["count"] * width, view["byteOffset"]).reshape(-1, width)

    def sparse(acc, values):
        sp = acc["sparse"]
        if sp["indices"]["componentType"] != 5123 or "bufferView" in acc:
            raise ValueError("Expected a sparse S18 corrective")
        values = values[m.back].astype("<f4")
        idx = np.flatnonzero(np.any(values, axis=1))
        if not len(idx) or idx[-1] >= 65536 or not np.isfinite(values).all():
            raise ValueError("Invalid sparse delta")
        sp["count"] = len(idx)
        edits[sp["indices"]["bufferView"]] = idx.astype("<u2").tobytes()
        edits[sp["values"]["bufferView"]] = values[idx].tobytes()
        if "min" in acc:
            acc.update(min=values.min(0).tolist(), max=values.max(0).tolist())

    rest = m.rest + delta
    p = array("POSITION", 3)
    p[:] = rest[m.back] / 1000
    doc["accessors"][attrs["POSITION"]].update(min=p.min(0).tolist(), max=p.max(0).tolist())
    base = normals(rest, m.tri)
    prior = normals(m.rest, m.tri)
    dn = (base - prior)[m.back]
    affected = np.any(dn, axis=1)
    n = array("NORMAL", 3)
    n[affected] = unit(n[affected] + dn[affected])
    tangents = array("TANGENT", 4)
    a = tangents[affected, :3]
    b = n[affected]
    tangents[affected, :3] = unit(a - b * np.sum(a * b, axis=1, keepdims=True))
    # Keep the earlier fitted elbow and knee overlay intact.
    changes = weights[m.back]
    wa = doc["accessors"][attrs["WEIGHTS_0"]]["sparse"]
    wi = np.frombuffer(data, "<u2", wa["count"], views[wa["indices"]["bufferView"]]["byteOffset"])
    wn = np.frombuffer(
        data, "<f4", 4 * wa["count"], views[wa["values"]["bufferView"]]["byteOffset"]
    ).reshape(-1, 4)
    wn[:] = np.maximum(0, wn + changes[wi])
    sel = np.any(changes[wi], axis=1)
    wn[sel] /= wn[sel].sum(1, keepdims=True)
    changes[wi] = 0
    w = array("WEIGHTS_0", 4)
    apply = np.any(changes, axis=1)
    w[apply] = np.maximum(0, w[apply] + changes[apply])
    w[apply] /= w[apply].sum(1, keepdims=True)
    for name, change in shapes.items():
        target = m.part["targets"][extra["targetNames"].index(name)]
        side = "left" if name.startswith("left") else "right"
        ref = rest
        if name.endswith("ArmContact"):
            ref = rest + shapes[side + "Axilla"]
        if name.endswith("AxillaPress"):
            ref = (
                rest
                + m.keys["ArmContours"]
                + compression(1.36) * (shapes[side + "Axilla"] + shapes[side + "ArmContact"])
            )
        if normal_fields is not None and name in normal_fields:
            dn = normal_fields[name]
        else:
            dn = normals(ref + change, m.tri) - normals(ref, m.tri)
        if "Sleeve" in name:
            # Keep artist/PSD normal adjustments on the rest of the sleeve.
            sp = doc["accessors"][target["NORMAL"]]["sparse"]

            def read(field, dtype, width, sp=sp):
                start = views[sp[field]["bufferView"]]["byteOffset"]
                return np.frombuffer(data, dtype, sp["count"] * width, start)

            original = np.zeros((len(m.back), 3))
            original[read("indices", "<u2", 1)] = read("values", "<f4", 3).reshape(-1, 3)
            dn += original[m.ids] - (normals(m.rest + m.keys[name], m.tri) - prior)
        dn[np.linalg.norm(dn, axis=1) < 1e-8] = 0
        sparse(doc["accessors"][target["POSITION"]], change / 1000)
        sparse(doc["accessors"][target["NORMAL"]], dn)
    # Resize the sparse views without changing their accessor indices.
    offsets = []
    for i, payload in edits.items():
        view = views[i]
        offset = view["byteOffset"]
        size = (view["byteLength"] + 3) // 4 * 4
        offsets.append((offset, size, payload))
        view["byteLength"] = len(payload)
    buf = bytearray()
    end = 0
    for offset, size, payload in sorted(offsets):
        buf.extend(data[end:offset])
        buf.extend(payload)
        buf.extend(bytes(-len(buf) % 4))
        end = offset + size
    buf.extend(data[end:])

    def shift(x):
        return x + sum((len(block) + 3) // 4 * 4 - size for off, size, block in offsets if off < x)

    for v in views:
        v["byteOffset"] = shift(v.get("byteOffset", 0))
    for group in ("flexBake", "axillaBake"):
        layer = extra[group]
        layer["bytes"] = shift(layer["bytes"])
    write_vrm(doc, buf, output)


def bake(source, output):
    if source.resolve() == output.resolve():
        raise ValueError("Keep the pre-fit bake as a separate source file")
    m = Rig(source)
    if not m.mesh["extras"].get("axillaBake") or m.mesh["extras"].get("shoulderFit"):
        raise ValueError("Expected the unfitted S18 VRM 1.0 after softbody.py")
    w, d = changes(m)
    export(m, d, w, residuals(m, w, d), output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    bake(args.source, args.output)
