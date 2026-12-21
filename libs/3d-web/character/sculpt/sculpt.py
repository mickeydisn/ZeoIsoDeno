"""
Sculpts the realistic characters and writes them as TypeScript data (base64).

    python libs/3d-web/character/sculpt/sculpt.py [astronaut] [man] [woman]

Each character is a set of parts (suit, boots, helmet, head, fur...), every one
a signed distance field meshed by marching cubes, with a colour role, a material
and skin weights on the joints of the rigger's skeleton. Units: the rigger's (a
person is 21 high), y up, z forward, soles at y = 0. The bind pose is the
skeleton's rest with the arms lifted by ARM degrees.
Needs numpy, scipy, scikit-image. Every shape is made here, nothing is imported.
"""
import base64
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from scipy import ndimage
from scipy.interpolate import CubicSpline
from skimage import measure

from thin import thin

ARM = 32
OUT = os.path.dirname(os.path.abspath(__file__))
MATS = ["cloth", "fur", "skin", "metal", "leather", "hair", "eye", "bone"]  # the order of look/cloth.ts

# ---------- skeleton (rest) ----------
BASE = {
    "hips": (None, [0, 11.2, 0]),
    "waist": ("hips", [0, 1.0, 0]),
    "chest": ("waist", [0, 1.9, 0]),
    "neck": ("chest", [0, 3.3, -0.1]),
    "head": ("neck", [0, 0.95, 0.1]),
}
for s, L in ((-1, "L"), (1, "R")):
    BASE[f"clav{L}"] = ("chest", [s * 0.9, 2.2, 0])
    BASE[f"sh{L}"] = (f"clav{L}", [s * 1.6, 0, -0.05])
    BASE[f"el{L}"] = (f"sh{L}", [0, -3.75, 0])
    BASE[f"wr{L}"] = (f"el{L}", [0, -3.3, 0])
    BASE[f"hp{L}"] = ("hips", [s * 1.12, -0.6, 0])
    BASE[f"kn{L}"] = (f"hp{L}", [0, -4.9, 0])
    BASE[f"an{L}"] = (f"kn{L}", [0, -4.55, 0])
    BASE[f"toe{L}"] = (f"an{L}", [0, -0.7, 1.3])


def rotz(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


J, RJ = {}, {}
for n, (p, o) in BASE.items():
    R = RJ[p] if p else np.eye(3)
    J[n] = (J[p] if p else np.zeros(3)) + R @ np.array(o, float)
    RJ[n] = R @ rotz(np.radians(-ARM if n == "shL" else ARM if n == "shR" else 0))


def arm(n, v):
    """A point given in the frame of joint `n`."""
    return J[n] + RJ[n] @ np.array(v, float)


TIP = {
    "wrL": arm("wrL", [0, -2, 0]), "wrR": arm("wrR", [0, -2, 0]), "head": J["head"] + [0, 2.6, 0],
    "anL": J["anL"] + [0, -0.7, 1.4], "anR": J["anR"] + [0, -0.7, 1.4],
}
CHILD = {"hips": "waist", "waist": "chest", "chest": "neck", "neck": "head"}
for L in "LR":
    CHILD |= {f"clav{L}": f"sh{L}", f"sh{L}": f"el{L}", f"el{L}": f"wr{L}", f"hp{L}": f"kn{L}", f"kn{L}": f"an{L}"}
BONES = list(BASE)


def seg(n):
    return J[n], J[CHILD[n]] if n in CHILD else TIP.get(n, J[n] + [0, 0.1, 0])


# ---------- fields ----------
_rng = np.random.default_rng(5)
NOISE = ndimage.gaussian_filter(_rng.random((64, 64, 64)), 0.8, mode="wrap")
NOISE = (NOISE - NOISE.min()) / (NOISE.max() - NOISE.min())


def noise(p, f, o=0.0):
    """Smooth noise, about -1 to 1, `f` bumps per unit."""
    q = (p * f + o) % 64
    return ndimage.map_coordinates(NOISE, [q[..., 0], q[..., 1], q[..., 2]], order=1, mode="grid-wrap") * 2 - 1


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def ell(p, c, r):
    r = np.array(r, float)
    q = (p - np.array(c, float)) / r
    k0 = np.linalg.norm(q, axis=-1)
    k1 = np.linalg.norm(q / r, axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def cone(p, a, b, ra, rb):
    """A limb from a to b, radius ra to rb: its distance, the place along it, the way out from its axis."""
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    t = np.clip(((p - a) @ d) / max(d @ d, 1e-9), 0, 1)
    v = p - a - t[..., None] * d
    return np.linalg.norm(v, axis=-1) - (ra + (rb - ra) * t), t, v


def box(p, c, h, r, rot=None):
    """A box of half sides h, its edges rounded by r."""
    q = p - np.array(c, float)
    if rot is not None:
        q = q @ rot
    q = np.abs(q) - (np.array(h, float) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r


def curve(ctrl, n=16):
    c = np.array(ctrl, float)
    return CubicSpline(np.arange(len(c)), c)(np.linspace(0, len(c) - 1, n))


# ---------- meshing ----------
class Part:
    def __init__(self, name, role, mat, f, lo, hi, step, bones, soft=0.35, shade=None, role_of=None, detail=1.0, eps=None):
        self.detail, self.eps = detail, eps
        self.name, self.role, self.mat, self.f = name, role, mat, f
        self.lo, self.hi, self.step, self.bones = lo, hi, step, bones
        self.soft, self.shade, self.role_of = soft, shade, role_of


def surface(q):
    """The part's surface: its vertices and triangles, outwards."""
    lo, hi = np.array(q.lo, float), np.array(q.hi, float)
    n = np.ceil((hi - lo) / q.step).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * q.step for i in range(3)], indexing="ij"), -1)
    d = q.f(g)
    for ax in range(3):  # closed at the box's sides
        ix = [slice(None)] * 3
        ix[ax] = [0, -1]
        d[tuple(ix)] = np.maximum(d[tuple(ix)], 0.01)
    v, f, _, _ = measure.marching_cubes(d, 0, spacing=(q.step,) * 3)
    v = v + lo
    return v, orient(q, v, f)


def normals(q, v):
    e = q.eps or q.step * 0.5
    nrm = np.stack([q.f(v + np.eye(3)[i] * e) - q.f(v - np.eye(3)[i] * e) for i in range(3)], -1)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=-1, keepdims=True), 1e-9)
    return nrm


def orient(q, v, f):
    nrm = normals(q, v)
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    if (np.einsum("ij,ij->i", fn, nrm[f[:, 0]]) < 0).mean() > 0.5:
        f = f[:, ::-1]
    return f


def finish(name, k, triangles):
    """Part `k` of a character, thinned to `triangles`: what the workers do."""
    import people

    q = getattr(people, name)()[0][k]
    v, f = surface(q)
    v, f = thin(v, f, triangles)
    return v, orient(q, v, f), *attributes(q, v)


def count(name, k):
    import people

    return len(surface(getattr(people, name)()[0][k])[1])


def attributes(q, v):
    nrm = normals(q, v)
    # skin: the nearest bones, blended round the joints
    D = np.stack([cone(v, *seg(b), 0, 0)[0] for b in q.bones], -1)
    w = np.exp(-(D - D.min(-1, keepdims=True)) / q.soft)
    order = np.argsort(-w, axis=-1)[:, :4]
    miss = 4 - order.shape[1]
    W = np.pad(np.take_along_axis(w, order, -1), ((0, 0), (0, miss)))
    W[W < 0.03] = 0
    W /= W.sum(-1, keepdims=True)
    I = np.pad(np.array([BONES.index(b) for b in q.bones])[order], ((0, 0), (0, miss)))
    shade = np.clip(q.shade(v, nrm), 0, 1.9) if q.shade else np.ones(len(v))
    # hollows are darker: how far the free air is along the normal
    shade = shade * (0.62 + 0.38 * np.clip(q.f(v + nrm * 0.45) / 0.45, 0, 1))
    role = q.role_of(v, nrm) if q.role_of else np.zeros(len(v), int)
    return nrm, I, W, shade, role


def write(pool, name):
    import people

    parts, height, triangles = getattr(people, name)()
    # `triangles` in all, the parts with a bigger `detail` keep more
    ids = range(len(parts))
    n = np.array(list(pool.map(count, [name] * len(parts), ids)), float)
    want = n * np.array([q.detail for q in parts])
    want = np.minimum(n, want / want.sum() * triangles).astype(int).tolist()
    meshes = list(pool.map(finish, [name] * len(parts), ids, want))
    acc = {k: [] for k in "PNFIWSRM"}
    groups, roles, base, at = [], [], 0, 0
    for q, (v, f, n, i, w, s, r) in zip(parts, meshes):
        names = q.role if isinstance(q.role, list) else [q.role]
        for x in names:
            if x not in roles:
                roles.append(x)
        groups.append({"name": q.name, "start": at, "count": int(len(f) * 3)})
        at += int(len(f) * 3)
        ids = np.array([roles.index(x) for x in names])[r]
        for k, a in zip("PNFIWSRM", (v, n, f + base, i, w, s, ids, np.full(len(v), MATS.index(q.mat)))):
            acc[k].append(a)
        base += len(v)
        print(f"  {q.name:12} {len(v):6} vertices")
    P, N, F, I, W, S, R, M = (np.concatenate(acc[k]) for k in "PNFIWSRM")
    lo, hi = P.min(0), P.max(0)
    data = {
        "position": np.round((P - lo) / (hi - lo) * 65535).astype("<u2"),
        "normal": np.round(N * 127).astype("i1"),
        "index": F.astype("<u4"),
        "skinIndex": I.astype("u1"),
        "skinWeight": np.round(W * 255).astype("u1"),
        "shade": np.round(S * 128).clip(0, 255).astype("u1"),
        "role": R.astype("u1"),
        "material": M.astype("u1"),
    }
    meta = {
        "arm": ARM, "height": height, "vertices": len(P), "lo": lo.round(4).tolist(), "hi": hi.round(4).tolist(),
        "bones": BONES, "base": {k: v[1] for k, v in BASE.items()}, "roles": roles, "groups": groups,
    }
    path = f"{OUT}/{name}.data.ts"
    with open(path, "w", encoding="utf8", newline="\n") as o:
        o.write('// Made by sculpt.py: do not edit.\nimport type { SculptData } from "./load.ts";\n\n')
        o.write(f"export const {name.upper()}: SculptData = {{\n  meta: {json.dumps(meta)},\n")
        for k, a in data.items():
            o.write(f'  {k}: "{base64.b64encode(a.tobytes()).decode()}",\n')
        o.write("};\n")
    print(f"{name}: {len(P)} vertices, {len(F)} triangles, {os.path.getsize(path) // 1024} KB")


if __name__ == "__main__":
    with ProcessPoolExecutor(6) as pool:
        for n in sys.argv[1:] or ["astronaut", "man", "woman"]:
            write(pool, n)
