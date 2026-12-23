"""Which joints carry each point: up to four, smooth at the shoulder, elbow, hip, knee and ankle."""
import numpy as np


def places(markup, view):
    """Joint -> metres, both sides."""
    out = {}
    for name, (x, row, z) in markup["joints"].items():
        p = np.array([(x - view.axis) / view.scale, view.height(row), z / view.scale])
        out[name] = p
        if name.endswith("_l"):
            out[name[:-1] + "r"] = p * [-1, 1, 1]
    return out


def ramp(value, low, high):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def chain(value, steps, count):
    """steps: [(joint, from, blend)] along `value`; each takes over from the one before around `from`."""
    shares = {steps[0][0]: np.ones(count)}
    for joint, start, blend in steps[1:]:
        t = ramp(value, start - blend, start + blend)
        for other in shares:
            shares[other] = shares[other] * (1 - t)
        shares[joint] = shares.get(joint, 0) + t
    return shares


def along(points, path):
    """Distance along a polyline of the nearest place to each point."""
    best, at, done = np.full(len(points), 1e9), np.zeros(len(points)), 0.0
    for i, (a, b) in enumerate(zip(path[:-1], path[1:])):
        d, length = b - a, np.linalg.norm(b - a)
        t = (points - a) @ d / length ** 2
        t = np.clip(t, -1 if i == 0 else 0, 2 if i == len(path) - 2 else 1)
        gap = np.linalg.norm(points - a - np.outer(t, d), axis=1)
        closer = gap < best
        best[closer], at[closer] = gap[closer], done + t[closer] * length
        done += length
    return at


def trunk(p, joints):
    """The back bone by height, the shoulders going with the arms."""
    y, x, n = p[:, 1], p[:, 0], len(p)
    mid = lambda a, b: (joints[a][1] + joints[b][1]) / 2
    shares = chain(y, [("pelvis", 0, 0), ("spine_01", mid("pelvis", "spine_01") + 0.02, 0.06), ("spine_02", mid("spine_01", "spine_02"), 0.07),
                       ("spine_03", mid("spine_02", "spine_03"), 0.07), ("neck_01", joints["neck_01"][1] + 0.01, 0.04)], n)
    for side, sign in (("l", 1), ("r", -1)):
        shoulder = ramp(sign * x, 0.1, 0.27) * ramp(y, joints["spine_03"][1] - 0.08, joints["spine_03"][1] + 0.08)
        for other in shares:
            shares[other] = shares[other] * (1 - shoulder * 0.8)
        shares[f"clavicle_{side}"] = shoulder * 0.45
        shares[f"upperarm_{side}"] = shoulder * 0.35
    return shares


def weights(name, p, joints):
    """joint -> share of each point of the part `name`."""
    kind, side, n = name.split("_")[0], name[-1], len(p)
    one = lambda joint: {joint: np.ones(n)}
    if kind in ("head", "hair", "beard", "moustache", "ear"):
        return one("Head")
    if kind == "neck":
        return chain(p[:, 1], [("neck_01", 0, 0), ("Head", joints["Head"][1] - 0.04, 0.05)], n)
    if kind in ("torso", "belt", "strap", "buckle"):
        return trunk(p, joints)
    if kind == "skirt":
        shares = trunk(p, joints)
        low = ramp(joints["pelvis"][1] + 0.03 - p[:, 1], 0.0, 0.2) * 0.7
        left = ramp(p[:, 0], -0.07, 0.07)
        for other in shares:
            shares[other] = shares[other] * (1 - low)
        shares["thigh_l"], shares["thigh_r"] = low * left, low * (1 - left)
        return shares
    if kind in ("hand", "fist"):
        return one(f"hand_{side}")
    if kind in ("sleeve", "arm"):
        path = [joints[f"{j}_{side}"] for j in ("upperarm", "lowerarm", "hand")]
        upper, lower = np.linalg.norm(path[1] - path[0]), np.linalg.norm(path[2] - path[1])
        at = along(p, path)
        shares = chain(at, [("spine_03", -9, 0), (f"clavicle_{side}", -0.09, 0.05), (f"upperarm_{side}", 0.0, 0.08),
                            (f"lowerarm_{side}", upper, 0.06), (f"hand_{side}", upper + lower + 0.01, 0.03)], n)
        return shares
    if kind in ("breeches", "shin", "boot"):
        down = -p[:, 1]
        shares = chain(down, [("pelvis", -9, 0), (f"thigh_{side}", -joints[f"thigh_{side}"][1], 0.09),
                              (f"calf_{side}", -joints[f"calf_{side}"][1], 0.07), (f"foot_{side}", -joints[f"foot_{side}"][1] - 0.02, 0.04)], n)
        toe = ramp(p[:, 2], joints[f"ball_{side}"][2] - 0.03, joints[f"ball_{side}"][2] + 0.03) * ramp(down, -0.12, -0.08)
        for other in shares:
            shares[other] = shares[other] * (1 - toe)
        shares[f"ball_{side}"] = toe
        return shares
    return one("@tool")


def pack(shares, names, count):
    """Four joints a point, their shares as bytes adding up to 255."""
    table = np.zeros((count, len(names)))
    for joint, share in shares.items():
        table[:, names.index(joint)] += share
    order = np.argsort(-table, 1)[:, :4]
    value = np.take_along_axis(table, order, 1)
    value = np.round(value / value.sum(1, keepdims=True) * 255).astype(int)
    value[:, 0] += 255 - value.sum(1)
    order[value == 0] = 0
    return order.astype(np.uint8), value.astype(np.uint8)
