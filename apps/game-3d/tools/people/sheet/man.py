"""The whole man, part by part."""
import numpy as np
from axe import axe
from body import legs, torso
from head import head
from limbs import arms
from strap import buckles, strap


def triangles(parts, names):
    return np.concatenate([p.points[p.faces()] for p in parts if p.name.split("_")[0] in names])


def man(sheet, drawing):
    """`drawing`: the mask of the sheet of details."""
    view, markup = sheet.views["front"], sheet.markup
    parts = torso(sheet) + head(view, markup) + arms(view, markup) + legs(sheet)
    parts += strap(sheet.views, markup, triangles(parts, ("torso", "belt", "neck", "sleeve")))
    parts += buckles(view, markup, triangles(parts, ("torso", "belt", "strap")))
    parts += axe(drawing)
    return parts
