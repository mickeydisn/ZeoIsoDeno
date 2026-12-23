"""What stands out of the cloth: belt, strap, buckles, rolled sleeves, boot cuffs."""
import numpy as np
from loft import X, Z, loft, stations
from pictures import ray


def surface(sheet, row):
    """Half width, back and front of the tunic at a height."""
    back, fore = sheet.depth("torso", min(max(row, 190), 420))
    return sheet.half("torso", row), back, fore


def band(sheet, path, front, width):
    """A strap laid on the tunic along a path of one picture (front or back)."""
    view = sheet.views["front" if front else "back"]
    points = np.array(path, float)
    lengths = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    at = stations(0, lengths[-1], 12)
    px, rows = (np.interp(at, lengths, points[:, k]) for k in (0, 1))
    centres = []
    for x, row in zip(px, rows):
        x = (1 if front else -1) * (x - view.axis) / view.scale
        half, back, fore = surface(sheet, max(row, 215))
        share = min(abs(x) / max(half, 1e-3), 0.96)
        deep = (fore - back) / 2 * (1 - share ** 2.4) ** (1 / 2.4)
        z = (back + fore) / 2 + (deep if front else -deep)
        centres.append(np.array([x, view.height(row), z - (0.002 if front else -0.002)]))
    centres = np.array(centres)
    along = np.gradient(centres, axis=0)
    across = np.cross(along, Z)
    across /= np.linalg.norm(across, axis=1, keepdims=True)
    n = len(centres)
    return loft(centres, across, [Z] * n, [width / 2 / view.scale] * n, [0.008] * n, 6, 4.0)


def over(sheet, front, back, width):
    """The strap on top of the shoulder, from the front picture to the back one."""
    view = sheet.views["front"]
    x = (front[0] - view.axis) / view.scale
    _, b, f = surface(sheet, 215)
    t = np.linspace(0, 1, 6)
    arc = np.sin(t * np.pi)
    y = view.height(front[1] + 9) + 0.022 * arc
    z = (f - 0.035) + (b - f + 0.07) * t
    centres = np.stack([np.full(6, x), y, z], 1)
    along = np.gradient(centres, axis=0)
    across = np.tile(X, (6, 1))
    up = np.cross(along, X)
    up /= np.linalg.norm(up, axis=1, keepdims=True)
    return loft(centres, across, up, [width / 2 / view.scale] * 6, [0.008] * 6, 6, 4.0)


def dress(sheet):
    dress_, view = sheet.markup["dress"], sheet.views["front"]
    top, low = dress_["belt"]
    rows = [top, top + 3, low - 3, low]
    sections = [surface(sheet, r) for r in rows]
    proud = np.array([-0.003, 0.005, 0.005, -0.003])
    centres = [np.array([0, view.height(r), (b + f) / 2]) for r, (_, b, f) in zip(rows, sections)]
    out = [loft(centres, [X] * 4, [Z] * 4, [h for h, _, _ in sections] + proud, [(f - b) / 2 for _, b, f in sections] + proud, 16, 2.4)]
    strap = dress_["strap"]
    out += [band(sheet, strap["front"], True, strap["width"]), band(sheet, strap["back"], False, strap["width"])]
    out.append(over(sheet, strap["front"][0], strap["back"][0], strap["width"]))
    for x, row, half, high in dress_["buckles"]:
        x3 = (x - view.axis) / view.scale
        width, back, fore = surface(sheet, row)
        share = min(abs(x3) / width, 0.96)
        z = (back + fore) / 2 + (fore - back) / 2 * (1 - share ** 2.4) ** (1 / 2.4) + 0.006
        centres = [np.array([x3, view.height(row + k * high), z]) for k in (-1, 1)]
        out.append(loft(centres, [X] * 2, [Z] * 2, [half / view.scale] * 2, [0.012] * 2, 8, 6.0))
    return out


def cuffs(sheet, side):
    """The roll of the sleeve round the arm, and the turned down top of the boot."""
    view, dress_ = sheet.views["front"], sheet.markup["dress"]
    (x0, y0), (x1, y1) = dress_["sleeve"]
    a, b = (np.array([side * (x - view.axis) / view.scale, view.height(y), 0]) for x, y in ((x0, y0), (x1, y1)))
    along = (b - a) / np.linalg.norm(b - a)
    across = np.cross(along, Z)
    back, fore = sheet.depth("arm", (y0 + y1) / 2)
    mask = sheet.lanes["arm"][1]
    # across the arm in the picture, on his left side
    mx, my, dx, dy = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0
    length = np.hypot(dx, dy)
    nx, ny = dy / length, -dx / length
    wide = (ray(mask, mx, my, nx, ny) + ray(mask, mx, my, -nx, -ny)) / view.scale
    centres = [a + (b - a) * t + Z * (back + fore) / 2 for t in (0, 0.25, 0.75, 1)]
    grow = np.array([-0.008, 0.002, 0.002, -0.012])
    roll = loft(centres, [across] * 4, [Z] * 4, wide / 2 + grow, (fore - back) / 2 + grow, 10, 2.2)
    top, low = dress_["boot"]
    rows = [top, top + 4, low - 3, low]
    columns = np.where(sheet.lanes["leg"][1][top + 8])[0]
    left, right = columns.min(), columns.max() + 1
    middle, half = ((left + right) / 2 - view.axis) / view.scale, (right - left) / 2 / view.scale
    back, fore = sheet.depth("leg", top + 8)
    grow = np.array([-0.004, 0.008, 0.008, -0.004])
    centres = [np.array([side * middle, view.height(r), (back + fore) / 2]) for r in rows]
    boot = loft(centres, [X] * 4, [Z] * 4, half + grow, (fore - back) / 2 + grow, 10, 2.6)
    return [("arm", roll), ("leg", boot)]

