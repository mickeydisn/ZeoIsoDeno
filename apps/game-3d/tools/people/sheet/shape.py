"""The man, part by part: at each height the width read on the front view and the depth on the profiles."""
import numpy as np
from loft import X, Z, column, loft, soften, stations
from pictures import polygon, ray, span
from details import cuffs, dress
from head import head


class Sheet:
    def __init__(self, views, markup):
        self.views, self.markup = views, markup
        front, left = views["front"], views["left"]
        self.lanes = {}
        for name, lane in markup["lanes"].items():
            shape = front.mask.shape
            own = polygon(shape, lane["front"])
            mirrored = polygon(shape, [[2 * front.axis - x, y] for x, y in lane["front"]])
            side = polygon(shape, lane["left"])
            right = views["right"]
            other = polygon(shape, [[right.axis + (left.axis - x), y] for x, y in lane["left"]])
            self.lanes[name] = (front.mask & (own | mirrored), front.mask & own, front.mask & mirrored,
                                left.mask & side, right.mask & other)

    def half(self, name, row):
        """Half width of a centred part (metres): the mean of its two sides."""
        s = span(self.lanes[name][0], row)
        return 0 if s is None else (s[1] - s[0]) / 2 / self.views["front"].scale

    def depth(self, name, row):
        """(back, front) of a part, in metres, from both profiles."""
        found = []
        for view, mask, sign in ((self.views["left"], self.lanes[name][3], -1), (self.views["right"], self.lanes[name][4], 1)):
            s = span(mask, row)
            if s:
                z = sorted(sign * (np.array(s) - view.axis) / view.scale)
                found.append(z)
        return np.mean(found, 0) if found else None


def torso(sheet):
    rows = stations(184, 430, 8.5)
    half = [sheet.half("torso", r) for r in rows]
    zs = [sheet.depth("torso", min(max(r, 190), 420)) for r in rows]
    return column(sheet, rows, np.array(half) + 1.0 / sheet.views["front"].scale, zs, 16, 2.4)


def neck(sheet):
    view = sheet.views["front"]
    rows = [158, 172, 186, 200, 214]
    return column(sheet, rows, np.array([22, 25, 28, 33, 36]) / view.scale,
                  [np.array(p) / view.scale for p in ((-8, 18), (-12, 22), (-15, 22), (-22, 24), (-26, 24))], 14, 2.0)


def resample(points, step):
    """Points every `step` pixels along a polyline, with the direction there."""
    points = np.array(points, float)
    lengths = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    at = stations(0, lengths[-1], step)
    out = np.stack([np.interp(at, lengths, points[:, k]) for k in (0, 1)], 1)
    direction = np.gradient(out, axis=0)
    return out, direction / np.linalg.norm(direction, axis=1, keepdims=True)


def limb(sheet, side, bones, depth_of, step, sides, power, lane="arm", widest=60):
    """A part along a tilted axis of the front view: widths across the axis, on both sides of the man at once."""
    view = sheet.views["front"]
    _, own, mirrored, _, _ = sheet.lanes[lane]
    path, direction = resample(bones, step)
    centres, across, a, z = [], [], [], []
    for (x, y), (dx, dy) in zip(path, direction):
        nx, ny = dy, -dx
        found = []
        for mask, flip in ((own, 1), (mirrored, -1)):
            px = x if flip > 0 else 2 * view.axis - x
            out, inner = ray(mask, px, y, nx * flip, ny), ray(mask, px, y, -nx * flip, -ny)
            if out + inner > 0:
                found.append((out, inner))
        out, inner = np.minimum(np.mean(found, 0), widest) if found else (3, 3)
        shift = (out - inner) / 2
        cx, cy = x + nx * shift, y + ny * shift
        centres.append(np.array([side * (cx - view.axis) / view.scale, view.height(cy), 0]))
        across.append(np.array([side * nx, -ny, 0]))
        a.append(((out + inner) / 2 + 1.5) / view.scale)
        z.append(depth_of(cy, (out + inner) / 2 / view.scale))
    a, z = soften(a), np.array(z)
    centre_z, b = soften(z[:, 0], 2), soften(z[:, 1])
    for c, value in zip(centres, centre_z):
        c[2] = value
    return loft(centres, across, [Z] * len(a), a, b, sides, power)


def arm(sheet, side):
    bones, view = sheet.markup["bones"], sheet.views["front"]

    def depth(row, _):
        back, fore = sheet.depth("arm", min(max(row, 222), 448))
        return ((back + fore) / 2, (fore - back) / 2)

    parts = [limb(sheet, side, bones["arm"], depth, 11, 12, 2.1)]
    # four fingers side by side from the front of the hand to its back, then the thumb
    for k, (shift, length) in enumerate(((0.036, 0.9), (0.012, 1.0), (-0.012, 0.97), (-0.036, 0.82))):
        path = np.array(bones["fingers"], float)
        path = path[0] + (path - path[0]) * length
        z, _ = depth(min(path[1][1], 448), 0)
        parts.append(limb(sheet, side, path, lambda row, a, z=z + shift: (z, 0.013), 11, 5, 2.2, widest=9))
    z, deep = depth(sheet.markup["bones"]["thumb"][0][1], 0)
    parts.append(limb(sheet, side, bones["thumb"], lambda row, a: (z + deep * 0.75, a), 7, 8, 2.0, widest=8))
    return parts


def leg(sheet, side):
    view = sheet.views["front"]
    _, own, mirrored, _, _ = sheet.lanes["leg"]
    # the thigh starts inside the tunic; the soles end flat
    rows = np.r_[[398, 418], stations(438, view.floor - 1, 9)]
    half, middle, zs = [], [], []
    for r in rows:
        r2 = max(r, 446)
        found = []
        for mask, flip in ((own, 1), (mirrored, -1)):
            s = span(mask, r2)
            if s:
                edges = sorted(flip * (np.array(s) - view.axis))
                found.append((max(edges[0], 0), edges[1]))
        low, high = np.mean(found, 0)
        half.append((high - low) / 2 / view.scale)
        middle.append((high + low) / 2 / view.scale)
        zs.append(sheet.depth("leg", max(r, 455)))
    half, zs = np.array(half), np.array(zs)
    middle = np.array(middle)
    back, fore = zs[:, 0], zs[:, 1]
    centres = [np.array([side * m, view.height(r), (p + q) / 2]) for r, m, p, q in zip(rows, middle, back, fore)]
    n = len(rows)
    return loft(centres, [X] * n, [Z] * n, half, (fore - back) / 2, 12, 2.6)


def man(sheet):
    """[(part, points, faces)] in metres."""
    out = [("torso", *torso(sheet)), ("neck", *neck(sheet))]
    out += [("head", *p) for p in head(sheet)]
    out += [("torso", *p) for p in dress(sheet)]
    for side, mark in ((1, "l"), (-1, "r")):
        out += [(f"arm_{mark}", *p) for p in arm(sheet, side)]
        out.append((f"leg_{mark}", *leg(sheet, side)))
        out += [(f"{kind}_{mark}", *p) for kind, p in cuffs(sheet, side)]
    return out
