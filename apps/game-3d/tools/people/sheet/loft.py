"""Rounded sections joined into closed skins with smooth normals."""
import numpy as np

X, Y, Z = np.eye(3)


def superellipse(n, power):
    """n points of a section between -1 and 1: a circle at power 2, squarer above."""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    c, s = np.cos(a), np.sin(a)
    return np.stack([np.sign(c) * np.abs(c) ** (2 / power), np.sign(s) * np.abs(s) ** (2 / power)], 1)


def soften(values, rounds=1):
    """1-2-1 along the sections; the ends stay."""
    v = np.array(values, float)
    for _ in range(rounds):
        if len(v) > 2:
            v[1:-1] = (v[:-2] + 2 * v[1:-1] + v[2:]) / 4
    return v


def loft(centres, across, deep, a, b, sides, power=2.2):
    """A tube closed at both ends. Ring i: centre i, half a along across i, half b along deep i."""
    ring = superellipse(sides, power)
    points = []
    for c, u, v, ra, rb in zip(centres, across, deep, a, b):
        points.extend(c + np.outer(ring[:, 0] * ra, u) + np.outer(ring[:, 1] * rb, v))
    faces = []
    n = len(centres)
    for i in range(n - 1):
        for k in range(sides):
            p, q = i * sides + k, i * sides + (k + 1) % sides
            faces += [(p, q, q + sides), (p, q + sides, p + sides)]
    for end, first in ((0, 0), (n - 1, (n - 1) * sides)):
        points.append(np.array(centres[end], float))
        for k in range(sides):
            p, q = first + k, first + (k + 1) % sides
            faces.append((len(points) - 1, q, p) if end == 0 else (len(points) - 1, p, q))
    points, faces = np.array(points), np.array(faces)
    # outwards, whatever the direction the sections were given in
    t = points[faces]
    if np.einsum("ij,ij->i", t[:, 0], np.cross(t[:, 1], t[:, 2])).sum() < 0:
        faces = faces[:, ::-1]
    return points, faces


def normals(points, faces):
    t = points[faces]
    face = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    out = np.zeros_like(points)
    for k in range(3):
        np.add.at(out, faces[:, k], face)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)


def stations(first, last, step):
    return np.linspace(first, last, max(2, int(round((last - first) / step)) + 1))


def column(sheet, rows, half, zs, sides, power):
    """A centred vertical part from its rows, half widths and (back, front)."""
    view = sheet.views["front"]
    half, zs = soften(half), np.array(zs)
    back, fore = soften(zs[:, 0]), soften(zs[:, 1])
    centres = [np.array([0, view.height(r), (p + q) / 2]) for r, p, q in zip(rows, back, fore)]
    n = len(rows)
    return loft(centres, [X] * n, [Z] * n, half, (fore - back) / 2, sides, power)
