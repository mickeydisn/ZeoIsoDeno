"""The pictures of a sheet: the figure cut from its plain background, and pixels turned into metres.

Frame of the man: x to his left, y up from the soles, z forward.
"""
import numpy as np
from PIL import Image, ImageDraw

# colour distance from the background above which a pixel is the figure
CUT = 22


class View:
    def __init__(self, folder, entry, rows, metres):
        image = np.asarray(Image.open(folder / entry["file"]).convert("RGB")).astype(float)
        background = np.median(image[:20].reshape(-1, 3), 0)
        self.image = image
        self.mask = np.sqrt(((image - background) ** 2).sum(2)) > CUT
        first, last = entry["columns"]
        self.mask[:, :first] = False
        self.mask[:, last:] = False
        self.axis = entry["axis"]
        self.floor = rows[1]
        self.scale = (rows[1] - rows[0]) / metres

    def height(self, row):
        """Metres above the soles of an image row."""
        return (self.floor - row) / self.scale


def polygon(shape, points):
    image = Image.new("1", (shape[1], shape[0]))
    ImageDraw.Draw(image).polygon([tuple(p) for p in points], fill=1)
    return np.asarray(image).astype(bool)


def span(mask, row):
    """First and after-last column of the figure on a row, or None."""
    columns = np.where(mask[int(round(row))])[0]
    return (columns[0], columns[-1] + 1) if len(columns) else None


def ray(mask, x, y, dx, dy):
    """Pixels from (x, y) along (dx, dy) until the figure ends."""
    length = 0.0
    while length < 200:
        px, py = int(round(x + dx * (length + 0.5))), int(round(y + dy * (length + 0.5)))
        if not (0 <= py < mask.shape[0] and 0 <= px < mask.shape[1]) or not mask[py, px]:
            break
        length += 0.5
    return length
