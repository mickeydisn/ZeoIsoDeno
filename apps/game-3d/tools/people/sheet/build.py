"""Makes a person from a folder of painted pictures and their markup: same pictures, same bytes.

    python -E -P build.py <folder of the pictures> [markup.json] [--sheet <picture.png>]

Writes iso-config/3d-people/heroes/<name>.bin and .json, and prints the overlap of its silhouettes with the pictures.
"""
import json
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.append(str(pathlib.Path(__file__).resolve().parent))
from loft import normals
from pictures import View
from render import grey, raster, turn
from shape import Sheet, man

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parents[4] / "iso-config" / "3d-people" / "heroes"
# the camera turn that shows the man as each picture does
AROUND = {"front": 0, "left": 90, "back": 180, "right": -90}


def assemble(parts):
    points, faces, ids, names, first = [], [], [], [], 0
    for name, p, f in parts:
        if name not in names:
            names.append(name)
        points.append(p)
        faces.append(f + first)
        ids.extend([names.index(name)] * len(p))
        first += len(p)
    points, faces = np.concatenate(points), np.concatenate(faces)
    n = np.concatenate([normals(p, f) for _, p, f in parts])
    return points, faces, n, np.array(ids, np.uint8), names


def overlap(views, points, faces):
    """Shared area over joined area of the mesh silhouette and the picture, per view."""
    out = {}
    for name, view in views.items():
        height, width = view.mask.shape
        mask, _ = raster(turn(points, AROUND[name]), faces, points, width, height, view.scale, view.axis, view.floor)
        out[name] = (float((mask & view.mask).sum() / (mask | view.mask).sum()), mask)
    return out


def write(markup, points, faces, n, ids, names):
    OUT.mkdir(parents=True, exist_ok=True)
    blobs, entry, at = [], {}, 0
    for key, data in (("position", np.round(points * 8192).astype("<i2")), ("normal", np.round(n * 127).astype("i1")),
                      ("part", ids), ("index", faces.astype("<u2"))):
        raw = data.tobytes()
        entry[key] = [at, int(data.size)]
        raw += b"\0" * (-len(raw) % 4)
        blobs.append(raw)
        at += len(raw)
    view = markup["views"]["front"]
    scale = (view["rows"][1] - view["rows"][0]) / markup["metres"]
    joints = {k: [round((x - view["axis"]) / scale, 4), round((view["rows"][1] - y) / scale, 4), round(z / scale, 4)]
              for k, (x, y, z) in markup["joints"].items()}
    header = {"triangles": len(faces), "parts": names, "joints": joints, "mesh": entry}
    (OUT / f"{markup['name']}.bin").write_bytes(b"".join(blobs))
    (OUT / f"{markup['name']}.json").write_text(json.dumps(header, indent=1) + "\n", newline="\n")
    return at


def sheet_of(folder, markup, views, found, points, faces, n, path):
    """Painting | ours at the same size on the four sides, then from the game camera."""
    cell = (300, 420)
    page = Image.new("RGB", (1200, 420 * 3 + 40), (126, 130, 134))
    d = ImageDraw.Draw(page)
    scale = views["front"].scale
    pixels = 380
    for i, name in enumerate(("front", "left", "back", "right")):
        view = views[name]
        x, y = i % 2 * 600, i // 2 * 420
        rows = markup["views"]["front"]["rows"]
        k = pixels / (rows[1] - rows[0])
        picture = Image.open(folder / markup["views"][name]["file"]).convert("RGB")
        reach = 135 / k if name in ("front", "back") else 62 / k
        left = picture.crop((round(view.axis - reach), rows[0] - 6, round(view.axis + reach), rows[1] + 6))
        left = left.resize((round(left.width * k), round(left.height * k)), Image.LANCZOS)
        page.paste(left, (x + 150 - left.width // 2, y + 20))
        page.paste(Image.fromarray(grey(points, faces, n, AROUND[name], 0, pixels, cell)), (x + 300, y))
        d.text((x + 8, y + 4), f"{name}: painting | 3d  overlap {found[name][0] * 100:.1f} %", fill=(0, 0, 0))
    y = 840
    d.line([(0, y), (1200, y)], fill=(60, 60, 60))
    game = Image.open(folder / "3-vue-jeu.png").convert("RGB")
    k = pixels / 560
    crop = game.crop((400, 100, 700, 690)).resize((round(300 * k), round(590 * k)), Image.LANCZOS)
    page.paste(crop, (40, y + 20))
    d.text((8, y + 4), "painted 3/4", fill=(0, 0, 0))
    page.paste(Image.fromarray(grey(points, faces, n, -30, 8, pixels, cell)), (270, y))
    d.text((290, y + 4), "3d, same angle", fill=(0, 0, 0))
    page.paste(Image.fromarray(grey(points, faces, n, -40, 48, 300, cell)), (570, y))
    d.text((590, y + 4), "game camera 48 deg", fill=(0, 0, 0))
    page.paste(Image.fromarray(grey(points, faces, n, 140, 48, 90, (150, 140))), (880, y + 30))
    page.paste(Image.fromarray(grey(points, faces, n, 40, 48, 90, (150, 140))), (1030, y + 30))
    page.paste(Image.fromarray(grey(points, faces, n, 90, 48, 45, (150, 90))), (880, y + 200))
    page.paste(Image.fromarray(grey(points, faces, n, 0, 48, 45, (150, 90))), (1030, y + 200))
    d.text((890, y + 4), "90 px and 45 px high", fill=(0, 0, 0))
    page.save(path)


def main(args):
    sheet_path = None
    if "--sheet" in args:
        at = args.index("--sheet")
        sheet_path = args[at + 1]
        args = args[:at] + args[at + 2:]
    folder = pathlib.Path(args[0])
    markup = json.loads((pathlib.Path(args[1]) if len(args) > 1 else HERE / "heroic.json").read_text())
    rows = markup["views"]["front"]["rows"]
    views = {name: View(folder, entry, rows, markup["metres"]) for name, entry in markup["views"].items()}
    points, faces, n, ids, names = assemble(man(Sheet(views, markup)))
    found = overlap(views, points, faces)
    size = write(markup, points, faces, n, ids, names)
    print("triangles", len(faces), "points", len(points), "bytes", size)
    print("overlap", " ".join(f"{k} {v[0] * 100:.1f}" for k, v in found.items()))
    if sheet_path:
        sheet_of(folder, markup, views, found, points, faces, n, sheet_path)
        # where they differ: red = painting only, blue = 3d only
        h, w = views["front"].mask.shape
        diff = np.full((h, w, 3), 230, np.uint8)
        for name, view in views.items():
            mesh = found[name][1]
            diff[view.mask & mesh] = (150, 150, 150)
            diff[view.mask & ~mesh] = (220, 40, 40)
            diff[~view.mask & mesh] = (40, 70, 220)
        Image.fromarray(diff).crop((0, 60, w, 700)).save(str(sheet_path).replace(".png", "-diff.png"))


if __name__ == "__main__":
    main(sys.argv[1:])
