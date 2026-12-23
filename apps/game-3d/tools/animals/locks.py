"""The big locks of a coat: a steady scatter of cells over the body, raised in their middle and hollow between, both
in the volume (a bumpy outline) and in the paint (so the locks still show from far)."""
import numpy as np


def cells(points, size):
    """For each point, -1 on the border of two locks to 1 in the middle of one."""
    q = points / size
    base = np.floor(q).astype(np.int64)
    best, second = np.full(len(points), 9.0), np.full(len(points), 9.0)
    for step in np.ndindex(3, 3, 3):
        cell = base + np.array(step) - 1
        h = (cell * np.array([73856093, 19349663, 83492791])).sum(1)
        # a steady place in each cell, mirrored left and right by nothing: the two flanks differ, as in a drawing
        jitter = np.stack([np.modf(np.abs(np.sin(h * 1e-6 + k) * 43758.5453))[0] for k in (1.3, 4.1, 7.7)], 1)
        d = np.linalg.norm(q - cell - jitter, axis=1)
        nearer = d < best
        second = np.where(nearer, best, np.minimum(second, d))
        best = np.minimum(best, d)
    return np.clip((second - best) * 3.2 - 0.6, -1, 1)


def bumped(part, spec):
    """Pushes the points of a part out in the middle of the locks and in between them (the two caps stay whole)."""
    grid = part.grid
    normals = part.normals(part.faces()).reshape(grid.shape)
    lift = cells(part.points, spec["size"]).reshape(grid.shape[:2])
    lift[:1], lift[-1:] = 0, 0
    # the last column closes on the first
    lift[:, -1] = lift[:, 0]
    part.grid = grid + normals * (lift * spec["depth"])[..., None]
