"""Makes an animal from its drawn sheet and its data file: same pictures, same bytes.

    python -B -E -P build.py <folder of the sheets> <data.json> [--sheet <picture.png>]

Writes iso-config/3d-animals/<name>.bin, .json and .webp, and prints the overlap of its silhouettes with the drawing.
The picture of --sheet puts the five drawings above the five views of the volume, at the same size.
"""
import json
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.append(str(pathlib.Path(__file__).resolve().parent))
from frame import CAMERAS
from atlas import layout
from bake import SIZE, Sheet, bake
from export import mesh, write
from paint import grow
from render import raster, turn
from shape import beast, skeleton
from views import views

LIGHT = np.array([-0.35, 0.75, 0.56])
LINE = (74, 54, 38)


def seen(sheet, name, position, normal, uv, index, atlas):
    """(mask, picture) of the volume seen as the drawing of that view is."""
    view = sheet.views[name]
    around, tilt = CAMERAS[name]
    p, n = turn(position, around, tilt), turn(normal, around, tilt)
    height, width = view.mask.shape
    floor = view.floor + (sheet.tail * view.scale if name == "top" else 0)
    mask, out = raster(p, index, np.concatenate([n, uv * SIZE], 1), width, height, view.scale, view.axis, floor)
    n = out[..., :3] / np.maximum(np.linalg.norm(out[..., :3], axis=2, keepdims=True), 1e-9)
    u = np.clip(out[..., 3].astype(int), 0, SIZE - 1)
    v = np.clip(out[..., 4].astype(int), 0, SIZE - 1)
    shade = 0.9 + 0.12 * np.clip(n @ (LIGHT / np.linalg.norm(LIGHT)), 0, 1)
    return mask, atlas[v, u] * shade[..., None]


def compare(sheet, path, position, normal, uv, index, atlas):
    drawing = sheet.views["left"].image
    ours = np.full(drawing.shape, 140.0)
    ours[:] = np.median(drawing[:20].reshape(-1, 3), 0)
    shares = {}
    for name in CAMERAS:
        mask, picture = seen(sheet, name, position, normal, uv, index, atlas)
        ours[grow(mask, 2) & ~mask] = LINE
        ours[mask] = picture[mask]
        theirs = sheet.views[name].mask
        shares[name] = float((mask & theirs).sum() / (mask | theirs).sum())
    if path:
        page = Image.fromarray(np.clip(np.concatenate([drawing, ours]), 0, 255).astype(np.uint8))
        d = ImageDraw.Draw(page)
        d.line([(0, drawing.shape[0]), (drawing.shape[1], drawing.shape[0])], fill=(30, 30, 30), width=3)
        d.text((12, 8), "DRAWING", fill=(0, 0, 0))
        d.text((12, drawing.shape[0] + 8), "3D", fill=(0, 0, 0))
        page.save(path)
    return shares


def main(args):
    sheet_path = None
    if "--sheet" in args:
        at = args.index("--sheet")
        sheet_path = args[at + 1]
        args = args[:at] + args[at + 2:]
    data = json.loads(pathlib.Path(args[1]).read_text())
    folder = pathlib.Path(args[0])
    if "views" not in data:
        data["views"], data["length"] = views(folder, data["picture"])
    sheet = Sheet(folder, data)
    made = beast(data)
    parts = [part for part, _ in made]
    uvs, density = layout(parts)
    plain = [part for part, _ in beast(data, coat=False)]
    atlas = bake(sheet, parts, plain, uvs)
    bones, legs = skeleton(data)
    arrays = mesh(made, uvs, [b[0] for b in bones], SIZE)
    position, normal, uv, joint, weight, index = arrays
    size = write(data, bones, legs, arrays, atlas)
    print("triangles", len(index), "points", len(position), "texels a metre", round(density), "bytes", size)
    shares = compare(sheet, sheet_path, position, normal, uv, index, atlas)
    print("overlap", " ".join(f"{k} {v * 100:.1f}" for k, v in shares.items()))


if __name__ == "__main__":
    main(sys.argv[1:])
