"""Build a self-contained VRM 1.0 with skinned coat and editable expression targets."""
from io import BytesIO
import json
from pathlib import Path
import struct
from types import SimpleNamespace

import numpy as np
from PIL import Image

from mesh import colors
from coat import velvet_map
from groom import bake_groom, fibre_profile
from mitts import finger_origins

LIVE = Path(__file__).resolve().parents[3] / "live"
NAME = "S18 White Tiger • Live"
# Match the photographs' head-to-height ratio while keeping the ear tips
# at the same height. Scale morph deltas by exactly the same factor.
HEAD_SCALE = 1.079
# Face origin relative to the neck swivel, in millimetres.
HEAD_ORIGIN = np.array([0,1646,-25])


class Avatar:
    def __init__(self):
        # Reuse the project's humanoid hierarchy, permissions and expression
        # vocabulary. No meshes, textures, skin weights or helpers are inherited.
        with (LIVE / "S18-Live-1.0.vrm").open("rb") as source:
            length = struct.unpack_from("<I", source.read(20), 12)[0]
            base = json.loads(source.read(length))
        ext = base["extensions"]
        vrm = ext["VRMC_vrm"]
        vrm["meta"]["name"] = NAME
        vrm["lookAt"]["offsetFromHeadBone"] = [0, .06, .21]
        vrm["firstPerson"]["meshAnnotations"] = []
        expr = vrm["expressions"]
        for family in expr:
            expr[family] = {k: {"morphTargetBinds": []} for k in expr[family] if not k.startswith("s18_")}
        self.vrm = vrm
        self.nodes = base["nodes"][:59]
        for node in self.nodes:
            if "children" in node:
                node["children"] = [c for c in node["children"] if c < len(self.nodes)]
                if not node["children"]:
                    del node["children"]
        self.ids = {node["name"]: i for i, node in enumerate(self.nodes)}
        self.origin = {}
        self.rig(ext["VRMC_springBone"])
        self.data = bytearray()
        self.doc = {
            "asset": {"version": "2.0", "generator": "Headform / White Tiger"},
            "scene": 0, "scenes": [{"nodes": [0]}], "nodes": self.nodes,
            "extensions": ext, "extensionsUsed": list(ext),
            "meshes": [], "bufferViews": [], "accessors": [], "images": [],
            "textures": [], "materials": [],
            "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}]
        }
        ibm = np.tile(np.eye(4), (len(self.nodes), 1, 1))
        ibm[:, 3, :3] = -np.array(list(self.origin.values()))*.001
        self.doc["skins"] = [{"name": "White Tiger", "skeleton": 0, "joints": list(range(len(self.nodes))),
                              "inverseBindMatrices": self.accessor(ibm.reshape(-1, 16), "<f4")}]
        self.groups = {}
        self.panels = []
        self.velvet = self.material("Tiger • Velvet nap", image=velvet_map())

    def rig(self, spring):
        # Centre of each joint, Y up, +Z is forward. Digit chains keep the
        # same axes as the other two actors, with spacing for padded paws.
        absolute = {
            "hips": [0, 896, -5], "spine": [0, 1030, 7], "chest": [0, 1175, 1],
            "upperChest": [0, 1308, -9], "neck": [0, 1458, 0], "head": [0, 1584, 21],
        }
        for side, s in (("left", 1), ("right", -1)):
            for name, p in {
                "Shoulder": [72, 1400, -9], "UpperArm": [217, 1376, 0],
                "LowerArm": [471, 1401, 28], "Hand": [714, 1406, 16],
                "UpperLeg": [128, 858, 13], "LowerLeg": [161, 541, 16],
                "Foot": [201, 108, -26], "Toes": [234, 58, 129]
            }.items():
                absolute[side+name] = np.array(p)*[s, 1, 1]
            absolute.update(finger_origins(side, s, absolute[side+"Hand"]))
        tail = spring["springs"][0]
        tail.update(name="Tiger tail", colliderGroups=[0])
        # Keep the spring chain outside the padded suit. Sphere and
        # capsule shapes are part of core VRMC_springBone 1.0.
        colliders = [{"node": self.ids[name], "shape": {"sphere": {
            "offset": [0, 0, -.01], "radius": radius}}}
            for name, radius in (("hips", .166), ("spine", .16), ("chest", .17))]
        for side, s in (("left", 1), ("right", -1)):
            for bone, end, radius in (("UpperLeg", [.032*s, -.307, .003], .158),
                                      ("LowerLeg", [.04*s, -.343, -.05], .159)):
                colliders.append({"node": self.ids[side+bone], "shape": {
                    "capsule": {"offset": [0, -.036, 0], "tail": end, "radius": radius}}})
        spring["colliders"] = colliders
        spring["colliderGroups"] = [{"name": "Body padding", "colliders": list(range(len(colliders)))}]
        self.tail = np.array([[0, 949, -140], [12, 815, -267], [55, 621, -328],
                              [138, 428, -355], [285, 281, -333],
                              [464, 239, -246], [540, 371, -137]])
        for k, p in enumerate(self.tail):
            absolute[f"Tail{k:02}"] = p
            tail["joints"][k].update(stiffness=3.4, dragForce=.6, gravityPower=.018, hitRadius=.05)
        parents = {c: i for i, n in enumerate(self.nodes) for c in n.get("children", [])}
        for i, node in enumerate(self.nodes):
            name = node["name"]
            parent = self.origin[self.nodes[parents[i]]["name"]] if i else np.zeros(3)
            if name in absolute:
                p = np.array(absolute[name], dtype=float)
            else:
                off = np.array(node["translation"])*1000
                p = parent + off * [1.16, 1.35, 1.96]
            node["translation"] = np.round((p-parent)*.001, 7).tolist()
            self.origin[name] = p

    def view(self, raw, target=None):
        i = len(self.doc["bufferViews"])
        self.data.extend(bytes(-len(self.data) % 4))
        view = {"buffer": 0, "byteOffset": len(self.data), "byteLength": len(raw)}
        if target:
            view["target"] = target
        self.doc["bufferViews"].append(view)
        self.data.extend(raw)
        return i

    def accessor(self, values, dtype="<f4", normalized=False, limits=False, target=None):
        values = np.asarray(values, dtype=dtype)
        size = values.shape[1] if values.ndim == 2 else 1
        types = {"u1": 5121, "<u2": 5123, "<u4": 5125, "<f4": 5126}
        attr = {"bufferView": self.view(values.tobytes(), target), "count": len(values),
                "componentType": types[dtype], "type": {1:"SCALAR", 2:"VEC2", 3:"VEC3", 4:"VEC4", 16:"MAT4"}[size]}
        if normalized:
            attr["normalized"] = True
        if limits:
            attr.update(min=values.min(0).tolist(), max=values.max(0).tolist())
        self.doc["accessors"].append(attr)
        return len(self.doc["accessors"])-1

    def material(self, name, tint="ffffff", roughness=.92, image=None, cutout=False):
        pbr = {"baseColorFactor": [*colors(tint), 1], "roughnessFactor": roughness, "metallicFactor": 0}
        mat = {"name": name, "pbrMetallicRoughness": pbr}
        if cutout:
            mat.update(doubleSided=True, alphaMode="MASK", alphaCutoff=.31)
        if image is not None:
            buffer = BytesIO()
            Image.fromarray(image).save(buffer, "PNG")
            i = len(self.doc["images"])
            self.doc["images"].append({"name": name, "mimeType": "image/png", "bufferView": self.view(buffer.getvalue())})
            self.doc["textures"].append({"source": i, "sampler": 0})
            pbr["baseColorTexture"] = {"index": i}
        self.doc["materials"].append(mat)
        return len(self.doc["materials"])-1

    def fabric(self, name, roughness, tint="ffffff", sheen=None):
        """Share the fine nap across fabrics with different surface finishes."""
        index = self.material(name, tint, roughness)
        materials = self.doc["materials"]
        mat = materials[index]
        mat["pbrMetallicRoughness"]["baseColorTexture"] = (
            materials[self.velvet]["pbrMetallicRoughness"]["baseColorTexture"])
        if sheen:
            extension = "KHR_materials_sheen"
            if extension not in self.doc["extensionsUsed"]:
                self.doc["extensionsUsed"].append(extension)
            color, width = sheen
            mat["extensions"] = {extension: {"sheenColorFactor": color, "sheenRoughnessFactor": width}}
        return index

    def weights(self, bones, n):
        if isinstance(bones, str):
            bones = {bones: 1}
        w = np.array([np.broadcast_to(v, n) for v in bones.values()]).T
        ids = np.array([self.ids[name] for name in bones])
        indices = np.argsort(-w)[:, :4]
        ordered = np.take_along_axis(w, indices, axis=1)
        assert np.allclose(ordered.sum(axis=1), 1)
        pad = ((0, 0), (0, 4-len(indices[0])))
        return np.pad(ids[indices], pad), np.pad(ordered, pad)

    def add(self, name, mat, grid, bones="head", color=None, targets=None, deform_normals=False):
        if isinstance(color, str):
            color = colors(color)
        if color is not None:
            color = np.broadcast_to(color, grid.p.shape)
        jw = bones if isinstance(bones, tuple) else self.weights(bones, len(grid.p))
        targets = targets or {}
        # Only recompute geometric normals on folding surfaces. The
        # optical dome and fur ribbons use separately authored normals.
        if hasattr(grid, "fitted"):
            dn = grid.fitted
        else:
            dn = {key: grid.normals_at(grid.p+delta)-grid.n for key, delta in targets.items()} if deform_normals else {}
        part = (grid.p, grid.n, grid.uv, *jw, color, grid.tri, targets, dn)
        if hasattr(grid, "fitted") or hasattr(grid, "collar"):
            # Discard the unreferenced vertices of the original panels.
            # Sorting maintains lip order through the expression export.
            keep, reindex = np.unique(grid.tri, return_inverse=True)
            attributes = tuple(p[keep] if p is not None else None for p in part[:6])
            part = (*attributes, reindex.reshape(-1, 3),
                    {key: d[keep] for key, d in targets.items()},
                    {key: d[keep] for key, d in dn.items()})
        if name in ("Pelt", "Pelt fringe"):
            pile = getattr(grid, "pile", None)
            if pile is None:
                pile = np.zeros((len(part[0]), 4), dtype="u1")
            part = (*part, pile)
        self.groups.setdefault((name, mat), []).append(part)

    def prepare(self, name, parts):
        order = None
        if name in ("Crown fringe", "Pelt fringe"):
            # Each card owns four vertices and six indices. Interleave
            # patches so each density band covers the whole groom without
            # storing additional LOD meshes, copies or index buffers.
            n = sum(len(p[0]) for p in parts)//4
            assert all(len(p[0]) % 4 == 0 and not p[7] for p in parts)
            cards = np.concatenate([np.arange(i, n, 32) for i in range(32)])
            if name == "Crown fringe":
                # The low-detail suffix must include the ear and cheek tips.
                # In each density band, comb from deep layers outwards so
                # the outer locks cover the undercoat in a blended viewer.
                centres = np.concatenate([p[0] for p in parts]).reshape(n, 4, 3).mean(axis=1)
                shell = np.sum(((centres-[0,1666,50])/[209,190,152])**2, axis=1)
                layers = np.split(cards, [n//2, 3*n//4])
                cards = np.concatenate([layer[np.argsort(shell[layer], kind="stable")] for layer in layers])
            order = (4*cards[:, None]+np.arange(4)).ravel()
        def join(field):
            values = np.concatenate([part[field] for part in parts])
            return values if order is None else values[order]
        p, normal, uv, joints, w = map(join, range(5))
        is_head = np.all(((joints == self.ids["head"])*w).sum(axis=1) > .9999)
        if is_head:
            p = (p-[0,1666,0])*HEAD_SCALE+HEAD_ORIGIN
        weights = np.rint(w*255).astype(int)
        weights[np.arange(len(w)), w.argmax(axis=1)] += 255-weights.sum(axis=1)
        joints[weights == 0] = 0
        idx = 0
        triangles = []
        for part in parts:
            triangles.append(part[6]+idx)
            idx += len(part[0])
        tri = np.concatenate(triangles).ravel()
        assert np.isfinite(p).all() and np.allclose(np.linalg.norm(normal, axis=1), 1, atol=1e-5), name
        assert weights.min() >= 0 and weights.max() <= 255
        assert np.min(uv) >= 0 and np.max(uv) <= 1
        color = None
        if parts[0][5] is not None:
            tint = np.clip(join(5), 0, 1)
            color = np.rint(np.column_stack((tint, np.ones(len(p))))*255).astype("u1")
        return SimpleNamespace(p=(p*.001).astype("<f4"), n=normal.astype("<f4"), color=color,
                               uv=np.rint(uv*65535).astype("<u2"), tri=tri, is_head=is_head,
                               joints=joints.astype("u1"), weights=weights.astype("u1"),
                               ordered=order is not None,
                               pile=join(9) if self.panels and len(parts[0]) > 9 else None)

    def emit(self, name, mat, parts, batch):
        is_head = batch.is_head
        attrs = {"POSITION": self.accessor(batch.p, limits=True, target=34962),
                 "NORMAL": self.accessor(batch.n, target=34962),
                 "JOINTS_0": self.accessor(batch.joints, "u1", target=34962),
                 "WEIGHTS_0": self.accessor(batch.weights, "u1", True, target=34962)}
        if "baseColorTexture" in self.doc["materials"][mat]["pbrMetallicRoughness"]:
            attrs["TEXCOORD_0"] = self.accessor(batch.uv, "<u2", True, target=34962)
        if batch.color is not None:
            attrs["COLOR_0"] = self.accessor(batch.color, "u1", True, target=34962)
        if batch.pile is not None:
            attrs["_PILE"] = self.accessor(batch.pile, "u1", True, target=34962)
        primitive = {"attributes": attrs, "material": mat,
                     "indices": self.accessor(batch.tri, "<u4" if len(batch.p) >= 65536 else "<u2", target=34963)}
        node = len(self.nodes)
        self.nodes.append({"name": name, "mesh": len(self.doc["meshes"]), "skin": 0})
        if batch.ordered:
            self.nodes[-1]["extras"] = {"tigerGroom": "head" if is_head else "body"}
        self.doc["scenes"][0]["nodes"].append(node)
        mesh = {"name": name, "primitives": [primitive]}
        keys = list(dict.fromkeys(key for part in parts for key in part[7]))
        if keys:
            mesh.update(weights=[0]*len(keys), extras={"targetNames": keys})
            primitive["targets"] = []
            for i, key in enumerate(keys):
                dp = np.concatenate([part[7].get(key, np.zeros_like(part[0])) for part in parts])
                scale = HEAD_SCALE*.001 if is_head else .001
                target = {"POSITION": self.accessor(dp*scale, limits=True, target=34962)}
                if any(key in part[8] for part in parts):
                    dn = np.concatenate([part[8].get(key, np.zeros_like(part[1])) for part in parts])
                    target["NORMAL"] = self.accessor(dn, target=34962)
                primitive["targets"].append(target)
                mapping = {"open": {"aa": 1, "ih": .26, "ou": .46, "ee": .53, "oh": .86},
                           "pucker": {"pucker": 1, "ou": 1, "oh": .55},
                           "spread": {"ih": .76, "ee": 1},
                           "blinkLeft": {"blink": 1, "blinkLeft": 1},
                           "blinkRight": {"blink": 1, "blinkRight": 1}}
                for control, amount in mapping.get(key, {key: 1}).items():
                    expr = self.vrm["expressions"]
                    family = "preset" if control in expr["preset"] else "custom"
                    expr[family][control]["morphTargetBinds"].append({"node":node, "index":i, "weight":amount})
        self.doc["meshes"].append(mesh)
        self.vrm["firstPerson"]["meshAnnotations"].append({
            "node": node, "type": "thirdPersonOnly" if is_head else "both"})

    def save(self, path):
        # Bake on the assembled, skinned surfaces in exported coordinates
        # before assigning buffer offsets, so card removal leaves no holes.
        batches = {name: self.prepare(name, parts) for (name, _), parts in self.groups.items()}
        if len(batches) != len(self.groups):
            raise ValueError("Mesh names must be unique across materials")
        if any(name.endswith(" fringe") for name in batches):
            bake_groom(batches, self.fiber_bounds)
        for (name, mat), parts in self.groups.items():
            self.emit(name, mat, parts, batches[name])
        slide = getattr(batches.get("Pelt fringe"), "slide", None)
        fur = fibre_profile(self.nodes, self.panels, slide)
        if fur:
            self.doc["extras"] = {"men.pupplay.avatar": {"version": 1, "effects": [fur]}}
        for section in self.vrm["expressions"].values():
            for key, value in section.items():
                assert value["morphTargetBinds"], key
        self.data.extend(bytes(-len(self.data) % 4))
        self.doc["buffers"] = [{"byteLength": len(self.data)}]
        raw = json.dumps(self.doc, ensure_ascii=False, separators=(",", ":")).encode()
        raw += b" " * (-len(raw) % 4)
        with path.open("wb") as output:
            output.write(struct.pack("<4sIII4s", b"glTF", 2, 28+len(raw)+len(self.data), len(raw), b"JSON"))
            output.write(raw)
            output.write(struct.pack("<I4s", len(self.data), b"BIN\0"))
            output.write(self.data)
        print(f"{path.name} · {path.stat().st_size/1e6:.2f} MB · {len(self.doc['meshes'])} skinned meshes")
