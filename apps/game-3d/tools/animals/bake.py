"""Bakes the drawings of the sheet on the texture: each texel looks at the views its surface faces.

A part only takes paint of its own matter (wool, face, ears, legs), cut out by the lanes of the data file, and nothing
from the dark line round a drawing: a texel falling elsewhere takes the nearest paint of its matter.
"""
import numpy as np

from frame import Frame
from locks import cells
import atlas
from paint import fill, grow, sample, shrink
from pictures import View, polygon
from render import raster

SIZE = 512
atlas.SIZE = SIZE  # the people's tool bakes at 1024: an animal is seen smaller


class Sheet:
    def __init__(self, folder, data):
        self.data, self.frame, self.made = data, Frame(data), {}
        left = data["views"]["left"]
        span = data["length"]
        length = (span[1] - span[0]) / self.frame.scale
        self.tail = self.frame.at(span[1], 0)[2]
        self.views = {}
        for name, entry in data["views"].items():
            x0, y0, x1, y1 = entry["box"]
            rows = entry.get("rows") or [entry["top"], entry["floor"]]
            metres = length if name == "top" else data["metres"]
            view = View(folder, {"file": data["picture"], "columns": [x0, x1], "axis": entry["axis"]}, rows, metres)
            view.mask[:y0] = False
            view.mask[y1:] = False
            self.views[name] = view
        self.mirror = left["axis"] + data["views"]["right"]["axis"]

    def lane(self, name, matter):
        """Where the drawing of a view shows that matter, as a polygon mask."""
        shape = self.views[name].mask.shape
        out = np.zeros(shape, bool)
        lanes = self.data["lanes"].get(matter, {})
        if name == "back" and self.data.get("units") == "rulers" and not any(k.rstrip("0123456789") == "back" for k in lanes):
            lanes = {"back": points for k, points in lanes.items() if k.rstrip("0123456789") == "front"}
        for key, points in lanes.items():
            if key.rstrip("0123456789") == name:
                if self.data.get("units") == "rulers" and name != "left":
                    # both sides at once: x from the axis, then the row (the column of the profile, from above)
                    for side in (1, -1):
                        out |= polygon(shape, [self.on_view(name, x * side, v) for x, v in points])
                else:
                    out |= polygon(shape, points)
            elif name == "right" and key.rstrip("0123456789") == "left":
                out |= polygon(shape, [[self.mirror - u, v] for u, v in points])
        return out

    def on_view(self, name, x, v):
        """The pixel of a view at x pixels of the profile from its axis, on its row v (its column u from above)."""
        view, left = self.views[name], self.data["views"]["left"]
        k = view.scale / self.frame.scale
        if name == "top":
            return view.axis + x * k, self.data["views"]["top"]["rows"][0] + (v - self.data["length"][0]) * k
        return view.axis + x * k, view.floor - (left["floor"] - v) * k

    def near_leg(self, name, kind):
        """The outline of the nearer leg of a profile, from the same rings as its volume."""
        rings = self.data["legs"][kind]["rings"]
        points = [[r[0], r[1]] for r in rings] + [[r[2], r[3]] for r in rings[::-1]]
        if name == "right":
            points = [[self.mirror - u, v] for u, v in points]
        return polygon(self.views[name].mask.shape, points)

    def paint(self, name, matter, key=None):
        """(the view with that matter spread everywhere, where it is really drawn)."""
        if (name, matter, key) not in self.made:
            view = self.views[name]
            mask, times = view.mask, 2
            if matter == "coat":
                times = 3
                for other in self.data["lanes"]:
                    if other not in ("eye", "cut"):
                        mask = mask & ~grow(self.lane(name, other), 3)
                mask = mask & ~self.lane(name, "cut")
            elif matter == "leg":
                kind, side = key
                if name in ("left", "right"):
                    mask = mask & self.near_leg(name, kind)
                else:
                    x = self.data["legs"][kind]["x"] / self.frame.scale
                    columns = (np.arange(mask.shape[1])[None, :] - view.axis) / view.scale * (1 if name == "front" else -1)
                    window = self.data["legs"][kind]["paint"]
                    low = np.arange(mask.shape[0])[:, None] > view.floor - window["below"] * view.scale
                    mask = mask & low & (np.abs(columns - side * x) < window["half"])
            else:
                mask = mask & self.lane(name, matter)
            mask = shrink(mask, times)
            self.made[(name, matter, key)] = (fill(view.image, mask), mask)
        return self.made[(name, matter, key)]

    def pixel(self, name, p, shift=0.0):
        """Image (u, v) of points in metres, in that view."""
        v = self.views[name]
        x, y, z = p[:, 0], p[:, 1], p[:, 2] + shift
        if name == "top":
            return v.axis - x * v.scale, v.floor - (z - self.tail) * v.scale
        across = {"left": -z, "right": z, "front": x, "back": -x}[name]
        return v.axis + across * v.scale, v.floor - y * v.scale


FACINGS = {"left": (0, 1), "right": (0, -1), "front": (2, 1), "back": (2, -1), "top": (1, 1)}


def weights_of(matter, key):
    """view -> how much that matter trusts it."""
    if matter == "coat":
        return {"left": 1.0, "right": 1.0, "front": 0.9, "back": 0.9, "top": 0.8}
    if matter == "face":
        return {"left": 1.0, "right": 1.0, "front": 1.4, "top": 0.7}
    if matter == "ear":
        return {"front": 1.6, "back": 1.0, "left": 0.5, "right": 0.5, "top": 0.5}
    return {"left": 1.0, "right": 1.0, ("front" if key[0].startswith("f") or key[0] == "leg" else "back"): 0.9}


def shade(sheet, matter, key, p, n):
    total, weight = np.zeros((len(p), 3)), np.zeros(len(p))
    for name, trust in weights_of(matter, key).items():
        axis, sign = FACINGS[name]
        facing = n[:, axis] * sign
        shift = 0.0
        if name in ("left", "right"):
            if matter == "leg":
                # a leg shows its own side, inside as well as outside; its drawing stands where the nearer leg is
                if (name == "left") != (key[1] > 0):
                    continue
                facing = np.abs(n[:, 0])
                v = sheet.views[name].floor - p[:, 1] * sheet.views[name].scale
                spec = sheet.data["legs"][key[0]]
                shift = -sheet.frame.stance(v, spec["shift"] * key[1], spec["belly"]) / sheet.frame.scale
            else:
                facing = np.where((p[:, 0] >= 0) == (name == "left"), np.maximum(np.abs(facing), 0.02), 0)
        w = np.clip(facing, 0, 1) ** (7 if matter == "wool" else 4) * trust
        image, mask = sheet.paint(name, matter, key)
        u, v = sheet.pixel(name, p, shift)
        seen = mask[np.clip(v.astype(int), 0, mask.shape[0] - 1), np.clip(u.astype(int), 0, mask.shape[1] - 1)]
        w = w * np.where(seen, 1.0, 0.02) * mask.any() + 1e-12 * mask.any()
        if matter == "face" and name == "front":
            # an eye sits on the side of the head: the front view still has its say there
            eye = sheet.lane(name, "eye")[np.clip(v.astype(int), 0, mask.shape[0] - 1), np.clip(u.astype(int), 0, mask.shape[1] - 1)]
            w = w + np.where(eye & (n[:, 2] > 0.5), 3.0, 0)
        total += sample(image, u, v) * w[:, None]
        weight += w
    # a point no drawing has a say on takes the paint of its neighbours
    return total / np.maximum(weight, 1e-20)[:, None], weight > 0


def matter_of(data, part):
    """(matter, key) of a part: the legs know their kind and side; a part of one colour says it."""
    if part.name.startswith("leg_"):
        kind, side = next((k, s) for name, k, s in data["order"] if part.name == f"leg_{name}")
        color = data["legs"][kind].get("color")
        return ("color", color) if color else ("leg", (kind, side))
    base = part.name.removesuffix("_l").removesuffix("_r")
    spec = next(s for s in data["parts"] if s["name"] == base)
    return ("color", spec["color"]) if spec.get("color") else (spec["group"], None)


def bake(sheet, parts, plain, uvs):
    """The texture as (SIZE, SIZE, 3) bytes. `plain`: the same parts without their locks, whose normals choose the
    views: the locks would make them jump from one drawing to another."""
    out, done = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE), bool)
    for part, round_, uv in zip(parts, plain, uvs):
        faces = part.faces()
        flat = np.stack([uv[:, 0], SIZE - uv[:, 1], np.zeros(len(uv))], 1)
        values = np.concatenate([part.points, round_.normals(faces)], 1)
        mask, image = raster(flat, faces, values, SIZE, SIZE, 1.0, 0, SIZE)
        if not mask.any():
            continue
        p, n = image[mask][:, :3], image[mask][:, 3:]
        n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        matter, key = matter_of(sheet.data, part)
        if matter == "color":
            # one colour, lit from above as the drawings are
            colour = np.array(key, float) * (0.9 + 0.18 * n[:, 1:2])
        else:
            colour, known = shade(sheet, matter, key, p, n)
            colour = colour * sheet.data.get("tones", {}).get(matter, [1, 1, 1])
            if known.any():
                colour[~known] = colour[known].mean(0)
        if matter == "coat" and sheet.data.get("locks"):
            coat = sheet.data["locks"]
            # the same scatter as the volume: light on each lock, dark in the folds between them
            # only the folds are darkened, the tops stay as painted: no burnt white
            fold = np.minimum(cells(image[mask][:, :3], coat["size"]), 0.25)
            # seen from above the folds would draw a net: they fade on the back
            colour = colour * (1 + coat["shade"] * fold * (1 - 0.8 * np.clip(n[:, 1], 0, 1)))[:, None]
        out[mask] = colour
        done |= mask
    return np.clip(fill(out, done), 0, 255).astype(np.uint8)
