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


def laid(triangles, path, axis, sign, half, proud=0.009):
    """A flat strap over (x, y, z) points: its two edges and its middle each rest on what is under them."""
    along = np.gradient(path, axis=0)
    out = np.eye(3)[axis] * sign
    rows = []
    for p, d in zip(path, along):
        across = np.cross(out, d)
        across /= np.linalg.norm(across)
        line = []
        for share, lift in ((-1.12, 0.0), (-1, proud), (0, proud * 1.15), (1, proud), (1.12, 0.0)):
            q = p + across * share * half
            found = reach(triangles, q, axis, sign)
            q[axis] = (p[axis] if found is None else found) + sign * lift
            line.append(q)
        rows.append(line)
    return rows


def strap(views, markup, under):
    """`under`: triangles the strap rests on."""
    front, back, spec = views["front"], views["back"], markup["strap"]
    half = spec["width"] / 2 / front.scale

    def flat(view, sign, points):
        return resample([[sign * (x - view.axis) / view.scale, view.height(y), 0] for x, y in points], 0.045)

    fore, rear = flat(front, 1, spec["front"]), flat(back, -1, spec["back"])
    for path, sign in ((fore, 1), (rear, -1)):
        for p in path:
            found = reach(under, p, 2, sign)
            p[2] = 0 if found is None else found
    a, b = fore[0], rear[0]
    top = resample([a + (b - a) * t for t in np.linspace(0, 1, 6)], 0.04)
    for p in top:
        found = reach(under, p, 1, 1)
        p[1] = p[1] if found is None else found
    over = np.array(laid(under, top[::-1], 1, 1, half))
    # over the sleeve and the trunk, without steps
    for _ in range(3):
        over[1:-1, :, 1] = (over[:-2, :, 1] + 2 * over[1:-1, :, 1] + over[2:, :, 1]) / 4
    return [Part("strap", laid(under, fore, 2, 1, half), density=1.3), Part("strap", laid(under, rear, 2, -1, half), density=1.3),
            Part("strap", over, density=1.3)]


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
