"""The closed parts of a beast from the data file: rings across the body, neck, head and legs, tubes for the ears
and the tail. Each part comes with the share of the bones that carry each of its points."""
import numpy as np

from frame import Frame
from grid import X, Z, Part, loft, tube
from locks import bumped
from skin import chain

# rows made between two rings of the data file
ROWS = 2
LEG_SIDES = 7


def smooth_rows(table, steps):
    """More rows along a table (Catmull-Rom); returns them and the position of each among the old ones."""
    n = len(table)
    at = np.linspace(0, n - 1, (n - 1) * steps + 1)
    i = np.minimum(at.astype(int), n - 2)
    t = (at - i)[:, None]
    p0, p1, p2, p3 = (table[np.clip(i + k, 0, n - 1)] for k in (-1, 0, 1, 2))
    out = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
    return out, at


def bones_of(text):
    """'chest:4 neck:1' -> {bone: share}."""
    parts = [w.split(":") for w in text.split()]
    total = sum(float(p[1]) if len(p) > 1 else 1 for p in parts)
    return {p[0]: (float(p[1]) if len(p) > 1 else 1) / total for p in parts}


def spread(rows, columns):
    """Shares given ring by ring, repeated on every point of the grid (the two caps take the end rings)."""
    return {bone: np.repeat(np.r_[share[0], share, share[-1]], columns) for bone, share in rows.items()}


def locks(amplitude, radius, sides):
    """Wool: one point in four stands out, every other row, shifted: soft big locks along the outline."""
    def ripple(i, angles):
        k = np.arange(sides + 1) % sides
        out = np.where((i % 2 == 0) & ((k + i) % 4 == 0), 1.0, np.where((i % 2 == 1) & ((k + i) % 4 == 2), -0.3, 0.0))
        return 1 + out * amplitude / radius[i]
    return ripple


def ringed(frame: Frame, spec, amplitude):
    rings = spec["rings"]
    table = np.array([r[:5] for r in rings], float)
    table, at = smooth_rows(table, ROWS)
    top = np.array([frame.at(r[0], r[1]) for r in table])
    low = np.array([frame.at(r[2], r[3]) for r in table])
    centre = (top + low) / 2
    deep = top - low
    half = np.linalg.norm(deep, axis=1) / 2
    deep = deep / (2 * half[:, None])
    wide = frame.size(table[:, 4])
    ripple = None
    if spec.get("bumps"):
        ripple = locks(amplitude * spec["bumps"], (wide + half) / 2, spec["sides"])
    grid = loft(centre, [X] * len(table), deep, wide, half, spec["sides"], spec.get("power", 2.2), ripple)
    names = sorted({b for r in rings for b in bones_of(r[5])})
    share = {b: np.interp(at, np.arange(len(rings)), [bones_of(r[5]).get(b, 0) for r in rings]) for b in names}
    return Part(spec["name"], grid, density=spec.get("density", 1.0)), spread(share, spec["sides"] + 1)


def piped(frame: Frame, spec, sign, amplitude):
    """A tube along [u, v, x, half height or width, half thickness] points."""
    table, _ = smooth_rows(np.array(spec["path"], float), ROWS if spec.get("bumps") else 1)
    path = np.array([frame.at(r[0], r[1], r[2] * sign) for r in table])
    half, deep = frame.size(table[:, 3]), frame.size(table[:, 4])
    side = np.array(spec.get("side", Z), float) * [1, 1, sign if spec.get("mirror") else 1]
    grid = tube(path, half, spec["sides"], deep, side=side)
    if spec.get("bumps"):
        ripple = locks(amplitude * spec["bumps"], (half + deep) / 2, spec["sides"])
        middle = grid.mean(1, keepdims=True)
        for i in range(len(path)):
            grid[i + 1] = middle[i + 1] + (grid[i + 1] - middle[i + 1]) * ripple(i, None)[:, None]
    name = spec["name"] + ("" if not spec.get("mirror") else "_l" if sign > 0 else "_r")
    return Part(name, grid, density=spec.get("density", 1.0)), {spec["bone"].replace("?", "l" if sign > 0 else "r"): np.ones(grid.shape[0] * grid.shape[1])}


def leg(frame: Frame, data, name, kind, side):
    spec = data["legs"][kind]
    table = np.array(spec["rings"], float)
    shift = spec["shift"] * side
    centre = np.array([frame.at((r[0] + r[2]) / 2 - frame.stance(r[1], shift, spec["belly"]), (r[1] + r[3]) / 2, spec["x"] * side) for r in table])
    half = frame.size((table[:, 2] - table[:, 0]) / 2)
    grid = loft(centre, [X] * len(table), [Z] * len(table), frame.size(table[:, 4]), half, LEG_SIDES)
    part = Part(f"leg_{name}", grid)
    hip, knee, ankle = (frame.at(u, v)[1] for u, v in spec["joints"])
    down = -part.points[:, 1]
    k = data["metres"]
    steps = [(spec["bone"], -9, 0), (f"{name}1", -hip + 0.04 * k, 0.06 * k), (f"{name}2", -knee, 0.03 * k), (f"{name}3", -ankle, 0.02 * k)]
    return part, chain(down, steps, len(down))


def beast(data, coat=True):
    """[(part, shares)] of the whole animal; `coat` False leaves out the locks."""
    frame, amplitude = Frame(data), 0
    out = []
    for spec in data["parts"]:
        if "rings" in spec:
            out.append(ringed(frame, spec, amplitude))
        else:
            for sign in (1, -1) if spec.get("mirror") else (1,):
                out.append(piped(frame, spec, sign, amplitude))
    if coat and data.get("locks"):
        for part, _ in out:
            if any(s.get("group") == "coat" and part.name.split("_")[0] == s["name"] for s in data["parts"]):
                bumped(part, data["locks"])
    out += [leg(frame, data, *entry) for entry in data["order"]]
    return out


def skeleton(data):
    """[(bone, parent or None, metres)] with every parent before its bones, and the legs as the game moves them."""
    frame = Frame(data)
    bones = [("root", None, np.zeros(3))]
    parents = {"pelvis": "root", "chest": "pelvis", "neck": "chest", "head": "neck", "tail": "pelvis"}
    for name, parent in parents.items():
        if name in data["bones"]:
            bones.append((name, parent, frame.at(*data["bones"][name])))
    legs = []
    for name, kind, side in data["order"]:
        spec = data["legs"][kind]
        place = lambda u, v: frame.at(u - frame.stance(v, spec["shift"] * side, spec["belly"]), v, spec["x"] * side)
        parent = spec["bone"]
        for i, (u, v) in enumerate(spec["joints"]):
            bones.append((f"{name}{i + 1}", parent, place(u, v)))
            parent = f"{name}{i + 1}"
        legs.append({"name": name, "bend": spec["bend"], "bones": [f"{name}{i}" for i in (1, 2, 3)], "foot": place(*spec["foot"])})
    return bones, legs
