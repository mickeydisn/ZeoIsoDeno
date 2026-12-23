"""The head: skull and face from the silhouettes, then the masses that make him (hair, beard, moustache, nose, ears)."""
import numpy as np
from loft import X, Z, column, loft, soften, stations


def head(sheet):
    face, view = sheet.markup["face"], sheet.views["front"]
    s = view.scale

    def tube(rows, centres_z, half, deep, sides, power, side=0.0):
        centres = [np.array([side, view.height(r), z]) for r, z in zip(rows, centres_z)]
        n = len(rows)
        return loft(centres, [X] * n, [Z] * n, half, deep, sides, power)

    rows = stations(view.floor - s * sheet.markup["metres"] + 8, 186, 9)
    plane = np.array(face["plane"])
    half, zs = [], []
    for r in rows:
        w = min(sheet.half("head", r), face["halfWidth"] / s)
        back, fore = sheet.depth("head", max(r, 91))
        fore = min(fore, np.interp(r, plane[:, 0], plane[:, 1]) / s)
        # under the skull the back of the head is the nape
        back = max(back, np.interp(r, [120, 150, 170, 186], [-0.075, -0.05, -0.035, -0.025]))
        half.append(w)
        zs.append((back, fore))
    parts = [column(sheet, rows, half, zs, 16, 2.05)]
    for points, thick in face["locks"]:
        # a ridge or a lock: (column from the middle, row, depth) in pixels, thickest in the middle
        points = np.array(points, float) + [0, 3.5, -2]
        n = len(points)
        sizes = np.r_[0.25, np.ones(n - 2), 0.2] * thick / s
        for side in (-1, 1):
            centres = [np.array([side * x / s, view.height(r), z / s]) for x, r, z in points]
            along = np.gradient(np.array(centres), axis=0)
            along /= np.linalg.norm(along, axis=1, keepdims=True)
            across = np.cross(along, Z)
            across /= np.maximum(np.linalg.norm(across, axis=1, keepdims=True), 1e-9)
            parts.append(loft(centres, across, np.cross(along, across), sizes, sizes, 5, 2.0))
    for key, sides, power in (("hair", 16, 2.2), ("beard", 14, 2.3)):
        mass = face[key]
        back = np.array(mass["back"] if isinstance(mass["back"], list) else [mass["back"]] * len(mass["rows"])) / s
        fore = np.array(mass["front"]) / s
        parts.append(tube(mass["rows"], (back + fore) / 2, np.array(mass["half"]) / s, (fore - back) / 2, sides - 2, power))
    row, z, w = face["moustache"]
    a = np.linspace(-1, 1, 7)
    centres = [np.array([t * w / s, view.height(row + 7 * t * t), (z - 4 - 5 * t * t) / s]) for t in a]
    thick = (1 - 0.75 * a * a) * 5 / s
    parts.append(loft(centres, [np.array([0, 1, 0])] * 7, [Z] * 7, thick, thick, 6, 2.0))
    nose = face["nose"]
    rows = [r for r, _, _ in nose]
    parts.append(tube(rows, [(z - 8) / s for _, z, _ in nose], [w / s for _, _, w in nose], [8 / s] * len(nose), 6, 2.0))
    for side in (-1, 1):
        rows = stations(face["earRows"][0], face["earRows"][1], 9)
        thick = soften([2] + [4.5] * (len(rows) - 2) + [2]) / s
        parts.append(tube(rows, [-4 / s] * len(rows), thick, thick * 1.8, 6, 2.0, side * face["halfWidth"] / s))
    return parts
