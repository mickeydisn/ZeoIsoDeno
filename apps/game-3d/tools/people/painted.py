"""Cuts a painted 2x2 sheet (magenta lines between the quarters) into the textures of the people.

    python -E -P painted.py matieres|visages|cuirs <sheet.png> [output folder]

Writes webp files in iso-config/3d-people/ and lists them in painted.json. Needs Pillow.
"""
import json
import pathlib
import sys

from PIL import Image, ImageDraw, ImageFilter

# quarters in reading order: top left, top right, bottom left, bottom right
NAMES = {
    "matieres": ["tunic", "trousers", "fur", "red"],
    "visages": ["face_bearded", "face_young", "face_woman", "face_old_woman"],
    "cuirs": ["straps", "wrap", "bark", "cut"],
}


def magenta(pixel):
    r, g, b = pixel[:3]
    return r > 180 and b > 180 and g < 100


def split(image, vertical):
    """The band of magenta columns (or rows) near the middle: (first, after last). The middle if there is none."""
    width, height = image.size
    size, other = (width, height) if vertical else (height, width)
    lines = [i for i in range(size * 3 // 10, size * 7 // 10)
             if sum(magenta(image.getpixel((i, j) if vertical else (j, i))) for j in range(0, other, 8)) > other / 8 * 0.6]
    return (lines[0], lines[-1] + 1) if lines else (size // 2, size // 2)


def quarters(image):
    left, right = split(image, True)
    top, bottom = split(image, False)
    width, height = image.size
    for y0, y1 in ((0, top), (bottom, height)):
        for x0, x1 in ((0, left), (right, width)):
            # a margin off: the soft edge of the lines and of any frame
            m = (x1 - x0) // 50
            yield image.crop((x0 + m, y0 + m, x1 - m, y1 - m))


def oval(face):
    """The face kept in a soft oval: the rest of the head keeps its own skin."""
    mask = Image.new("L", face.size, 0)
    w, h = face.size
    ImageDraw.Draw(mask).ellipse((w * 0.2, h * 0.14, w * 0.8, h * 0.9), fill=255)
    face = face.convert("RGBA")
    face.putalpha(mask.filter(ImageFilter.GaussianBlur(w * 0.05)))
    return face


def main():
    kind, sheet = sys.argv[1], sys.argv[2]
    out = pathlib.Path(sys.argv[3]) if len(sys.argv) > 3 else pathlib.Path(__file__).resolve().parents[4] / "iso-config" / "3d-people"
    listing = out / "painted.json"
    done = json.loads(listing.read_text()) if listing.exists() else []
    faces = kind == "visages"
    for name, part in zip(NAMES[kind], quarters(Image.open(sheet).convert("RGB"))):
        side = min(part.size)
        x, y = (part.width - side) // 2, (part.height - side) // 2
        square = part.crop((x, y, x + side, y + side)).resize((256, 256) if faces else (512, 512), Image.LANCZOS)
        (oval(square) if faces else square).save(out / f"{name}.webp", quality=86)
        done = sorted({*done, name})
        print(name)
    listing.write_text(json.dumps(done))


main()
