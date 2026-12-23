"""The frame of an animal: the reused modules of the people's sheet tool, and pixels of the left profile turned
into metres.

Frame of the beast: x to its left, y up from the hooves, z forward.
"""
import pathlib
import sys

import numpy as np

sys.path.append(str(pathlib.Path(__file__).resolve().parents[1] / "people" / "sheet"))

# the views of a sheet that are cameras round the beast: (turn, tilt) in degrees, as render.turn wants them
CAMERAS = {"left": (90, 0), "right": (-90, 0), "front": (0, 0), "back": (180, 0), "top": (180, 90)}


class Frame:
    def __init__(self, data):
        left = data["views"]["left"]
        self.axis, self.floor = left["axis"], left["floor"]
        self.scale = (left["floor"] - left["top"]) / data["metres"]

    def at(self, u, v, x=0.0):
        """Metres of the pixel (u, v) of the left profile, `x` pixels to the beast's left."""
        return np.array([x / self.scale, (self.floor - v) / self.scale, (self.axis - u) / self.scale])

    def stance(self, v, shift, belly):
        """The share of a leg's stance shift at row v: none where it hides in the body, all of it under `belly`."""
        top, low = belly
        return shift * np.clip((np.asarray(v, float) - top) / (low - top), 0, 1) if shift else 0.0

    def size(self, pixels):
        return np.asarray(pixels, float) / self.scale
