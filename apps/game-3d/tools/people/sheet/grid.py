"""Every part of the man is a grid of points (rows along it, columns round it): faces, normals and UV come from that."""
import numpy as np

X, Y, Z = np.eye(3)


class Part:
    def __init__(self, name, rows, gaps=(), density=1.0, spare=False):
        """rows: (R, C, 3), the last column closing on the first. gaps: columns whose faces are left open (slits).
        density: texels a metre against the body's. spare: a variant, not drawn with the others (the closed fist)."""
        self.name, self.grid, self.density, self.spare = name, np.array(rows, float), density, spare
        self.gaps = gaps

    @property
    def points(self):
        return self.grid.reshape(-1, 3)

    def faces(self, light=False):
        """light: every other row and column, on the same points (the ends and the slits stay)."""
        rows, columns = self.grid.shape[:2]
        every = lambda count: sorted({*range(0, count, 2), 1, count - 2, count - 1}) if light and count > 5 else range(count)
        down, round_ = list(every(rows)), list(range(columns)) if self.gaps else list(every(columns))
        if light and not self.gaps and columns > 7:
            round_ = sorted({*range(0, columns, 2), columns - 1})
        p, out = self.points, []
        for i, following in zip(down, down[1:]):
            for k, next_ in zip(round_, round_[1:]):
                if k in self.gaps:
                    continue
                a, b, c, d = i * columns + k, i * columns + next_, following * columns + next_, following * columns + k
                for f in ((a, b, c), (a, c, d)):
                    if np.linalg.norm(np.cross(p[f[1]] - p[f[0]], p[f[2]] - p[f[0]])) > 1e-10:
                        out.append(f)
        out = np.array(out)
        t = p[out]
        face = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
        # outwards: away from the middle of its own row
        away = t.mean(1) - self.grid.mean(1)[out[:, 0] // columns]
        return out if np.einsum("ij,ij->i", face, away).sum() >= 0 else out[:, ::-1]

    def normals(self, faces):
        """Smooth, shared by points at the same place (seam, poles)."""
        p = self.points
        _, same = np.unique(np.round(p, 5), axis=0, return_inverse=True)
        same = same.reshape(-1)
        total = np.zeros((same.max() + 1, 3))
        t = p[faces]
        face = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
        for k in range(3):
            np.add.at(total, same[faces[:, k]], face)
        out = total[same]
        return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)


def superellipse(angles, power):
    """(sin, cos) of a rounded section, squarer above power 2."""
    s, c = np.sin(angles), np.cos(angles)
    return np.sign(s) * np.abs(s) ** (2 / power), np.sign(c) * np.abs(c) ** (2 / power)


def closed(rows):
    """Adds the two end rows collapsed on the middle of the first and last: the caps."""
    rows = np.array(rows, float)
    first, last = (np.broadcast_to(r.mean(0), r.shape) for r in (rows[0], rows[-1]))
    return np.concatenate([first[None], rows, last[None]])


def loft(centres, across, deep, a, b, sides, power=2.2, ripple=None):
    """Sections round centre i, half a[i] along across[i], half b[i] along deep[i]. ripple(i, angles) scales them."""
    angles = np.linspace(0, 2 * np.pi, sides + 1)
    u, v = superellipse(angles, power)
    rows = []
    for i, (c, ax, dp, ra, rb) in enumerate(zip(centres, across, deep, a, b)):
        k = 1 if ripple is None else ripple(i, angles)[:, None]
        rows.append(c + (np.outer(u * ra, ax) + np.outer(v * rb, dp)) * k)
    return closed(rows)


def tube(path, half, sides, deep=None, side=Z, power=2.0):
    """A round (or flat) rope along a path; `side` is roughly across it."""
    path = np.array(path, float)
    along = np.gradient(path, axis=0)
    along /= np.maximum(np.linalg.norm(along, axis=1, keepdims=True), 1e-9)
    across = np.cross(along, side)
    across /= np.maximum(np.linalg.norm(across, axis=1, keepdims=True), 1e-9)
    return loft(path, across, np.cross(along, across), half, half if deep is None else deep, sides, power)
