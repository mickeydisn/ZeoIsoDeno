"""A small orthographic rasterizer, for the measures and the judging sheets (no browser, no GPU)."""
import numpy as np


def turn(points, around, tilt=0.0):
    """Seen by a camera turned `around` degrees about the man and tilted down by `tilt`."""
    a, t = np.radians(around), np.radians(tilt)
    ry = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]])
    rx = np.array([[1, 0, 0], [0, np.cos(t), -np.sin(t)], [0, np.sin(t), np.cos(t)]])
    return points @ (rx @ ry).T


def raster(points, faces, values, width, height, scale, axis, floor):
    """values: one row per point (colour or normal), interpolated. Returns (mask, image)."""
    screen = np.stack([axis + points[:, 0] * scale, floor - points[:, 1] * scale, points[:, 2]], 1)
    depth = np.full((height, width), -1e9)
    out = np.zeros((height, width, values.shape[1]))
    for f in faces:
        p = screen[f]
        x0, y0 = np.floor(p[:, :2].min(0)).astype(int)
        x1, y1 = np.ceil(p[:, :2].max(0)).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, width - 1), min(y1, height - 1)
        if x1 < x0 or y1 < y0:
            continue
        (ax, ay), (bx, by), (cx, cy) = p[:, :2]
        area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(area) < 1e-9:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        u = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / area
        v = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / area
        w = 1 - u - v
        z = u * p[0, 2] + v * p[1, 2] + w * p[2, 2]
        hit = (u >= -1e-6) & (v >= -1e-6) & (w >= -1e-6) & (z > depth[y0:y1 + 1, x0:x1 + 1])
        depth[y0:y1 + 1, x0:x1 + 1][hit] = z[hit]
        colour = u[..., None] * values[f[0]] + v[..., None] * values[f[1]] + w[..., None] * values[f[2]]
        out[y0:y1 + 1, x0:x1 + 1][hit] = colour[hit]
    return depth > -1e8, out


def grey(points, faces, normals, around, tilt, pixels, box=(300, 420), ground=(126, 130, 134)):
    """The mesh in plain grey, soft light from up and left of the camera; `pixels` = height of the man."""
    big = 2
    width, height = box[0] * big, box[1] * big
    p, n = turn(points, around, tilt), turn(normals, around, tilt)
    scale = pixels * big / 1.83
    middle = (p[:, 1].max() + p[:, 1].min()) / 2
    mask, n = raster(p, faces, n, width, height, scale, width / 2, height / 2 + middle * scale)
    light = np.array([-0.45, 0.6, 0.66])
    n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
    shade = 52 + 150 * np.clip(n @ (light / np.linalg.norm(light)), 0, 1) + 28 * np.clip(n[..., 1], 0, 1)
    image = np.where(mask[..., None], shade[..., None] * np.ones(3), np.array(ground, float))
    return image.reshape(box[1], big, box[0], big, 3).mean((1, 3)).astype(np.uint8)
