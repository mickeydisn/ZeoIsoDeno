"""Where the five drawings of a sheet are: two profiles on the top row, front, back and top view below, each cut
from the plain background. A data file only gives a view by hand when the sheet is laid out otherwise."""
import numpy as np
from PIL import Image

from frame import Frame  # (puts the people's tool on the path)
from pictures import CUT

CELLS = {"left": (0, 0, 672, 380), "right": (672, 0, 1344, 380), "front": (0, 380, 448, 756),
         "back": (448, 380, 896, 756), "top": (896, 380, 1344, 756)}


def views(folder, picture):
    """({view: its entry}, [first, last column of the left profile])."""
    image = np.asarray(Image.open(folder / picture).convert("RGB")).astype(float)
    background = np.median(image[:20].reshape(-1, 3), 0)
    mask = np.sqrt(((image - background) ** 2).sum(2)) > CUT
    out = {}
    for name, (x0, y0, x1, y1) in CELLS.items():
        cell = mask[y0:y1, x0:x1]
        columns, rows = np.where(cell.sum(0) > 1)[0] + x0, np.where(cell.sum(1) > 1)[0] + y0
        box = [int(columns[0]) - 2, int(rows[0]) - 2, int(columns[-1]) + 3, int(rows[-1]) + 3]
        axis = int(round((columns[0] + columns[-1]) / 2))
        if name == "top":
            out[name] = {"box": box, "axis": axis, "rows": [int(rows[0]), int(rows[-1])]}
        else:
            out[name] = {"box": box, "axis": axis, "top": int(rows[0]), "floor": int(rows[-1])}
        if name == "left":
            length = [int(columns[0]), int(columns[-1])]
    return out, length
