"""Trunk and legs: at each row of the markup the width read on the front view and the depth on the profiles."""
import numpy as np
from grid import Part, X, Z, closed, loft, superellipse
from pictures import polygon, span

POWER = 2.4


class Sheet:
    def __init__(self, views, markup):
        self.views, self.markup = views, markup
        front, left, right = views["front"], views["left"], views["right"]
        self.lanes = {}
        for name, lane in markup["lanes"].items():
            shape = front.mask.shape
            own = polygon(shape, lane["front"])
            mirrored = polygon(shape, [[2 * front.axis - x, y] for x, y in lane["front"]])
            side = polygon(shape, lane["left"])
            other = polygon(shape, [[right.axis + (left.axis - x), y] for x, y in lane["left"]])
            self.lanes[name] = (front.mask & (own | mirrored), front.mask & own, front.mask & mirrored,
                                left.mask & side, right.mask & other)

    def half(self, name, row):
        """Half width of a centred part, in metres."""
        s = span(self.lanes[name][0], row)
        return 0 if s is None else (s[1] - s[0]) / 2 / self.views["front"].scale

    def depth(self, name, row):
        """(back, front) of a part, in metres, from both profiles."""
        found = []
        for view, mask, sign in ((self.views["left"], self.lanes[name][3], -1), (self.views["right"], self.lanes[name][4], 1)):
            s = span(mask, row)
            if s:
                found.append(sorted(sign * (np.array(s) - view.axis) / view.scale))
        return np.mean(found, 0)

    def pair(self, name, row):
        """(inner, outer) distance from the middle of a part that comes in two, in metres."""
        view = self.views["front"]
        found = []
        for mask, flip in ((self.lanes[name][1], 1), (self.lanes[name][2], -1)):
            s = span(mask, row)
            if s:
                edges = sorted(flip * (np.array(s) - view.axis) / view.scale)
                found.append((max(edges[0], 0), edges[1]))
        return np.mean(found, 0)


def trunk(sheet, row):
    """(half width, back, front) of the tunic at a row."""
    back, fore = sheet.depth("torso", min(max(row, 190), 420))
    return sheet.half("torso", row), back, fore


def ring(sheet, row, sides, grow=0.0, angles=None):
    half, back, fore = trunk(sheet, row)
    u, v = superellipse(np.linspace(0, 2 * np.pi, sides + 1) if angles is None else angles, POWER)
    y = sheet.views["front"].height(row)
    return [[(half + grow) * a, y, (back + fore) / 2 + ((fore - back) / 2 + grow) * b] for a, b in zip(u, v)]


def torso(sheet):
    out = [Part("torso", closed([ring(sheet, r, 22) for r in sheet.markup["rows"]["torso"]]))]
    view = sheet.views["front"]
    # the skirt of the tunic, open below, slit on both sides: two columns part, wider towards the hem
    rows = []
    for row, gap, flare in sheet.markup["skirt"]:
        g = np.radians(gap)
        right = np.radians([0, 18, 36, 54, 72])
        angles = np.r_[right, np.pi / 2 - g, np.pi / 2 + g, np.pi - right[::-1], np.pi + right[1:], 1.5 * np.pi - g,
                       1.5 * np.pi + g, 2 * np.pi - right[::-1]]
        line = ring(sheet, min(row, 420), 0, flare / view.scale, angles)
        for p in line:
            p[1] = view.height(row)
        rows.append(line)
    out.append(Part("skirt", rows, gaps=(5, 16)))
    top, low = sheet.markup["rows"]["belt"]
    belt = [ring(sheet, r, 22, g / view.scale) for r, g in ((top, -1), (top + 2, 3), (low - 2, 3), (low, -1))]
    out.append(Part("belt", belt))
    neck = sheet.markup["neck"]
    centres = [np.array([0, view.height(r), (b + f) / 2 / view.scale]) for r, _, b, f in neck]
    n = len(neck)
    out.append(Part("neck", loft(centres, [X] * n, [Z] * n, [w / view.scale for _, w, _, _ in neck],
                                 [(f - b) / 2 / view.scale for _, _, b, f in neck], 12, 2.0), density=1.6))
    return out


def piece(sheet, side, name, rows, sides, power=2.4, grow=0.0, ripple=None):
    view = sheet.views["front"]
    centres, a, b = [], [], []
    for r in rows:
        inner, outer = sheet.pair("leg", min(max(r, 446), view.floor - 2))
        back, fore = sheet.depth("leg", min(max(r, 462), view.floor - 2))
        centres.append(np.array([side * (inner + outer) / 2, view.height(r), (back + fore) / 2]))
        a.append((outer - inner) / 2 + grow / view.scale)
        b.append((fore - back) / 2 + grow / view.scale)
    n = len(rows)
    return Part(name, loft(centres, [X] * n, [Z] * n, a, b, sides, power, ripple))


def legs(sheet):
    out, rows = [], sheet.markup["rows"]
    for side, mark in ((1, "l"), (-1, "r")):
        # loose breeches, folded where they are gathered under the knee
        gathers = lambda i, a: 1 + (0.09 * (np.abs(np.sin(a * 5)) - 0.6) if 4 <= i <= 7 else 0) * np.ones_like(a)
        out.append(piece(sheet, side, f"breeches_{mark}", rows["breeches"], 18, 2.3, 1.0, gathers))
        out.append(piece(sheet, side, f"shin_{mark}", rows["shin"], 12, 2.2, -1.0))
        out.append(piece(sheet, side, f"boot_{mark}", rows["boot"], 14, 2.7))
        out.append(piece(sheet, side, f"boot_{mark}", rows["cuff"], 14, 2.5, 3.0))
    return out
