"""Arms and hands: sections read by hand on the pictures, as a sleeve hides where the arm is."""
import numpy as np
from grid import Part, Z, closed, loft, tube


def frame(view, side, stations):
    """Centres and in-plane normals (outwards) of [x, row, ..., z] stations of the front view."""
    s = np.array(stations, float)
    direction = np.gradient(s[:, :2], axis=0)
    direction /= np.linalg.norm(direction, axis=1, keepdims=True)
    centres = [np.array([side * (x - view.axis) / view.scale, view.height(y), z / view.scale]) for x, y, z in zip(s[:, 0], s[:, 1], s[:, -1])]
    normals = [np.array([side * dy, dx, 0]) for dx, dy in direction]
    return centres, normals


def sections(view, side, name, table, sides, ripple=None, power=2.1):
    """table: [x, row, half across, half deep, z]."""
    t = np.array(table, float)
    centres, normals = frame(view, side, table)
    return Part(name, loft(centres, normals, [Z] * len(t), t[:, 2] / view.scale, t[:, 3] / view.scale, sides, power, ripple), density=1.2)


# round a hand: (across the palm, proud of it): four fingers outside, a smooth palm inside
RING = [(-1, -0.1), (-0.94, 0.75), (-0.75, 1), (-0.5, 0.45), (-0.25, 1), (0, 0.45), (0.25, 1), (0.5, 0.45), (0.75, 1),
        (0.94, 0.75), (1, -0.1), (0.7, -0.9), (0, -1), (-0.7, -0.9), (-1, -0.1)]


def hand(view, side, name, table, thumb, spare=False):
    """A mitten bent along its path, fingers marked by grooves from the knuckles on; then the thumb.

    table: [x, row, half wide, half thick, grooves 0..1, z]; thumb: [x, row, radius, z]."""
    t = np.array(table, float)
    centres, normals = frame(view, side, table)
    rows = []
    for c, n, (_, _, wide, thick, groove, _) in zip(centres, normals, t):
        rows.append([c + Z * u * wide / view.scale + n * (v if v <= 0 else 1 - (1 - v) * max(groove, 0.25)) * thick / view.scale
                     for u, v in RING])
    out = [Part(name, closed(rows), density=1.4, spare=spare)]
    th = np.array(thumb, float)
    path = [np.array([side * (x - view.axis) / view.scale, view.height(y), z / view.scale]) for x, y, _, z in th]
    out.append(Part(name, tube(path, th[:, 2] / view.scale, 6, side=Z), density=1.4, spare=spare))
    return out


def arms(view, markup):
    arm = markup["arm"]
    out = []
    for side, mark in ((1, "l"), (-1, "r")):
        out.append(sections(view, side, f"sleeve_{mark}", arm["sleeve"], 12))
        out.append(sections(view, side, f"sleeve_{mark}", arm["roll"], 14, lambda i, a: 1 + 0.035 * np.sin(a * 3 + i), 2.2))
        out.append(sections(view, side, f"arm_{mark}", arm["bare"], 12))
        out += hand(view, side, f"hand_{mark}", arm["hand"], arm["thumb"])
        out += hand(view, side, f"fist_{mark}", arm["fist"], arm["fist_thumb"], spare=True)
    return out
