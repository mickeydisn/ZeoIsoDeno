"""The files the game reads: <name>.bin (mesh), <name>.json (bones, gaits, ranges) and <name>.webp (the paint)."""
import json
import pathlib

import numpy as np
from PIL import Image

from skin import pack

OUT = pathlib.Path(__file__).resolve().parents[4] / "iso-config" / "3d-animals"
# whole numbers of the .bin file: a metre, a normal, the whole texture
POSITION_ONE, NORMAL_ONE, UV_ONE = 8192, 127, 65535


def mesh(made, uvs, names, size):
    """(position, normal, uv 0..1, joints, weights, index) of all the parts in one."""
    position, normal, uv, joint, weight, index, first = [], [], [], [], [], [], 0
    for (part, shares), own in zip(made, uvs):
        faces, points = part.faces(), part.points
        position.append(points)
        normal.append(part.normals(faces))
        uv.append(own / size)
        j, w = pack(shares, names, len(points))
        joint.append(j)
        weight.append(w)
        index.append(faces + first)
        first += len(points)
    return [np.concatenate(a) for a in (position, normal, uv, joint, weight, index)]


def write(data, bones, legs, arrays, atlas):
    position, normal, uv, joint, weight, index = arrays
    blobs, entry, at = [], {}, 0
    for key, values in (("position", np.round(position * POSITION_ONE).astype("<i2")),
                        ("normal", np.round(normal * NORMAL_ONE).astype("i1")),
                        ("uv", np.round(uv * UV_ONE).astype("<u2")), ("joint", joint), ("weight", weight),
                        ("index", index.astype("<u2"))):
        raw = values.tobytes()
        entry[key] = [at, int(values.size)]
        raw += b"\0" * (-len(raw) % 4)
        blobs.append(raw)
        at += len(raw)
    OUT.mkdir(parents=True, exist_ok=True)
    name = data["name"]
    Image.fromarray(atlas).save(OUT / f"{name}.webp", quality=90, method=6)
    (OUT / f"{name}.bin").write_bytes(b"".join(blobs))
    names = [b[0] for b in bones]
    rounded = lambda p: [round(float(v), 4) for v in p]
    nose = data["nose"]
    scale = (data["views"]["left"]["floor"] - data["views"]["left"]["top"]) / data["metres"]
    header = {
        "bones": [{"name": b, "parent": names.index(parent) if parent else -1, "at": rounded(p)} for b, parent, p in bones],
        "legs": [{"name": l["name"], "bend": l["bend"], "bones": [names.index(b) for b in l["bones"]], "foot": rounded(l["foot"])} for l in legs],
        "nose": rounded([0, (data["views"]["left"]["floor"] - nose[1]) / scale, (data["views"]["left"]["axis"] - nose[0]) / scale]),
        "height": data["metres"], "gaits": data["gaits"], "herd": data["herd"], "mesh": entry,
    }
    (OUT / f"{name}.json").write_text(json.dumps(header, indent=1) + "\n", newline="\n")
    # the kinds the game has: every animal built in this folder
    kinds = sorted(p.stem for p in OUT.glob("*.bin"))
    (OUT / "animals.json").write_text(json.dumps(kinds) + "\n", newline="\n")
    return at + (OUT / f"{name}.webp").stat().st_size
