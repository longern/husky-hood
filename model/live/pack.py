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
PAGE = LIVE / "offline.html"
TRACKING = LIVE.parent / "docs" / "Live-Tracking.bin"
HANDS = TRACKING.with_name("Live-Hands.bin")
HMR = TRACKING.with_name("Live-HMR.bin")
GLR = TRACKING.with_name("Live-GLR.bin")
MODELS = "https://storage.googleapis.com/mediapipe-models/"
ASSETS = {
    "face": (MODELS + "face_landmarker/face_landmarker/float16/1/face_landmarker.task",
             "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"),
    "hand": (MODELS + "hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
             "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1"),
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
    if vrm["meta"]["title" if version == 0 else "name"] != "S18 Husky • Live":
        raise ValueError(f"Unexpected avatar in {path}")
    if len(vrm["humanoid"]["humanBones"]) != 52 or len(doc["skins"][0]["joints"]) != (77 if version else 59):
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
    def bundle(entry):
        return subprocess.run(
            ["npx", "--no-install", "esbuild", entry, "--format=esm", "--bundle",
             "--minify", "--legal-comments=inline"],
            cwd=HERE, stdout=subprocess.PIPE, check=True,
        ).stdout
    assets = {"avatar": avatar, "main": bundle("view.mjs"), "vision": bundle("gpu-vision.mjs"),
              "track": bundle("track.js"), "hmr": bundle("hmr-worker.mjs"),
              "glr": bundle("glr-worker.mjs"),
              "detector": (HERE / "hand-worker.js").read_bytes()}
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
    bundles = {TRACKING: {}, HANDS: {}, HMR: {}, GLR: {}}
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
        elif key in ("track", "vision") or key in ASSETS:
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
