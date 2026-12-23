"""Rebuild the self-contained camera page. Use --check to verify a release."""
import argparse
import base64
import gzip
import hashlib
import json
from io import BytesIO
from zipfile import ZipFile
from pathlib import Path
import re
import struct
import subprocess
from urllib.request import urlopen

HERE = Path(__file__).resolve().parent
LIVE = HERE.parents[1] / "live"
PAGE = LIVE / "offline.html"
TRACKING = LIVE.parent / "docs" / "Live-Tracking.bin"
FULL = TRACKING.with_name("Live-Full.bin")
LITE = TRACKING.with_name("Live-Lite.bin")
FACE = TRACKING.with_name("Live-Face.bin")
HANDS = TRACKING.with_name("Live-Hands.bin")
HMR = TRACKING.with_name("Live-HMR.bin")
GLR = TRACKING.with_name("Live-GLR.bin")
MODELS = "https://storage.googleapis.com/mediapipe-models/"
ASSETS = {
    "face": (MODELS + "face_landmarker/face_landmarker/float16/1/face_landmarker.task",
             "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"),
    "hand": (MODELS + "hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
             "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1"),
    "full": (MODELS + "pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
             "5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1"),
    "lite": (MODELS + "pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
             "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a"),
}


# Split the pinned face task once. GLR needs only the 128px bounding box
# detector. Keep a digest per graph for reproducible offline rebuilds.
FACE_GRAPHS = {
    'locator': ('face_detector', 'b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f'),
    'facemesh': ('face_landmarks_detector', 'c7d54204ce0448474c7f3fa9af494787c0965cbdd6f20fc72867e43046bd43d5'),
    'blend': ('face_blendshapes', '4f36dded049db18d76048567439b2a7f58f1daabc00d78bfe8f3ad396a2d2082')
}


# Full and Lite compile to identical detector weights and WGSL commands.
# Keep the Full detector once, and fetch just one landmark network per mode.
POSE_GRAPHS = {
    'person': ('pose_detector', '04f5a96483f8ce5913f8730ad2aa0c4c999c80a4b75653bc0e4712de18e104b2'),
    'full': ('pose_landmarks_detector', '82be6d591b9dad7d29fe21dc9fd892bf8b9602c458fb05209283de8282a0c488'),
    'lite': ('pose_landmarks_detector', 'ad6cfd3c903eb31a4ee788b809e45ecf9fa69923b69b9f3f2d9ae616ff433e58'),
}


def validate_vrm(path, version, name="S18 Husky • Live"):
    data = path.read_bytes()
    magic, fmt, size, count, kind = struct.unpack_from("<4sIII4s", data)
    if (magic, fmt, size, kind) != (b"glTF", 2, len(data), b"JSON"):
        raise ValueError(f"Invalid GLB header in {path}")
    doc = json.loads(data[20:20 + count])
    vrm = doc["extensions"]["VRM" if version == 0 else "VRMC_vrm"]
    if vrm["meta"]["title" if version == 0 else "name"] != name:
        raise ValueError(f"Unexpected avatar in {path}")
    tiger = name == "S18 White Tiger • Live"
    joints = 89 if version and not tiger else 59
    if len(vrm["humanoid"]["humanBones"]) != 52 or len(doc["skins"][0]["joints"]) != joints:
        raise ValueError(f"Unexpected humanoid rig in {path}")
    faces = (vrm["blendShapeMaster"]["blendShapeGroups"] if version == 0
             else vrm["expressions"]["preset"])
    custom = ([x['name'] for x in faces] if version == 0 else vrm["expressions"]["custom"])
    channels = {'tongueLift', 'tongueOut', 'tongueLeft', 'tongueRight', 'tongueUp', 'tongueDown', 'tongueCurlUp', 'tongueCurlDown'}
    if len(faces) != (26 if version == 0 else 17) or not (channels | {'pucker'}).issubset(custom):
        raise ValueError(f"Unexpected expressions in {path}")
    meshes = {m["name"]: m for m in doc["meshes"]}
    if not channels.issubset(meshes["Tongue"]["extras"]["targetNames"]):
        raise ValueError(f"Missing tongue articulation in {path}")
    if tiger:
        for part, required in {
            "Eyes": {"lookLeft", "lookRight", "lookUp", "lookDown"},
            "Eyelids": {"blinkLeft", "blinkRight"},
            "Eyeliner": {"blinkLeft", "blinkRight"},
            "Mouth": {"open"}, "Chin": {"open"}, "Tongue": {"open"}
        }.items():
            if not required.issubset(meshes[part]["extras"]["targetNames"]):
                raise ValueError(f"Missing movement on {part} in {path}")
        for part in ("Crown fringe", "Pelt fringe"):
            primitive = meshes[part]["primitives"][0]
            material = doc["materials"][primitive["material"]]
            if material.get("alphaMode") != "MASK" or "WEIGHTS_0" not in primitive["attributes"]:
                raise ValueError(f"Missing skinned fur on {part} in {path}")
        return data
    for name in ("Hood", "Eyes", "Eyelids"):
        if not {"blinkLeft", "blinkRight"}.issubset(meshes[name]["extras"]["targetNames"]):
            raise ValueError(f"Missing eyelid movement on {name} in {path}")
    for name in ("Hood", "Mouth", "Lower teeth", "Lower gums", "Tongue"):
        keys = meshes[name]["extras"]["targetNames"]
        targets = meshes[name]["primitives"][0]["targets"]
        for key in ("jaw25", "jaw50", "jaw75", "open"):
            if key not in keys or "NORMAL" not in targets[keys.index(key)]:
                raise ValueError(f"Missing {key} movement or normals on {name} in {path}")
    return data


def build(check):
    old = PAGE.read_text() if PAGE.exists() else ""
    cached = {key: base64.b64decode(text, validate=True) for key, text in
              re.findall(r'id="pkg-([a-z]+)">([^<]+)</script>', old)}
    validate_vrm(LIVE / "S18-Live.vrm", 0)
    avatar = validate_vrm(LIVE / "S18-Live-1.0.vrm", 1)
    shiba = validate_vrm(LIVE / "S18-Shiba-1.0.vrm", 1, "S18 Shiba • Live")
    tiger = validate_vrm(LIVE / "S18-Tiger-1.0.vrm", 1, "S18 White Tiger • Live")
    def bundle(entry):
        return subprocess.run(
            ["npx", "--no-install", "esbuild", entry, "--format=esm", "--bundle",
             "--minify", "--legal-comments=inline"],
            cwd=HERE, stdout=subprocess.PIPE, check=True,
        ).stdout
    assets = {"avatar": avatar, "shiba": shiba, "tiger": tiger,
              "loader": bundle("avatar-worker.mjs"), "main": bundle("view.mjs"), "vision": bundle("gpu-vision.mjs"),
              "track": bundle("track.js"), "hmr": bundle("hmr-worker.mjs"),
              "glr": bundle("glr-worker.mjs"),
              "detector": (HERE / "hand-worker.js").read_bytes()}
    for name, (url, digest) in ASSETS.items():
        graphs = FACE_GRAPHS if name == "face" else {
            k: v for k, v in POSE_GRAPHS.items() if k == name or (name == "full" and k == "person")
        }
        if graphs and graphs.keys() <= cached.keys():
            assets.update({k: gzip.decompress(cached[k]) for k in graphs})
            continue
        if not graphs and name in cached:
            data = gzip.decompress(cached[name])
        elif check:
            raise ValueError(f"Missing {name}")
        else:
            with urlopen(url, timeout=60) as response:
                data = response.read()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f"Unexpected content for {name}")
        if graphs:
            with ZipFile(BytesIO(data)) as task:
                assets.update({k: task.read(file + '.tflite') for k, (file, _) in graphs.items()})
        else:
            assets[name] = data
    for key, (_, digest) in (FACE_GRAPHS | POSE_GRAPHS).items():
        if hashlib.sha256(assets[key]).hexdigest() != digest:
            raise ValueError(f"Invalid {key} graph")
    tags = []
    bundles = {TRACKING: {}, FULL: {}, LITE: {}, FACE: {}, HANDS: {}, HMR: {}, GLR: {}}
    for key, data in assets.items():
        packed = cached.get(key)
        if not packed or gzip.decompress(packed) != data:
            if check:
                raise ValueError(f"Outdated embedded asset: {key}")
            packed = gzip.compress(data, compresslevel=6, mtime=0)
        if key == "glr":
            bundles[GLR][key] = packed
        elif key == "hmr":
            bundles[HMR][key] = packed
        elif key in ("detector", "hand"):
            bundles[HANDS][key] = packed
        elif key in ("facemesh", "blend"):
            bundles[FACE][key] = packed
        elif key in ("lite", "full"):
            bundles[FULL if key == "full" else LITE][key] = packed
        elif key in ("track", "vision", "locator", "person"):
            bundles[TRACKING][key] = packed
        encoded = base64.b64encode(packed).decode("ascii")
        tags.append(f'<script type="application/octet-stream" id="pkg-{key}">{encoded}</script>')
    html = (HERE / "shell.html").read_text().replace("<!--asset-->", "\n".join(tags))
    stage = "<style>\n" + (HERE / "stage.css").read_text() + "</style>\n"
    html = html.replace("<!--stage-->", stage + (HERE / "stage.html").read_text())
    bootstrap = bundle("offline.mjs").decode().replace("</script", r"<\/script")
    html = html.replace("<!--bootstrap-->", bootstrap)
    license_data = (TRACKING.parent / "InstantHMR-SAM.txt").read_bytes()
    html = html.replace('href="InstantHMR-SAM.txt"', 'download="InstantHMR-SAM.txt" href="data:text/plain;base64,'
                        + base64.b64encode(license_data).decode("ascii") + '"')
    # The homepage loads only the avatar for demo mode. Keep the compressed
    # tracking assets separate so there is no embedded avatar in this file.
    for path, files in bundles.items():
        sizes = json.dumps([(key, len(data)) for key, data in files.items()]).encode()
        bundle = struct.pack("<I", len(sizes)) + sizes + b"".join(files.values())
        if check and (not path.exists() or bundle != path.read_bytes()):
            raise ValueError(f"{path.name} needs rebuilding")
        if not check:
            path.write_bytes(bundle)
    if check and html != old:
        raise ValueError("The release HTML needs rebuilding")
    if not check:
        PAGE.write_text(html)
    print(f"{PAGE.name} verified, {len(assets)} embedded files")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    build(parser.parse_args().check)
