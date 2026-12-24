"""The characters: their parts (see sculpt.py)."""
import numpy as np

from sculpt import J, RJ, Part, arm, box, cone, curve, ell, noise, smax, smin

LEGS = [f"{b}{L}" for L in "LR" for b in ("hp", "kn", "an")]
ARMS = [f"{b}{L}" for L in "LR" for b in ("clav", "sh", "el", "wr")]
TORSO = ["hips", "waist", "chest", "neck"]


def ab(p):
    """Both sides at once: x made positive."""
    return np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1)


def muscle(p, joint, at, r):
    """An ellipsoid that lies along the limb of `joint`."""
    return ell((p - J[joint]) @ RJ[joint], at, r)


def grime(k):
    """Uneven wear, and dirt towards the ground."""
    return lambda v, n: 1 + 0.1 * noise(v, 0.8) + 0.08 * noise(v, 3.1) - k * np.clip(1 - v[:, 1] / 5, 0, 1)


# ---------- head ----------
EX, EY, EZ = 0.43, 19.93, 0.96  # the eyes


def skull(p, woman=False):
    m = ab(p)
    jaw = 0.88 if woman else 1.0
    d = ell(p, [0, 20.25, -0.12], [1.08, 1.12, 1.32])  # cranium
    d = smin(d, ell(p, [0, 19.45, 0.32], [0.86, 1.12, 0.92]), 0.35)  # face
    d = smin(d, cone(m, [0.72 * jaw, 19.1, 0.05], [0.24 * jaw, 18.52, 0.95], 0.26, 0.25)[0], 0.38)
    d = smin(d, ell(p, [0, 18.5, 0.98], [0.33 * jaw, 0.24, 0.26]), 0.2)  # chin
    d = smin(d, ell(m, [0.58, 19.5, 0.82], [0.3, 0.24, 0.3]), 0.3)  # cheekbones
    d = smin(d, cone(m, [0.1, 20.27, 1.14], [0.66, 20.26, 0.88], 0.13 if woman else 0.17, 0.12)[0], 0.18)  # brow
    d = smax(d, -ell(m, [EX, EY, EZ + 0.32], [0.3, 0.2, 0.3]), 0.16)  # eye sockets
    n = cone(p, [0, 20.05, 1.14], [0, 19.42, 1.5], 0.09, 0.135)[0]  # nose
    n = smin(n, ell(m, [0.13, 19.36, 1.33], [0.12, 0.1, 0.14]), 0.09)
    d = smin(d, n, 0.13)
    d = smax(d, -ell(m, [0.09, 19.25, 1.4], [0.05, 0.05, 0.07]), 0.04)
    d = smin(d, ell(p, [0, 18.98, 1.12], [0.4, 0.26, 0.2]), 0.2)  # the mouth's mound, then the lips
    d = smin(d, cone(m, [0, 19.05, 1.29], [0.3, 19.0, 1.14], 0.065, 0.03)[0], 0.05)
    d = smin(d, cone(m, [0, 18.9, 1.27], [0.27, 18.96, 1.14], 0.08, 0.03)[0], 0.05)
    d = smax(d, -cone(m, [0, 18.98, 1.38], [0.33, 18.98, 1.2], 0.022, 0.018)[0], 0.03)
    e = ell(m, [1.08, 19.7, -0.08], [0.13, 0.36, 0.24])  # ears
    e = smax(e, -ell(m, [1.2, 19.72, 0.0], [0.08, 0.22, 0.13]), 0.06)
    d = smin(d, e, 0.08)
    lid = np.linalg.norm(m - [EX, EY, EZ], axis=-1) - 0.262  # eyelids, open on the eye
    slit = np.abs(m[..., 1] - EY) - 0.082 + 0.3 * np.maximum(0, np.abs(m[..., 0] - EX) - 0.04)
    lid = smax(lid, -np.maximum(slit * 0.8, -(m[..., 2] - EZ)), 0.02)
    d = smin(d, lid, 0.05)
    a, b = (0.6, 0.55) if woman else (0.72, 0.66)
    return smin(d, cone(p, [0, 16.8, -0.35], [0, 18.9, -0.2], a, b)[0], 0.3)


def skin_shade(v, n):
    m = np.abs(v[:, 0])
    eyes = np.exp(-(((m - EX) / 0.38) ** 2 + ((v[:, 1] - EY + 0.05) / 0.24) ** 2)) * (v[:, 2] > 0.6)
    return (1 + 0.05 * noise(v, 5)) * (1 - 0.2 * eyes)


def face_role(v, n):
    """0 skin, 1 lips, 2 eyebrows."""
    m = np.abs(v[:, 0])
    r = np.zeros(len(v), int)
    r[((m / 0.34) ** 2 + ((v[:, 1] - 18.975) / 0.125) ** 2 < 1) & (v[:, 2] > 1.1)] = 1
    y = 20.3 + 0.1 * np.sin(np.clip((m - 0.12) / 0.62, 0, 1) * np.pi * 0.8) - 0.06 * (m > 0.6)
    thick = 0.075 - 0.04 * np.clip((m - 0.4) / 0.4, 0, 1)
    r[(m > 0.13) & (m < 0.76) & (np.abs(v[:, 1] - y) < thick) & (v[:, 2] > 0.5)] = 2
    return r


def eyes_part():
    def f(p):
        return np.linalg.norm(ab(p) - [EX, EY, EZ], axis=-1) - 0.24

    def role(v, n):
        d = np.hypot(np.abs(v[:, 0]) - EX, v[:, 1] - EY)
        return np.where((d < 0.055) & (v[:, 2] > EZ), 2, np.where((d < 0.118) & (v[:, 2] > EZ), 1, 0))

    lo, hi = [-0.8, EY - 0.35, EZ - 0.35], [0.8, EY + 0.35, EZ + 0.35]
    return Part("eyes", ["white", "iris", "pupil"], "eye", f, lo, hi, 0.035, ["head"], role_of=role, detail=0.6)


def head_part(woman=False):
    return Part("head", ["skin", "lips", "hair"], "skin", lambda p: skull(p, woman), [-1.5, 16.9, -1.8],
                [1.5, 21.6, 1.9], 0.065, ["head", "neck", "chest"], 0.3, skin_shade, face_role, detail=1.5)


# ---------- hands ----------
def hand(p, puff=0.0, wrist=0.0):
    """The right hand, in its wrist's frame: fingers towards -y, the palm looks at the thigh."""
    q = (p - J["wrR"]) @ RJ["wrR"]
    d = box(q, [0, -0.62, 0.02], [0.2 + puff, 0.52, 0.46 + puff], 0.17 + puff * 0.8)
    d = smin(d, cone(q, [0, 0.35, 0], [0, -0.3, 0], 0.3 + puff + wrist, 0.3 + puff)[0], 0.2)
    for z, L in ((0.36, 0.78), (0.13, 0.9), (-0.1, 0.84), (-0.32, 0.66)):
        a = np.array([0, -1.06, z])
        b = a + [-0.1, -L * 0.52, 0.0]
        c = b + [-0.24, -L * 0.42, -0.01]
        f = np.minimum(cone(q, a, b, 0.115 + puff * 0.75, 0.105 + puff * 0.7)[0],
                       cone(q, b, c, 0.105 + puff * 0.7, 0.085 + puff * 0.65)[0])
        d = smin(d, f, 0.07)
    t = np.minimum(cone(q, [0, -0.35, 0.36], [-0.12, -0.78, 0.66], 0.15 + puff, 0.12 + puff * 0.8)[0],
                   cone(q, [-0.12, -0.78, 0.66], [-0.22, -1.12, 0.66], 0.12 + puff * 0.8, 0.1 + puff * 0.7)[0])
    return smin(d, t, 0.12)


def hands_part(name, role, mat, puff, step, wrist=0.0):
    a = np.stack([J["wrR"], arm("wrR", [0.9, -2.9, 1]), arm("wrR", [-1.0, -2.6, -1]), arm("wrR", [0.6, 0.6, 0.8]),
                  arm("wrR", [-0.8, 0.6, -0.8])])
    lo, hi = a.min(0) - 0.35, a.max(0) + 0.35

    def f(p):
        return hand(ab(p), puff, wrist)

    return [Part(name + "R", role, mat, f, lo, hi, step, ["elR", "wrR"], 0.25),
            Part(name + "L", role, mat, f, [-hi[0], lo[1], lo[2]], [-lo[0], hi[1], hi[2]], step, ["elL", "wrL"], 0.25)]


# ---------- the astronaut ----------
def pleats(t, v, n, p, a, seed):
    """Folds of a thick cloth round a limb: creases that wander, deeper near its ends."""
    th = np.arctan2(v[..., 0], v[..., 2])
    ph = t * n * np.pi + 0.9 * np.sin(th + seed) + 1.3 * noise(p, 0.9, seed * 3.1)
    deep = 0.35 + 0.9 * np.exp(-((t - 1) / 0.2) ** 2) + 0.6 * np.exp(-(t / 0.16) ** 2)
    return a * deep * (np.abs(np.sin(ph)) ** 0.7 - 0.62)


def suit(p):
    q = ab(p)
    d = ell(p, [0, 11.0, 0.0], [1.85, 1.55, 1.38])
    d = smin(d, ell(p, [0, 12.9, 0.02], [1.68, 1.7, 1.26]), 0.6)
    d = smin(d, ell(p, [0, 15.1, 0.0], [2.05, 2.05, 1.45]), 0.6)
    d = smin(d, cone(q, [0.4, 16.7, -0.05], [2.4, 16.15, -0.05], 0.95, 0.86)[0], 0.6)
    d = smin(d, cone(p, [0, 16.8, -0.05], [0, 18.0, 0.0], 1.0, 0.95)[0], 0.4)
    # the belt squeezes the cloth, which blouses over it
    y = p[..., 1]
    d = d + 0.16 * np.exp(-((y - 12.0) / 0.28) ** 2) - 0.12 * np.exp(-((y - 12.75) / 0.45) ** 2)
    d = d - 0.05 * np.abs(np.sin(y * 1.9 + 1.6 * noise(p, 0.7) + 0.8 * q[..., 0])) ** 0.8
    a, t, v = cone(q, J["hpR"] + [0.05, 0.3, 0], J["knR"], 1.22, 0.86)
    a = a - pleats(t, v, 7, p, 0.1, 1.0)
    b, t, v = cone(q, J["knR"], J["anR"] + [0, 0.8, 0], 0.9, 0.82)
    b = b - pleats(t, v, 6, p, 0.1, 2.0) - 0.1 * np.exp(-((t - 0.88) / 0.12) ** 2)
    d = smin(d, smin(a, b, 0.25), 0.4)
    a, t, v = cone(q, J["shR"], J["elR"], 0.86, 0.7)
    a = a - pleats(t, v, 7, p, 0.085, 3.0)
    b, t, v = cone(q, J["elR"], J["wrR"], 0.72, 0.56)
    b = b - pleats(t, v, 6, p, 0.075, 4.0)
    return smin(d, smin(a, b, 0.2), 0.45)


FOOT = np.array([J["anR"][0], 0, J["anR"][2]])


def boots(p):
    q, c = ab(p), FOOT
    d = cone(q, c + [0, 1.2, -0.05], c + [0, 3.1, -0.08], 0.78, 0.95)[0]
    d = smin(d, ell(q, c + [0, 0.78, 0.55], [0.72, 0.62, 1.3]), 0.35)
    d = smin(d, ell(q, c + [0, 0.62, 1.35], [0.7, 0.5, 0.75]), 0.25)
    d = smin(d, ell(q, c + [0, 0.7, -0.5], [0.66, 0.6, 0.62]), 0.25)
    d = d - 0.035 * np.abs(np.sin(q[..., 1] * 4 + 2 * noise(p, 1.1))) * (q[..., 1] > 1.0)
    d = smax(d, 0.3 - p[..., 1], 0.05)
    return smax(d, p[..., 1] - 3.25, 0.12)


def soles(p):
    q, c = ab(p) * [1, 0, 1], FOOT
    d = smin(ell(q, c + [0.02, 0, 1.1], [0.78, 1, 1.08]), ell(q, c + [0, 0, -0.35], [0.7, 1, 0.8]), 0.5)
    d = smax(d, np.abs(p[..., 1] - 0.2) - 0.2, 0.05)
    tread = np.maximum(np.abs((p[..., 2] * 2.6) % 1 - 0.5) / 2.6 - 0.06, p[..., 1] - 0.13)
    return smax(d, -tread, 0.03)


HC = np.array([0, 19.85, 0.08])  # the helmet's middle


def window(p):
    return ell(p, HC + [0, -0.05, 1.85], [1.36, 1.3, 1.72])


def shell(p):
    d = np.abs(ell(p, HC, [1.84, 1.9, 1.92]) + 0.07) - 0.07
    d = smax(d, -window(p), 0.05)
    d = smax(d, 18.05 - p[..., 1], 0.05)
    seam = np.abs(np.abs(p[..., 0]) - 0.62)
    return d + 0.03 * np.exp(-(seam / 0.045) ** 2)


def frame(p):
    d = smax(np.abs(ell(p, HC, [1.86, 1.92, 1.94])) - 0.11, np.abs(window(p)) - 0.12, 0.08)
    x = np.abs(p[..., 0])
    for at, r in ((1.8, 0.58), (1.97, 0.38)):  # the earpieces
        e = np.maximum(np.hypot(p[..., 1] - 19.75, p[..., 2] + 0.2) - r, np.abs(x - at) - 0.13)
        d = np.minimum(d, e - 0.03)
    return d


def visor(p):
    return np.maximum(ell(p, HC + [0, 0, 0.02], [1.8, 1.86, 1.99]), window(p) - 0.04)


def collar(y, R, r):
    return lambda p: np.hypot(np.hypot(p[..., 0], p[..., 2] - 0.02) - R, p[..., 1] - y) - r


def pack(p):
    d = box(p, [0, 15.0, -2.3], [1.62, 2.35, 0.82], 0.62)
    return d - 0.05 * noise(p, 1.3) - 0.03 * np.abs(np.sin(p[..., 1] * 2.2 + 2 * noise(p, 0.8)))


def flap(p):
    d = box(p, [0, 16.55, -2.38], [1.72, 0.95, 0.98], 0.6)
    d = smin(d, box(p, [0, 15.75, -3.18], [1.45, 0.75, 0.2], 0.15), 0.25)
    d = np.minimum(d, box(p, [0, 13.6, -3.2], [1.2, 0.72, 0.42], 0.3))
    d = np.minimum(d, box(p, [0, 14.2, -3.28], [1.28, 0.26, 0.46], 0.16))
    return d - 0.035 * noise(p, 1.7)


def metal(p):
    q = ab(p)
    d = cone(q, [1.95, 13.7, -2.35], [1.95, 15.1, -2.35], 0.36, 0.36)[0]  # bottles
    d = np.minimum(d, cone(q, [1.95, 15.3, -2.35], [1.95, 15.75, -2.35], 0.12, 0.12)[0])
    d = np.minimum(d, box(q, [1.95, 15.72, -2.35], [0.24, 0.08, 0.12], 0.05))
    d = np.minimum(d, box(p, [0, 15.35, 1.62], [0.98, 0.62, 0.3], 0.12))  # the box on the chest
    d = np.minimum(d, box(q, [0.62, 16.1, 1.55], [0.2, 0.16, 0.2], 0.06))
    d = np.minimum(d, box(q, [0.72, 15.55, -3.42], [0.17, 0.2, 0.06], 0.04))  # buckles
    return np.minimum(d, box(p, [0, 12.05, 1.36], [0.42, 0.32, 0.1], 0.06))


def knobs(p):
    d = np.maximum(np.hypot(p[..., 0] + 0.5, p[..., 1] - 15.25) - 0.19, np.abs(p[..., 2] - 1.95) - 0.1) - 0.02
    d = np.minimum(d, box(p, [0.4, 15.55, 1.93], [0.3, 0.06, 0.05], 0.03))
    return np.minimum(d, box(p, [0.4, 15.25, 1.93], [0.3, 0.12, 0.04], 0.03))


HOSE = curve([[0.55, 14.75, 1.62], [0.95, 13.95, 1.72], [1.75, 13.85, 1.25], [2.05, 14.4, 0.2], [1.75, 14.9, -1.3]], 26)


def hoses(p):
    q = ab(p)
    d = np.full(p.shape[:-1], 1e9)
    along = np.zeros(p.shape[:-1])
    for i, (a, b) in enumerate(zip(HOSE[:-1], HOSE[1:])):
        e, t, _ = cone(q, a, b, 0.17, 0.17)
        along = np.where(e < d, i + t, along)
        d = np.minimum(d, e)
    return d - 0.035 * np.sin(along * 5.5)


def leather(p):
    q, y = ab(p), p[..., 1]
    body = suit(p)
    strap = np.maximum(np.abs(q[..., 0] - 1.18 + 0.048 * (16 - y)) - 0.24, 13.6 - y)
    d = smax(body - 0.12, np.maximum(strap, -(p[..., 2] + 1.6)), 0.05)
    d = np.minimum(d, smax(body - 0.2, np.abs(y - 12.02) - 0.27, 0.05))  # belt
    for x, z, a in ((1.62, 0.95, 0.75), (0.95, 1.45, 0.25), (1.75, -0.45, 1.75)):  # pouches
        R = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        d = np.minimum(d, box(q, [x, 11.6, z], [0.38, 0.5, 0.26], 0.12, R))
        d = np.minimum(d, box(q, [x, 11.95, z], [0.42, 0.2, 0.32], 0.1, R))
    d = np.minimum(d, box(q, [0.72, 14.75, -3.3], [0.11, 1.25, 0.08], 0.04))
    b = boots(p)
    for at in (1.35, 1.95, 2.6):
        d = np.minimum(d, smax(b - 0.07, np.abs(y - at) - 0.13, 0.03))
    return d


def pads(p):
    """Rust plates that follow the suit: shoulders, elbows, knees, a band at the forearm."""
    q, y = ab(p), p[..., 1]
    s, e, k = J["shR"], J["elR"], J["knR"]
    r = np.minimum(ell(q, s + [0.42, 0.12, 0.0], [0.95, 0.98, 1.02]), ell(q, e + [0.1, 0.0, -0.75], [0.62, 0.78, 0.6]))
    r = np.minimum(r, box(q, k + [0, 0.1, 1.0], [0.56, 0.75, 0.6], 0.3))
    f = (q - e) @ RJ["elR"]
    band = np.maximum(np.abs(f[..., 1] + 2.35) - 0.12, np.hypot(f[..., 0], f[..., 2]) - 1.1)
    d = smax(suit(p) - 0.15, np.minimum(r, band), 0.07)
    return d + 0.035 * np.exp(-((np.abs(y - k[1] - 0.1) - 0.28) / 0.05) ** 2) * (y < 8)


def cap(p):
    top = 20.72 - p[..., 1] - 0.9 * np.clip(-p[..., 2] - 0.1, 0, 1.6)
    return smax(skull(p) - 0.1 - 0.05 * noise(p, 3.5), top, 0.06)


def astronaut():
    limbs = ["chest", "clavL", "clavR", "shL", "shR", "elL", "elR", "hpL", "hpR", "knL", "knR"]
    feet = ["knL", "anL", "knR", "anR"]
    return [
        Part("suit", "suit", "cloth", suit, [-7.2, 1.7, -2.2], [7.2, 18.3, 2.3], 0.15, TORSO + LEGS + ARMS, 0.38, grime(0.25), detail=1.3),
        Part("boots", "boot", "leather", boots, [-2.3, 0.2, -1.6], [2.3, 3.4, 2.4], 0.11, feet, 0.3, grime(0.3)),
        Part("soles", "sole", "leather", soles, [-2.4, -0.1, -1.6], [2.4, 0.55, 2.6], 0.1, ["anL", "anR"]),
        Part("helmet", "shell", "metal", shell, [-2.3, 17.6, -2.3], [2.3, 22.2, 2.5], 0.1, ["head"], shade=grime(0), detail=0.6),
        Part("frame", "metal", "metal", frame, [-2.5, 17.7, -2.3], [2.5, 22.2, 2.5], 0.09, ["head"]),
        Part("collar", "metal", "metal", collar(17.85, 1.42, 0.2), [-2, 17.4, -2], [2, 18.3, 2], 0.11, ["neck"]),
        Part("collar2", "accent", "cloth", collar(17.45, 1.5, 0.24), [-2.1, 17, -2.1], [2.1, 17.9, 2.1], 0.11, ["neck", "chest"]),
        Part("pack", "pack", "cloth", pack, [-2.3, 12.2, -3.5], [2.3, 17.8, -0.9], 0.13, ["chest"], shade=grime(0)),
        Part("flap", "packD", "cloth", flap, [-2.2, 12.5, -4.0], [2.2, 17.9, -0.9], 0.11, ["chest"], shade=grime(0)),
        Part("metal", "metal", "metal", metal, [-2.7, 11.5, -3.8], [2.7, 16.6, 2.3], 0.085, ["chest"]),
        Part("knobs", "accent", "metal", knobs, [-1, 14.8, 1.7], [1, 15.9, 2.2], 0.05, ["chest"]),
        Part("hoses", "belt", "leather", hoses, [-2.6, 13.3, -1.7], [2.6, 15.4, 2.2], 0.08, ["chest"]),
        Part("leather", "belt", "leather", leather, [-2.6, 1.0, -3.6], [2.6, 18.0, 2.4], 0.1, ["hips", "waist", "chest"] + feet, 0.3, detail=0.7),
        Part("pads", "accent", "cloth", pads, [-6.4, 4.4, -2], [6.4, 18.2, 2.2], 0.11, limbs, 0.3, grime(0.1)),
        *hands_part("gloves", "glove", "leather", 0.075, 0.095, 0.16),
        head_part(), eyes_part(),
        Part("cap", "hair", "hair", cap, [-1.5, 18.8, -1.8], [1.5, 21.7, 1.6], 0.09, ["head"]),
        Part("visor", "visor", "eye", visor, [-2.2, 17.9, 0.3], [2.2, 21.8, 2.5], 0.12, ["head"], detail=2, eps=0.01),
    ], 21.9, 46000


# ---------- the people of the first age ----------
def body(p, woman):
    q = ab(p)
    r = 0.86 if woman else 1.0
    d = ell(p, [0, 11.1, 0], [1.5 if woman else 1.38, 1.25, 1.05])
    d = smin(d, ell(p, [0, 12.8, 0.05], [1.15 if woman else 1.42, 1.6, 0.88]), 0.5)
    d = smin(d, ell(p, [0, 15.1, 0.0], [1.45 if woman else 1.85, 1.9, 1.02 if woman else 1.25]), 0.55)
    d = smin(d, cone(q, [0.3, 16.95, -0.25], [2.4, 16.2, -0.05], 0.66 * r, (0.6 if woman else 0.72) * r)[0], 0.6)
    d = smin(d, cone(p, [0, 16.6, -0.3], [0, 18.3, -0.15], 0.85 * r, 0.7 * r)[0], 0.45)
    leg = cone(q, J["hpR"] + [0, 0.2, 0], J["knR"], 1.08, 0.62 * r)[0]
    leg = smin(leg, cone(q, J["knR"], J["anR"], 0.6 * r, 0.38)[0], 0.15)
    leg = smin(leg, ell(q, J["knR"] + [0, -1.45, -0.28], [0.52 * r, 1.25, 0.5 * r]), 0.25)  # calf
    d = smin(d, leg, 0.35)
    a = cone(q, J["shR"], J["elR"], (0.6 if woman else 0.74) * r, 0.45 * r)[0]
    a = smin(a, muscle(q, "shR", [0.03, -1.6, 0.12], [(0.42 if woman else 0.56) * r, 1.15, (0.44 if woman else 0.58) * r]), 0.35)
    a = smin(a, cone(q, J["elR"], J["wrR"], 0.42 * r, 0.28)[0], 0.1)
    a = smin(a, muscle(q, "elR", [0.0, -1.0, 0.03], [0.38 * r, 1.0, 0.42 * r]), 0.12)
    return smin(d, a, 0.35)


def furwrap(p):
    """Boots of fur, up the calves."""
    q = ab(p)
    d = cone(q, FOOT + [0, 0.8, 0], FOOT + [0, 3.6, -0.1], 0.46, 0.62)[0]
    d = smin(d, ell(q, FOOT + [0, 0.42, 0.55], [0.5, 0.42, 1.12]), 0.25)
    d = d - 0.13 - 0.05 * noise(p, 2.3)
    d = smax(d, p[..., 1] - 3.75 - 0.25 * noise(p, 1.9), 0.1)
    return smax(d, -p[..., 1], 0.03)


def tunic(woman):
    """A tunic of fur over one shoulder, its hem uneven, hollow under the skirt."""
    def f(p):
        th, y = np.arctan2(p[..., 0], p[..., 2]), p[..., 1]
        rad = np.sqrt((p[..., 0] / 1.05) ** 2 + (p[..., 2] / 0.82) ** 2)
        wide = 1.62 + 0.13 * (11.6 - y)
        d = smin(body(p, woman) - 0.2, np.maximum((rad - wide) * 0.82, y - 11.9), 0.4)
        d = d - 0.07 * np.sin(th * 5 + 1.2 * noise(p, 0.6)) * np.clip((11.8 - y) / 3, 0, 1) - 0.06 * noise(p, 1.6)
        hem = (7.2 if woman else 8.0) + 0.42 * np.sin(th * 4 + 1) * np.sin(th * 7) + 0.3 * noise(p, 1.7)
        d = smax(d, y - 16.2 - 0.62 * p[..., 0] * (-1 if woman else 1), 0.12)
        d = smax(d, hem - y, 0.06)
        d = smax(d, np.abs(p[..., 0]) - 2.35, 0.12)
        inner = np.maximum(rad - (wide - 0.3), y - 9.6)
        return smax(d, -inner * 0.82, 0.05)
    return f


def straps(woman):
    over, s = tunic(woman), 1 if woman else -1

    def f(p):
        q, y = ab(p), p[..., 1]
        d = smax(over(p) - 0.09, np.abs(y - 12.0 - 0.06 * np.sin(p[..., 0] * 3)) - 0.2, 0.05)
        d = np.minimum(d, box(q, [1.45, 11.3, 0.85], [0.36, 0.45, 0.24], 0.16))  # pouches
        w = furwrap(p)
        for at in (1.7, 2.35, 3.0):
            d = np.minimum(d, smax(w - 0.05, np.abs(y - at - 0.2 * p[..., 2]) - 0.07, 0.03))
        band = np.abs((y - 14.4) * 0.62 - p[..., 0] * s * 0.78) - 0.13  # across the chest
        return np.minimum(d, smax(smax(body(p, woman) - 0.3, band, 0.04), np.maximum(12 - y, q[..., 0] - 1.75), 0.05))
    return f


def teeth(p):
    """A necklace of teeth."""
    d = np.full(p.shape[:-1], 1e9)
    for i in range(-5, 6):
        a = i * 0.2
        c = np.array([np.sin(a) * 1.02, 16.55 - 0.5 * np.cos(a * 1.15) + 0.015 * i * i, 0.18 + np.cos(a) * 0.86])
        d = np.minimum(d, cone(p, c, c + [np.sin(a) * 0.08, -0.42 + 0.02 * abs(i), 0.1], 0.085, 0.02)[0])
    return d


def hair(long):
    def f(p):
        th, x, y, z = np.arctan2(p[..., 0], p[..., 2]), np.abs(p[..., 0]), p[..., 1], p[..., 2]
        s = 0.09 * np.sin(th * 23 + 3 * noise(p, 0.8)) + 0.1 * noise(p, 2.2)
        d = skull(p, long) - 0.15 - 0.7 * s
        # the face stays free, under a fringe
        line = 20.72 + 0.12 * np.sin(p[..., 0] * 6)
        face = np.maximum(np.maximum(x - 0.86, y - line), 0.25 - z)
        d = smax(d, -face, 0.12)
        back = ell(p, [0, 18.0 if long else 18.7, -0.75], [1.12 if long else 1.0, 3.0 if long else 1.6, 0.62]) - s * 0.8
        d = smin(d, smax(back, z - 0.15, 0.2), 0.3)
        low = (15.2 if long else 17.3) + 0.35 * np.sin(th * 9) + 0.3 * noise(p, 1.3)
        return smax(d, low - y, 0.15)
    return f


def beard(p):
    q = ab(p)
    s = 0.07 * np.sin(p[..., 0] * 17 + 3 * noise(p, 1.0)) + 0.09 * noise(p, 2.5)
    d = skull(p) - 0.11 - 0.8 * s
    d = smin(d, cone(p, [0, 18.6, 0.85], [0, 17.7, 0.95], 0.45, 0.16)[0] - s, 0.35)
    d = smax(d, np.maximum(p[..., 1] - 19.12 - 0.75 * np.clip(q[..., 0] - 0.45, 0, 1), 0.02 - p[..., 2]), 0.08)
    return smax(d, -ell(p, [0, 18.97, 1.35], [0.36, 0.14, 0.5]), 0.05)


def person(woman):
    def skin(v, n):
        return 1 + 0.05 * noise(v, 2.2) - 0.14 * np.clip(1 - v[:, 1] / 7, 0, 1)

    feet = ["knL", "anL", "knR", "anR"]
    parts = [
        Part("body", "skin", "skin", lambda p: body(p, woman), [-7, 0.6, -1.7], [7, 17.6, 1.7], 0.17, TORSO + LEGS + ARMS, 0.32, skin),
        *hands_part("hands", "skin", "skin", 0.0, 0.09),
        head_part(woman), eyes_part(),
        Part("hair", "hair", "hair", hair(woman), [-1.8, 14.6, -2.0], [1.8, 22.0, 1.7], 0.11, ["head", "neck", "chest"] if woman else ["head"], 0.5),
        Part("tunic", "fur", "fur", tunic(woman), [-2.8, 6.4, -2.6], [2.8, 18.2, 2.6], 0.14, TORSO + ["hpL", "hpR", "clavL", "clavR"], 0.6, grime(0)),
        Part("wraps", "furB", "fur", furwrap, [-2.2, -0.1, -1.4], [2.2, 4.4, 2.1], 0.13, feet, 0.3, grime(0.2)),
        Part("straps", "belt", "leather", straps(woman), [-2.6, 1.3, -2.4], [2.6, 17.2, 2.4], 0.11, TORSO + feet, 0.35),
        Part("teeth", "bone", "bone", teeth, [-1.4, 15.2, 0], [1.4, 17.2, 1.5], 0.06, ["chest"]),
    ]
    if not woman:
        parts.append(Part("beard", "hair", "hair", beard, [-1.5, 17.0, -0.2], [1.5, 19.9, 1.9], 0.08, ["head"]))
    return parts, 21.4, 24000


def man():
    return person(False)


def woman():
    return person(True)
