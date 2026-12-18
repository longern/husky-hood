"""Rebuild the self-contained camera page. Use --check to verify a release."""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import struct
import subprocess
from urllib.request import urlopen

HERE = Path(__file__).resolve().parent
LIVE = HERE.parents[1] / "live"
PAGE = LIVE / "index.html"
TRACKING = LIVE.parent / "docs" / "Live-Tracking.bin"
MP = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.20/"
MODELS = "https://storage.googleapis.com/mediapipe-models/"
ASSETS = {
    "vision": (MP + "vision_bundle.mjs",
               "964e1a8ec2a3d1a662138cbe113a99f29de67714e9ee032cf61259a211041dfd"),
    "loader": (MP + "wasm/vision_wasm_internal.js",
               "4a97e2520ba506c680ecd6ba6acfb146888afa0e2746d57f205352bc6ebb82eb"),
    "binary": (MP + "wasm/vision_wasm_internal.wasm",
               "f00ec4731faa23b3e714d00e88d4d10e2df5c0a427d3a2b4ae6e3526fdd14ef7"),
    "face": (MODELS + "face_landmarker/face_landmarker/float16/1/face_landmarker.task",
             "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"),
    "pose": (MODELS + "pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
             "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a"),
}


def validate_vrm(path, version):
    data = path.read_bytes()
    magic, fmt, size, count, kind = struct.unpack_from("<4sIII4s", data)
    if (magic, fmt, size, kind) != (b"glTF", 2, len(data), b"JSON"):
        raise ValueError(f"Invalid GLB header in {path}")
    doc = json.loads(data[20:20 + count])
    vrm = doc["extensions"]["VRM" if version == 0 else "VRMC_vrm"]
    if vrm["meta"]["title" if version == 0 else "name"] != "S17b Husky • Live":
        raise ValueError(f"Unexpected avatar in {path}")
    if len(vrm["humanoid"]["humanBones"]) != 52 or len(doc["skins"][0]["joints"]) != (69 if version else 59):
        raise ValueError(f"Unexpected humanoid rig in {path}")
    faces = (vrm["blendShapeMaster"]["blendShapeGroups"] if version == 0
             else vrm["expressions"]["preset"])
    custom = ([x['name'] for x in faces] if version == 0 else vrm["expressions"]["custom"])
    if len(faces) != (18 if version == 0 else 17) or 'pucker' not in custom:
        raise ValueError(f"Unexpected expressions in {path}")
    meshes = {m["name"]: m for m in doc["meshes"]}
    for name in ("Hood", "Eyes", "Eyelids"):
        if not {"blinkLeft", "blinkRight"}.issubset(meshes[name]["extras"]["targetNames"]):
            raise ValueError(f"Missing eyelid movement on {name} in {path}")
    for name in ("Hood", "Mouth", "Lower teeth", "Lower gums", "Tongue"):
        if "open" not in meshes[name]["extras"]["targetNames"]:
            raise ValueError(f"Missing jaw movement on {name} in {path}")
    return data


def build(check):
    old = PAGE.read_text() if PAGE.exists() else ""
    cached = {key: base64.b64decode(text, validate=True) for key, text in
              re.findall(r'id="pkg-([a-z]+)">([^<]+)</script>', old)}
    validate_vrm(LIVE / "S17b-Live.vrm", 0)
    avatar = validate_vrm(LIVE / "S17b-Live-1.0.vrm", 1)
    source = (HERE / "view.mjs").read_bytes()
    js = subprocess.run(
        ["npx", "--no-install", "esbuild", "--format=esm", "--bundle",
         "--minify", "--legal-comments=inline", "--loader=js"],
        cwd=HERE, input=source, stdout=subprocess.PIPE, check=True,
    ).stdout
    assets = {"avatar": avatar, "main": js, "track": (HERE / "track.js").read_bytes()}
    for name, (url, digest) in ASSETS.items():
        if name in cached:
            data = gzip.decompress(cached[name])
        elif check:
            raise ValueError(f"Missing {name}")
        else:
            with urlopen(url, timeout=60) as response:
                data = response.read()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f"Unexpected content for {name}")
        assets[name] = data
    tags = []
    tracking = {}
    for key, data in assets.items():
        packed = cached.get(key)
        if not packed or gzip.decompress(packed) != data:
            if check:
                raise ValueError(f"Outdated embedded asset: {key}")
            packed = gzip.compress(data, compresslevel=6, mtime=0)
        if key == "track" or key in ASSETS:
            tracking[key] = packed
        encoded = base64.b64encode(packed).decode("ascii")
        tags.append(f'<script type="application/octet-stream" id="pkg-{key}">{encoded}</script>')
    html = (HERE / "shell.html").read_text().replace("<!--asset-->", "\n".join(tags))
    html = html.replace("<!--stage-->", (HERE / "stage.html").read_text())
    # The homepage loads only the avatar for demo mode. Keep the compressed
    # tracking assets separate so there is no embedded avatar in this file.
    sizes = json.dumps([(key, len(data)) for key, data in tracking.items()]).encode()
    bundle = struct.pack("<I", len(sizes)) + sizes + b"".join(tracking.values())
    if check and (not TRACKING.exists() or bundle != TRACKING.read_bytes()):
        raise ValueError("The homepage tracking assets need rebuilding")
    if check and html != old:
        raise ValueError("The release HTML needs rebuilding")
    if not check:
        PAGE.write_text(html)
        TRACKING.write_bytes(bundle)
    print(f"{PAGE.name} verified, {len(assets)} embedded files")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    build(parser.parse_args().check)
