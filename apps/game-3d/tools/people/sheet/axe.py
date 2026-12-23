"""The axe, cut out of its drawing: the haft along +z from the grip, the edge towards -y (the frame of the tool)."""
import numpy as np
from grid import Part, X, Y, Z, closed, loft

# pixels of the drawing a metre, its haft's column, the row of the butt; the butt is this far behind the hand
SCALE, HAFT, BUTT, BEHIND = 345.0, 166.0, 715.0, 0.25


def pixel(points):
    """Where points of the tool fall on the drawing."""
    return np.stack([HAFT - points[:, 1] * SCALE, BUTT - (points[:, 2] + BEHIND) * SCALE], 1)


def axe(mask):
    z = lambda row: (BUTT - row) / SCALE - BEHIND
    rows = [712, 700, 660, 600, 540, 500, 438]
    radius = [0.030, 0.034, 0.024, 0.026, 0.024, 0.026, 0.028]
    centres = [np.array([0, 0, z(r)]) for r in rows]
    n = len(rows)
    out = [Part("axe", loft(centres, [X] * n, [Y] * n, np.array(radius) * 0.8, radius, 8, 2.0), density=1.2)]
    # the head: across each row of the drawing, a slab thinning to the edge
    head = []
    for row in (436, 446, 460, 475, 490, 500, 508, 520, 532, 538):
        columns = np.where(mask[row, 120:285])[0] + 120
        if row > 500:
            columns = columns[columns > 190]
        left, right = columns.min(), columns.max()
        near = left + (right - left) * 0.7
        line = [(left, 0.022), (near, 0.02), (right, 0.002), (near, -0.02), (left, -0.022), (left, 0.022)]
        head.append([[x, (HAFT - column) / SCALE, z(row)] for column, x in line])
    out.append(Part("axe", closed(head), density=1.4))
    return out
