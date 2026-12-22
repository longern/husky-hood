"""Extract the three CC0 upper-body clips. Usage: python3 gesture_tracks.py Simulation.glb Robot.glb

Kay Lousberg, KayKit Character Animations 1.1, Rig_Medium_Simulation.glb
https://kaylousberg.itch.io/kaykit-character-animations
Tomás Laulhé (Quaternius), RobotExpressive, converted by Don McCurdy
https://github.com/mrdoob/three.js/tree/r180/examples/models/gltf/RobotExpressive
"""
import hashlib
import json
import struct
import sys
from pathlib import Path

import numpy as np
from scipy.spatial.transform import Rotation, Slerp


def sample(file, digest, name, frames):
    glb = Path(file).read_bytes()
    if hashlib.sha256(glb).hexdigest() != digest:
        raise ValueError(f"Unexpected source data in {file}")
    n = struct.unpack_from("<I", glb, 12)[0]
    doc = json.loads(glb[20:20+n])
    nodes = doc["nodes"]
    parents = {c: i for i, node in enumerate(nodes) for c in node.get("children", [])}

    def read(idx):
        a = doc["accessors"][idx]
        v = doc["bufferViews"][a["bufferView"]]
        count = a["count"] * {"SCALAR": 1, "VEC4": 4}[a["type"]]
        assert a["componentType"] == 5126 and "byteStride" not in v
        offset = 28 + n + v.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(glb, "<f4", count, offset).reshape(a["count"], -1)

    clip = next(x for x in doc["animations"] if x["name"] == name)
    tracks = {}
    for channel in clip["channels"]:
        target = channel["target"]
        if target["path"] != "rotation":
            continue
        src = clip["samplers"][channel["sampler"]]
        assert src.get("interpolation", "LINEAR") == "LINEAR"
        times = read(src["input"]).ravel()
        rotations = Rotation.from_quat(read(src["output"]))
        tracks[target["node"]] = (Slerp(times, rotations)(np.linspace(times[0], times[-1], frames))
                                  if len(times) > 1 else rotations[0])

    def world(i, bind=False):
        local = Rotation.from_quat(nodes[i].get("rotation", [0, 0, 0, 1]))
        if not bind:
            local = tracks.get(i, local)
        return world(parents[i], bind) * local if i in parents else local

    def joint(key):
        return next(i for i in tracks if nodes[i]["name"] == key)

    if name == "Yes":
        i = joint("Head")
        # Ignore the yaw of the source character at rest.
        rot = world(i) * world(i, True).inv()
        channels = [(rot * rot[0].inv()).as_euler("YXZ")[:, 1]]
    else:
        # Capture world-space segment directions, independent of the short
        # mannequin's bone lengths and bind-space rolls. No root translation.
        channels = [*world(joint("chest")).as_euler("YXZ").T,
                    *world(joint("head")).as_euler("YXZ").T]
        for side, sign in [("r", -1), ("l", 1)]:
            def direction(part):
                return world(joint(part+"."+side)).apply([0, 1, 0])
            arm, fore, palm = map(direction, ["upperarm", "lowerarm", "hand"])
            elevation = np.arctan2(arm[:, 1], sign*arm[:, 0])
            reach = np.arcsin(arm[:, 2])
            flex = np.arccos(np.clip((fore * arm).sum(axis=1), -1, 1))
            if name == "Waving":
                channels.extend((elevation, reach, flex, np.arctan2(palm[:, 1], sign*palm[:, 0])))
                break
            channels.extend((elevation, reach, flex))
    # Integer milliradians, 15 samples/s. Preserve the last frame for easing.
    return np.rint(np.array(channels).T * 1000).astype(int).tolist()


if __name__ == "__main__":
    kay, robot = sys.argv[1:]
    medium = "ab6ffeed40c8281dd0ce0506534eadf7385151f1c266643a10fa2a0f0a7ba3b1"
    expressive = "047f5e5fb3bb6d378bd1df16ca6137f2a596c99b3a1b5690b4020c05aaf6f319"
    clips = {"wave": sample(kay, medium, "Waving", 33),
             "cheer": sample(kay, medium, "Cheering", 26),
             "nod": sample(robot, expressive, "Yes", 26)}
    text = json.dumps(clips, separators=(",", ":")).replace("],[", "],\n[")
    Path(__file__).with_name("gesture-tracks.json").write_text(text + "\n")
