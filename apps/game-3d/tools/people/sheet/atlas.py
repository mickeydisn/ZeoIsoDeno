"""One rectangle of the texture for each grid: u round it, v along it, the head larger than the rest."""
import numpy as np

SIZE, GAP = 1024, 3


def coordinates(grid):
    """(rows, columns, 2) between 0 and 1, and the size in metres."""
    round_ = np.linalg.norm(np.diff(grid, axis=1), axis=2)
    long = np.linalg.norm(np.diff(grid, axis=0), axis=2)
    u = np.r_[0, np.cumsum(round_.mean(0))]
    v = np.r_[0, np.cumsum(long.mean(1))]
    width, height = np.percentile(round_.sum(1), 80), np.percentile(long.sum(0), 80)
    uv = np.stack(np.meshgrid(u / u[-1], v / v[-1]), 2)
    return uv, max(width, 0.02), max(height, 0.02)


def shelves(sizes):
    """Places (x, y) of rectangles put in rows, tallest first; None if they do not fit."""
    order = sorted(range(len(sizes)), key=lambda i: (-sizes[i][1], -sizes[i][0], i))
    out, x, y, high = [None] * len(sizes), 0, 0, 0
    for i in order:
        w, h = sizes[i]
        if x + w > SIZE:
            x, y, high = 0, y + high, 0
        if w > SIZE or y + h > SIZE:
            return None
        out[i] = (x, y)
        x, high = x + w, max(high, h)
    return out


def layout(parts):
    """[uv of each part, (rows * columns, 2), in texels of the atlas]."""
    made = [coordinates(p.grid) for p in parts]
    low, high = 50.0, 2000.0
    for _ in range(30):
        scale = (low + high) / 2
        sizes = [(int(w * p.density * scale) + 2 * GAP, int(h * p.density * scale) + 2 * GAP) for p, (_, w, h) in zip(parts, made)]
        low, high = (scale, high) if shelves(sizes) else (low, scale)
    sizes = [(int(w * p.density * low) + 2 * GAP, int(h * p.density * low) + 2 * GAP) for p, (_, w, h) in zip(parts, made)]
    out = []
    for (uv, _, _), (x, y), (w, h) in zip(made, shelves(sizes), sizes):
        out.append((np.array([x + GAP, y + GAP]) + uv * [w - 2 * GAP, h - 2 * GAP]).reshape(-1, 2))
    return out, low
