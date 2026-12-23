"""The strap and the buckles, laid on the meshes under them: flat, resting on the cloth all along."""
import numpy as np
from grid import Part, X, Z, closed


def reach(triangles, p, axis, sign):
    """The farthest place along `axis` (towards sign) where the line through p meets the triangles, or None."""
    u, v = [k for k in range(3) if k != axis]
    a, b, c = triangles[:, 0], triangles[:, 1], triangles[:, 2]
    area = (b[:, v] - c[:, v]) * (a[:, u] - c[:, u]) + (c[:, u] - b[:, u]) * (a[:, v] - c[:, v])
    ok = np.abs(area) > 1e-12
    a, b, c, area = a[ok], b[ok], c[ok], area[ok]
    s = ((b[:, v] - c[:, v]) * (p[u] - c[:, u]) + (c[:, u] - b[:, u]) * (p[v] - c[:, v])) / area
    t = ((c[:, v] - a[:, v]) * (p[u] - c[:, u]) + (a[:, u] - c[:, u]) * (p[v] - c[:, v])) / area
    w = 1 - s - t
    hit = (s >= -1e-6) & (t >= -1e-6) & (w >= -1e-6)
    if not hit.any():
        return None
    at = s[hit] * a[hit, axis] + t[hit] * b[hit, axis] + w[hit] * c[hit, axis]
    return at.max() if sign > 0 else at.min()


def resample(path, step):
    path = np.array(path, float)
    lengths = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    at = np.linspace(0, lengths[-1], max(2, int(round(lengths[-1] / step)) + 1))
    return np.stack([np.interp(at, lengths, path[:, k]) for k in range(path.shape[1])], 1)


def surface(triangles):
    """Points spread on the triangles, with the normal of each."""
    mixes = [(a / 4, b / 4, 1 - (a + b) / 4) for a in range(5) for b in range(5 - a)]
    points = np.concatenate([triangles[:, 0] * a + triangles[:, 1] * b + triangles[:, 2] * c for a, b, c in mixes])
    normal = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
    return points, np.tile(normal, (len(mixes), 1))


def lifted(under, q, out, proud):
    """q raised along `out` until it stands `proud` of everything under it, near that line."""
    points, _ = under
    height = (points - q) @ out
    aside = np.linalg.norm(points - q - np.outer(height, out), axis=1)
    near = (aside < 0.022) & (height < 0.09) & (height > -0.09)
    if not near.any():
        return q
    return q + out * (height[near].max() + proud)


def strap(views, markup, under):
    """`under`: triangles the strap rests on. One band: up the chest, over the shoulder, down the back."""
    front, back, spec = views["front"], views["back"], markup["strap"]
    half = spec["width"] / 2 / front.scale
    under_points = surface(under)

    def flat(view, sign, points):
        path = resample([[sign * (x - view.axis) / view.scale, view.height(y), 0] for x, y in points], 0.04)
        for p in path:
            found = reach(under, p, 2, sign)
            p[2] = 0 if found is None else found
        return path

    fore, rear = flat(front, 1, spec["front"]), flat(back, -1, spec["back"])
    a, b = fore[0], rear[0]
    top = reach(under, (a + b) / 2, 1, 1)
    control = (a + b) / 2
    control[1] = 2 * (max(top or a[1], a[1]) + 0.012) - (a[1] + b[1]) / 2
    arc = [(1 - t) ** 2 * a + 2 * (1 - t) * t * control + t ** 2 * b for t in np.linspace(0, 1, 9)[1:-1]]
    path = np.array([*fore[::-1], *arc, *rear])
    # which way is out, turning from the chest to the back over the shoulder
    turn = np.r_[np.zeros(len(fore) - 1), np.linspace(0, np.pi, len(arc) + 2), np.full(len(rear) - 1, np.pi)]
    out = np.stack([np.zeros(len(path)), np.sin(turn), np.cos(turn)], 1)
    along = np.gradient(path, axis=0)
    rows = []
    for p, d, n in zip(path, along, out):
        across = np.cross(n, d)
        across /= max(np.linalg.norm(across), 1e-9)
        line = []
        for share, proud in ((-1.12, -0.002), (-1, 0.008), (0, 0.01), (1, 0.008), (1.12, -0.002)):
            line.append(lifted(under_points, p + across * share * half, n, proud))
        rows.append(line)
    rows = np.array(rows)
    # no step from one row to the next
    for _ in range(2):
        rows[1:-1] = (rows[:-2] + 2 * rows[1:-1] + rows[2:]) / 4
    return [Part("strap", rows, density=1.3)]


def buckles(view, markup, under):
    out = []
    for x, row, half, high in markup["buckles"]:
        centre = np.array([(x - view.axis) / view.scale, view.height(row), 0])
        z = reach(under, centre, 2, 1)
        w, h = half / view.scale, high / view.scale
        # a square frame proud of the strap, sunk in its middle
        rows = []
        for share, lift in ((1.0, 0.0), (0.95, 0.014), (0.6, 0.016), (0.5, 0.008)):
            corners = [(-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1)]
            rows.append([[centre[0] + cx * w * share, centre[1] + cy * h * share, z + lift] for cx, cy in corners])
        rows.append([[centre[0], centre[1], z + 0.008]] * 5)
        out.append(Part("buckle", rows, density=1.6))
    return out
