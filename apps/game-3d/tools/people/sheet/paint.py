"""Bakes the paint of the pictures on the atlas: each texel looks at the views its surface faces.

Nothing is taken from the dark edge round a figure or from the grey ground: a texel falling there takes the nearest
paint well inside (the pictures' masks are shrunk first).
"""
import numpy as np
from PIL import Image
from atlas import SIZE
from axe import pixel as on_axe
from pictures import polygon
from render import raster

SHRINK = 3


def shrink(mask, times=SHRINK):
    for _ in range(times):
        mask = mask & np.roll(mask, 1, 0) & np.roll(mask, -1, 0) & np.roll(mask, 1, 1) & np.roll(mask, -1, 1)
    return mask


def grow(mask, times):
    return ~shrink(~mask, times)


def skin(image):
    """Flesh, which no garment may borrow (a hand hangs before the hip in the profiles)."""
    r, g = image[..., 0], image[..., 1]
    return (r > 135) & (r - g > 42)


def fill(image, valid):
    """Spreads the valid pixels over the others: each hole takes the mean of the nearest ones, from ever wider
    blocks."""
    weighted, share = image * valid[..., None], valid.astype(float)
    levels = [(weighted, share)]
    while min(levels[-1][1].shape) > 1 and (levels[-1][1] == 0).any():
        w, h = (np.pad(a, ((0, a.shape[0] % 2), (0, a.shape[1] % 2)) + ((0, 0),) * (a.ndim - 2), "edge") for a in levels[-1])
        levels.append(tuple(a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2] for a in (w, h)))
    w, h = levels[-1]
    colour = w / np.maximum(h, 1e-9)[..., None]
    for w, h in levels[-2::-1]:
        colour = colour.repeat(2, 0).repeat(2, 1)[: h.shape[0], : h.shape[1]]
        for axis in (0, 1):
            colour = (2 * colour + np.roll(colour, 1, axis) + np.roll(colour, -1, axis)) / 4
        colour = np.where(h[..., None] > 0, w / np.maximum(h, 1e-9)[..., None], colour)
    return colour


def sample(image, u, v):
    u, v = np.clip(u, 0, image.shape[1] - 1.001), np.clip(v, 0, image.shape[0] - 1.001)
    x, y = u.astype(int), v.astype(int)
    fx, fy = (u - x)[:, None], (v - y)[:, None]
    top = image[y, x] * (1 - fx) + image[y, x + 1] * fx
    return top * (1 - fy) + (image[y + 1, x] * (1 - fx) + image[y + 1, x + 1] * fx) * fy


def group_of(name):
    kind, side = name.split("_")[0], name[-1]
    if kind in ("head", "hair", "beard", "moustache", "ear", "neck"):
        return "head"
    if kind in ("sleeve", "arm", "hand"):
        return f"arm_{side}"
    if kind in ("breeches", "shin", "boot"):
        return f"leg_{side}"
    return kind if kind in ("axe", "fist") else "torso"


class Pictures:
    """The paint of each view for each group, already spread over everything it does not own."""

    def __init__(self, views, details, markup):
        self.views, self.markup, self.made = views, markup, {}
        self.details = details

    def lane(self, view, name, his_left):
        """The pixels of a lane on one side of the man, in any of the four views."""
        v, spec = self.views[view], self.markup["paint"][name]
        front, left = self.views["front"], self.views["left"]
        if view in ("front", "back"):
            points = [[x - front.axis, y] for x, y in spec["front"]]
            mirror = (1 if his_left else -1) * (1 if view == "front" else -1)
            return polygon(v.mask.shape, [[v.axis + mirror * x, y] for x, y in points])
        flip = 1 if view == "left" else -1
        return polygon(v.mask.shape, [[v.axis + flip * (x - left.axis), y] for x, y in spec["left"]])

    def rotation(self, view, group):
        key = (view, group)
        if key not in self.made:
            v = self.views[view]
            kind, side = group.split("_")[0], group[-1]
            columns = np.arange(v.mask.shape[1])[None, :]
            if kind == "torso":
                mask = v.mask & (self.lane(view, "torso", True) | self.lane(view, "torso", False))
                if view in ("left", "right"):
                    mask &= ~grow(self.lane(view, "arm", True), 5)
                mask &= ~skin(v.image)
            elif kind == "arm":
                mask = v.mask & self.lane(view, "arm", side == "l")
            else:
                mask = v.mask & self.lane(view, "leg", True) if view in ("left", "right") else v.mask & (
                    (columns > v.axis) if (side == "l") == (view == "front") else (columns < v.axis))
                mask = mask & (self.lane(view, "leg", True) | self.lane(view, "leg", False))
                if view in ("left", "right"):
                    mask &= ~grow(self.lane(view, "arm", True), 5)
                mask &= ~skin(v.image)
            mask = shrink(mask, 2 if kind == "arm" else SHRINK)
            self.made[key] = (fill(v.image, mask), mask)
        return self.made[key]

    def detail(self, name, hairy=False):
        """hairy: without any flesh, for the beard and the jaw."""
        if (name, hairy) not in self.made:
            spec = self.markup["details"][name]
            mask = shrink(self.details.mask & polygon(self.details.mask.shape, spec["lane"]))
            if hairy:
                mask &= ~grow(skin(self.details.image), 2)
            if name == "top":
                mask &= self.details.image[..., 1] < 135
            self.made[(name, hairy)] = (fill(self.details.image, mask), mask)
        return self.made[(name, hairy)]


def extents(mask):
    """Per row, the first and last column (nan where the row is empty)."""
    any_ = mask.any(1)
    first = np.where(any_, mask.argmax(1), np.nan)
    last = np.where(any_, mask.shape[1] - 1 - mask[:, ::-1].argmax(1), np.nan)
    return first, last


def warp(u, v, own, painted):
    """Stretches each row of the mesh onto the painted row, so that no edge of the paint is lost (gently)."""
    rows = np.arange(len(own[0]))
    both = np.isfinite(own[0]) & np.isfinite(painted[0])
    if both.sum() < 3:
        return u
    soft = lambda a: np.convolve(np.pad(np.interp(rows, rows[both], a[both]), 4, "edge"), np.ones(9) / 9, "valid")
    m0, m1, p0, p1 = soft(own[0]), soft(own[1]), soft(painted[0]), soft(painted[1])
    scale = np.clip((p1 - p0) / np.maximum(m1 - m0, 1), 0.8, 1.2)
    row = np.clip(v.astype(int), 0, len(rows) - 1)
    return (p0 + p1)[row] / 2 + (u - (m0 + m1)[row] / 2) * scale[row]


AROUND = {"front": (2, 1), "back": (2, -1), "left": (0, 1), "right": (0, -1)}


def shade_rotation(pictures, group, p, n, silhouettes):
    front = pictures.views["front"]
    total, weight = np.zeros((len(p), 3)), np.zeros(len(p))
    kind, side = group.split("_")[0], group[-1]
    for view, (axis, sign) in AROUND.items():
        v = pictures.views[view]
        facing = n[:, axis] * sign
        if view in ("left", "right") and kind != "torso":
            # a limb shows its own side, inside as well as outside; the other view of it is hidden
            if (view == "left") != (side == "l"):
                continue
            facing = np.abs(n[:, 0])
        elif view in ("left", "right"):
            facing = np.where((p[:, 0] > 0) == (view == "left"), facing, 0)
        w = np.clip(facing, 0, 1) ** (9 if kind == "torso" else 5) * (1.5 if view in ("front", "back") else 1) + 1e-9
        across = p[:, 0] * (1 if view == "front" else -1) if view in ("front", "back") else p[:, 2] * (-1 if view == "left" else 1)
        u, row = v.axis + across * v.scale, v.floor - p[:, 1] * v.scale
        image, mask = pictures.rotation(view, group)
        if view in ("front", "back") or kind != "torso":
            u = warp(u, row, silhouettes[(view, group)], extents(mask))
        # where the view shows something else there (an arm over the flank), it gives way to the others
        seen = mask[np.clip(row.astype(int), 0, mask.shape[0] - 1), np.clip(u.astype(int), 0, mask.shape[1] - 1)]
        w = w * np.where(seen, 1.0, 1e-4) + 1e-12
        total += sample(image, u, row) * w[:, None]
        weight += w
    return total / weight[:, None]


def front_scale(pictures):
    return pictures.views["front"].scale


def front_row(pictures, height):
    front = pictures.views["front"]
    return front.floor - height * front.scale


def shade_head(pictures, p, n, part):
    hair = part == "hair"
    front = pictures.views["front"]
    spec = pictures.markup["details"]
    # the point in pixels of the front picture of the rotation sheet
    x, row, z = p[:, 0] * front.scale, front.floor - p[:, 1] * front.scale, p[:, 2] * front.scale
    total, weight = np.zeros((len(p), 3)), np.zeros(len(p))
    for name, facing in (("front", n[:, 2]), ("back", -n[:, 2]), ("side", np.abs(n[:, 0])), ("top", n[:, 1] if hair else n[:, 1] * 0)):
        d = spec[name]
        w = np.clip(facing, 0, 1) ** 6 + (1e-9 if name != "top" else 0)
        if part == "beard" and name == "side":
            w = w * 3  # the profile shows the beard along the jaw, the front only its edge
        if name == "top":
            u, v = d["centre"] + x * d["across"], d["back"] + (z - d["from"]) * d["along"]
        else:
            v = np.interp(row, *zip(*d["rows"]))
            u = d["centre"] + x * d["across"] if name != "side" else d["nose"] + (d["from"] - z) * d["across"]
        colour = sample(pictures.detail(name)[0], u, v)
        if name in ("front", "side"):
            # the beard, and the jaw between it and the ear, take hair only
            jaw = np.ones(len(p)) if part == "beard" else np.zeros(len(p))
            if part == "head":
                jaw = ((np.abs(x) > 28) & (row > 154) & (row < 176) & (z > 2) & (z < 28)).astype(float)
            if jaw.any():
                # where the drawing shows flesh there: a tile of its own beard, strands and all
                flesh = jaw * sample(skin(pictures.details.image).astype(float)[..., None] * np.ones(3), u, v)[:, 0]
                px, py = pictures.markup["details"][name]["hairs"]
                hairs = sample(pictures.detail(name, True)[0], px + np.abs((u % 48) - 24) - 12, py + np.abs((v % 48) - 24) - 12)
                colour = colour * (1 - flesh[:, None]) + hairs * flesh[:, None]
        total += colour * w[:, None]
        weight += w
    return total / weight[:, None]


def shade_top(pictures, p):
    """The top of the shoulders: seen edge on by every view, so laid flat from the clean cloth of the upper back."""
    v = pictures.views["back"]
    image = pictures.rotation("back", "torso")[0]
    spec = pictures.markup["cloth"]
    u = v.axis - (spec["x"] + np.abs(p[:, 0]) * v.scale * 0.45) * np.where(p[:, 0] > 0, 1, -1)
    return sample(image, u, spec["row"] - p[:, 2] * v.scale * 0.45)


def shade_leather(pictures, p):
    """The strap over the shoulder: the leather of its middle on the back."""
    v = pictures.views["back"]
    x, row = pictures.markup["cloth"]["leather"]
    return sample(pictures.rotation("back", "torso")[0], x + p[:, 0] * v.scale * 0.08, row + p[:, 2] * v.scale * 0.08)


def shade_fist(pictures, p, wrist, along):
    d = pictures.markup["details"]["fist"]
    reach = (p - wrist) @ along
    u = d["centre"] + (p[:, 2] - wrist[2]) * d["scale"] * (1 if wrist[0] > 0 else -1)
    return sample(pictures.detail("fist")[0], u, d["wrist"] - reach * d["scale"])


def bake(pictures, parts, uvs, silhouettes, wrists):
    """The atlas as (SIZE, SIZE, 3) bytes."""
    atlas, done = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE), bool)
    for part, uv in zip(parts, uvs):
        faces = part.faces()
        flat = np.stack([uv[:, 0], SIZE - uv[:, 1], np.zeros(len(uv))], 1)
        values = np.concatenate([part.points, part.normals(faces)], 1)
        mask, out = raster(flat, faces, values, SIZE, SIZE, 1.0, 0, SIZE)
        if not mask.any():
            continue
        p, n = out[mask][:, :3], out[mask][:, 3:]
        n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        group = group_of(part.name)
        if group == "axe":
            at = on_axe(p)
            colour = sample(pictures.detail("axe")[0], at[:, 0], at[:, 1])
        elif group == "fist":
            colour = shade_fist(pictures, p, *wrists[part.name[-1]])
        elif part.name == "ear":
            d = pictures.markup["details"]["side"]
            colour = sample(pictures.detail("side")[0], d["nose"] + (d["from"] - p[:, 2] * front_scale(pictures)) * d["across"],
                            np.interp(front_row(pictures, p[:, 1]), *zip(*d["rows"])))
        elif group == "head":
            colour = shade_head(pictures, p, n, part.name)
        else:
            colour = shade_rotation(pictures, group, p, n, silhouettes)
            if part.name in ("torso", "neck", "strap"):
                share = np.clip((n[:, 1] - (0.3 if part.name == "strap" else 0.55)) * 3, 0, 1)[:, None]
                flat = shade_top(pictures, p) if part.name != "strap" else shade_leather(pictures, p)
                colour = colour * (1 - share) + flat * share
        if group != "axe":
            # the light of a painting: brighter at the head and shoulders, darker at the feet
            colour = colour * np.interp(p[:, 1], [0, 0.9, 1.45, 1.83], [0.86, 0.98, 1.05, 1.08])[:, None]
        atlas[mask] = colour
        done |= mask
    return np.clip(fill(atlas, done), 0, 255).astype(np.uint8)


def silhouettes_of(parts, views):
    """(view, group) -> the columns the mesh covers on each row, seen from the front, back and sides."""
    out = {}
    groups = {}
    for part in parts:
        if not part.spare:
            groups.setdefault(group_of(part.name), []).append(part)
    for view, v in views.items():
        height, width = v.mask.shape
        for group, own in groups.items():
            total = np.zeros((height, width), bool)
            for part in own:
                p = part.points
                x = {"front": p[:, 0], "back": -p[:, 0], "left": -p[:, 2], "right": p[:, 2]}[view]
                q = np.stack([x, p[:, 1], p[:, 2]], 1)
                total |= raster(q, part.faces(), q, width, height, v.scale, v.axis, v.floor)[0]
            out[(view, group)] = extents(total)
    return out
