"""The files the game reads: <name>.bin (mesh), <name>.json (where everything is) and <name>.webp (the paint)."""
import json
import pathlib
import numpy as np
from PIL import Image
from atlas import SIZE
from skin import pack, places, weights

OUT = pathlib.Path(__file__).resolve().parents[5] / "iso-config" / "3d-people"
# what a variant of the man is made of: empty hands, or fists round the axe
PIECES = {"body": lambda p: not p.spare and p.name.split("_")[0] not in ("hand", "axe"),
          "hands": lambda p: not p.spare and p.name.startswith("hand"),
          "fists": lambda p: p.spare, "axe": lambda p: p.name == "axe"}


def hands(markup, view):
    """side -> (wrist, direction of the closed hand), in metres: where the drawing of the fist is laid."""
    table = np.array(markup["arm"]["fist"], float)
    a, b = table[0], table[3]
    out = {}
    for side, sign in (("l", 1), ("r", -1)):
        at = lambda s: np.array([sign * (s[0] - view.axis) / view.scale, view.height(s[1]), s[5] / view.scale])
        way = at(b) - at(a)
        out[side] = (at(a), way / np.linalg.norm(way))
    return out


def smooth(position, normal, own, under, far=0.045):
    """A shoulder without a crease: the points of a sleeve near the trunk take its normal."""
    torso, torso_normal = under
    for i in np.where(own)[0]:
        gap = np.linalg.norm(torso - position[i], axis=1)
        k = gap.argmin()
        t = max(0.0, 1 - gap[k] / far)
        mixed = normal[i] * (1 - t) + torso_normal[k] * t
        normal[i] = mixed / max(np.linalg.norm(mixed), 1e-9)


def write(markup, view, parts, uvs, atlas):
    joints = places(markup, view)
    names = list(joints) + ["@tool"]
    position, normal, uv, joint, weight, index, ranges = [], [], [], [], [], [], {}
    sleeve, under, first, total = [], [], 0, 0
    light, at_point = [], {}
    for piece, keep in PIECES.items():
        start = total
        for part, own in zip(parts, uvs):
            if not keep(part):
                continue
            faces, points = part.faces(), part.points
            position.append(points)
            normal.append(part.normals(faces))
            uv.append(own / SIZE)
            j, w = pack(weights(part.name, points, joints), names, len(points))
            joint.append(j)
            weight.append(w)
            index.append(faces + first)
            at_point[id(part)] = first
            sleeve.append(np.full(len(points), part.name.startswith("sleeve")))
            under.append(np.full(len(points), part.name == "torso"))
            first += len(points)
            total += len(faces) * 3
        ranges[piece] = [start, total - start]
    # the same parts lighter, for the far ones and the crowds: more triangles on the same points
    for piece, keep in PIECES.items():
        start = total
        for part in parts:
            if keep(part):
                faces = part.faces(light=True)
                light.append(faces + at_point[id(part)])
                total += len(faces) * 3
        ranges[f"{piece}_far"] = [start, total - start]
    index += light
    position, normal = np.concatenate(position), np.concatenate(normal)
    under = np.concatenate(under)
    smooth(position, normal, np.concatenate(sleeve), (position[under], normal[under].copy()))
    blobs, entry, at = [], {}, 0
    for key, data in (("position", np.round(position * 8192).astype("<i2")), ("normal", np.round(normal * 127).astype("i1")),
                      ("uv", np.round(np.concatenate(uv) * 65535).astype("<u2")), ("joint", np.concatenate(joint)),
                      ("weight", np.concatenate(weight)), ("index", np.concatenate(index).astype("<u2"))):
        raw = data.tobytes()
        entry[key] = [at, int(data.size)]
        raw += b"\0" * (-len(raw) % 4)
        blobs.append(raw)
        at += len(raw)
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray(atlas).save(OUT / f"{markup['name']}.webp", quality=90, method=6)
    (OUT / f"{markup['name']}.bin").write_bytes(b"".join(blobs))
    wrist, way = hands(markup, view)["r"]
    header = {"names": names, "grip": [round(float(v), 4) for v in wrist + way * 0.08], "joints": {k: [round(float(v), 4) for v in p] for k, p in joints.items()}, "ranges": ranges, "mesh": entry}
    (OUT / f"{markup['name']}.json").write_text(json.dumps(header, indent=1) + "\n", newline="\n")
    return at + (OUT / f"{markup['name']}.webp").stat().st_size
