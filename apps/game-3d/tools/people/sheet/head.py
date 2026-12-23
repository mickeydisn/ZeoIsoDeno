"""The head: a skull with its face, the beard following the jaw and the hair in locks lying on the skull.

All numbers of the markup are pixels of the front view: x from the middle, rows of the picture, depth from the profile.
"""
import numpy as np
from grid import Part, X, Z, closed, loft, superellipse, tube

POWER = 2.3


def point(view, x, row, z):
    return np.array([x / view.scale, view.height(row), z / view.scale])


def bump(x, row, cx, cr, sx, sr):
    return np.exp(-((x - cx) / sx) ** 2 - ((row - cr) / sr) ** 2)


class Skull:
    def __init__(self, face):
        self.table = np.array(face["skull"], float)
        self.face = face

    def features(self, x, row):
        """Depth added in front, in pixels: brow, eye sockets and eyes, nose, cheeks, lip."""
        nose = np.array(self.face["nose"], float)
        a = np.abs(x)
        brow = 5.5 * bump(a, row, 12, 134, 11, 3.2) + 2.0 * bump(a, row, 22, 135, 8, 3.5)
        eyes = -8.0 * bump(a, row, 13, 141.5, 7.5, 4.2) + 3.4 * bump(a, row, 13, 142, 3.6, 2.4)
        cheek = 3.0 * bump(a, row, 19, 152, 8, 7) - 2.0 * bump(a, row, 17, 163, 7, 6)
        ridge = np.interp(row, nose[:, 0], nose[:, 1], 0, 0)
        width = np.interp(row, nose[:, 0], nose[:, 2])
        return brow + eyes + cheek + ridge * np.exp(-(x / width) ** 4) + 2.5 * bump(x, row, 0, 170, 9, 2.6)

    def at(self, angle, row, face=True):
        """(x, z) in pixels of the skin at an angle round the head (0 = the face) and a row."""
        half, back, fore = (np.interp(row, self.table[:, 0], self.table[:, k]) for k in (1, 2, 3))
        u, v = superellipse(angle, POWER)
        x, z = half * u, (back + fore) / 2 + (fore - back) / 2 * v
        if face:
            z = z + self.features(x, row) * np.clip(v, 0, 1)
        return x, z


def skull_part(view, skull):
    front = np.radians([0, 6, 13, 21, 31, 45, 64, 90, 118, 148, 180])
    angles = np.r_[-front[:0:-1], front]
    rows = [99, 104, 111, 119, 126, 130, 134, 138, 141.5, 145, 149, 153, 156.5, 160, 165, 170, 176, 183, 190, 195]
    grid = [[point(view, x, r, z) for x, z in zip(*skull.at(angles, r))] for r in rows]
    return Part("head", closed(grid), density=2.4)


def shell(view, skull, angles, top, low, shares, thick, shift=None):
    """A mass lying on the skull between two rows that depend on the angle, `thick(angle, share)` pixels proud of it."""
    centre = np.array([0.0, view.height(140), 8 / view.scale])
    grid = []
    for share in shares:
        line = []
        for angle in angles:
            a = abs(np.degrees(angle))
            row = np.interp(a, *zip(*top)) * (1 - share) + np.interp(a, *zip(*low)) * share
            if shift:
                row += shift(angle, share)
            x, z = skull.at(angle, row, face=False)
            p = point(view, x, row, z)
            n = p - centre
            n /= np.linalg.norm(n)
            line.append(p + n * thick(angle, share) / view.scale)
        grid.append(line)
    return np.array(grid)


def hair_part(view, skull, hair):
    angles = np.linspace(-np.pi, np.pi, 33)
    shares = [-0.02, 0.0, 0.12, 0.3, 0.5, 0.7, 0.86, 1.0]

    def lock(angle, share):
        # locks swept from the forehead to the side and back: deep grooves between them
        return np.abs(np.sin(angle * 4.0 + share * 2.6 * np.sign(angle))) ** 0.45

    def thick(angle, share):
        if share < 0:
            return -2.0
        base = np.interp(share, [0, 0.12, 0.5, 1], [0.8, 5.5, 8.5, 7.5])
        quiff = 6.0 * np.exp(-((angle - 0.25) / 0.7) ** 2 - ((share - 0.45) / 0.3) ** 2)
        return (base + quiff) * (0.55 + 0.55 * lock(angle, share))

    def shift(angle, share):
        # pointed ends along the hairline
        return -6.0 * (1 - lock(angle, 0)) * max(0, 1 - share * 4)

    grid = shell(view, skull, angles, hair["line"], [(0, 99), (180, 99)], shares, thick, shift)
    # the crown closes on the top of the skull
    apex = point(view, 0, hair["apex"][0], hair["apex"][1])
    last = grid[-1]
    crown = [last + (apex - last) * t for t in (0.45, 0.8, 1.0)]
    return Part("hair", np.concatenate([grid, crown]), density=2.0)


def beard_part(view, skull, beard):
    angles = np.radians([-96, -76, -58, -44, -31, -20, -10, 0, 10, 20, 31, 44, 58, 76, 96])
    shares = [-0.02, 0.0, 0.2, 0.45, 0.72, 0.92, 1.0]

    def thick(angle, share):
        a = min(abs(np.degrees(angle)) / 96, 1)
        if share < 0:
            return -2.0
        deep = np.interp(share, [0, 0.2, 0.45, 0.72, 0.92, 1], [1.0, 7, 11, 14, 11, 1])
        strands = 0.82 + 0.2 * np.abs(np.sin(angle * 7.5)) ** 0.5
        return deep * (1 - 0.68 * a ** 2) * strands

    return Part("beard", shell(view, skull, angles, beard["top"], beard["low"], shares, thick), density=2.0)


def head(view, markup):
    face = markup["face"]
    skull = Skull(face)
    parts = [skull_part(view, skull), hair_part(view, skull, face["hair"]), beard_part(view, skull, face["beard"])]
    moustache = np.array(face["moustache"], float)
    for side in (-1, 1):
        path = [point(view, side * x, row, z) for x, row, z, _ in moustache]
        parts.append(Part("moustache", tube(path, moustache[:, 3] / view.scale, 6, moustache[:, 3] * 0.8 / view.scale, side=Z), density=2.0))
        # the ear: a flat disc and its rim
        x, z = side * face["ear"]["x"], face["ear"]["z"]
        rows = [141, 145, 151, 157, 162]
        wide, deep = np.array([2, 4, 4.5, 3.5, 1.5]), np.array([4, 9, 9.5, 7, 3])
        centres = [point(view, x, r, z) for r in rows]
        parts.append(Part("ear", loft(centres, [X] * 5, [Z] * 5, wide / view.scale, deep / view.scale, 8, 2.0), density=1.6))
        arc = np.radians(np.linspace(40, 320, 6))
        path = [point(view, x + side * 4, 151 - 8.5 * np.cos(a), z + 7 * np.sin(a)) for a in arc]
        parts.append(Part("ear", tube(path, np.array([1.2, 2, 2.3, 2.3, 2, 1.2]) / view.scale, 5, side=X), density=1.6))
    return parts
