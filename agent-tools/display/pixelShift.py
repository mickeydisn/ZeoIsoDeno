"""Still blocks of consecutive frames against the move of the whole picture (run by pixelShift.ts).

Command: python3 agent-tools/display/pixelShift.py <case> <frame.png>... ("" between frames: no pair across it)
Output: one line, "<case>: OK ..." or "<case>: SHIFT ... by (dx,dy) px ..."; exit code 1 unless OK.
"""
import collections
import sys

import numpy as np
from PIL import Image

BLOCK, REACH, COLOUR, SHARE, TOLERATED, CHANGED, APART = 32, 2, 24, 0.01, 0.005, 0.25, 0.6


def load(path):
    return np.asarray(Image.open(path).convert("RGB"), dtype=np.int16)


def move(a, b):
    """The (dx, dy) of the whole picture from a to b, by phase correlation."""
    fa, fb = np.fft.rfft2(a.sum(axis=2)), np.fft.rfft2(b.sum(axis=2))
    cross = fb * np.conj(fa)
    peak = np.fft.irfft2(cross / (np.abs(cross) + 1e-9), s=a.shape[:2])
    y, x = np.unravel_index(np.argmax(peak), peak.shape)
    h, w = peak.shape
    return int((x + w // 2) % w - w // 2), int((y + h // 2) % h - h // 2)


def same(block, b, x, y):
    h, w, _ = b.shape
    if x < 0 or y < 0 or x + BLOCK > w or y + BLOCK > h:
        return False
    return (np.abs(b[y:y + BLOCK, x:x + BLOCK] - block).max(axis=2) > COLOUR).mean() < SHARE


def place(block, b, x, y):
    """Where the block lies in b round (x, y), in parts of a px, how far it is from what is there, and that by offset."""
    h, w = b.shape
    if x < REACH or y < REACH or x + BLOCK + REACH > w or y + BLOCK + REACH > h:
        return None
    side = range(-REACH, REACH + 1)
    away = np.array([[np.square(b[y + j:y + j + BLOCK, x + i:x + i + BLOCK] - block).mean() for i in side] for j in side])
    j, i = np.unravel_index(np.argmin(away), away.shape)

    def between(line, k):
        if k in (0, len(line) - 1):
            return k - REACH
        low, at, high = line[k - 1], line[k], line[k + 1]
        return k - REACH + 0.5 * (low - high) / (low - 2 * at + high + 1e-9)

    return between(away[j], i), between(away[:, i], j), away[j, i], away


def tells(block, dx, dy):
    """Would the block look different so far from its place? Not one of straight edges moved along them."""
    down, right = np.gradient(block)
    return np.square(right * dx + down * dy).mean() > 0.1 * block.var()


def compare(a, b, count, offsets):
    """The picture slides by parts of a px: each block is placed, and must be where most of them are."""
    dx, dy = move(a, b)
    h, w, _ = a.shape
    grey, onto = a.mean(axis=2), b.mean(axis=2)
    placed = []
    for y in range(BLOCK, h - 2 * BLOCK, BLOCK):
        for x in range(BLOCK, w - 2 * BLOCK, BLOCK):
            # the player stays in the middle
            if abs(x + BLOCK / 2 - w / 2) < w * 0.07 and abs(y + BLOCK / 2 - h / 2) < h * 0.13:
                continue
            block = a[y:y + BLOCK, x:x + BLOCK]
            if block.std(axis=(0, 1)).mean() < 14:
                continue
            count["blocks"] += 1
            if same(block, b, x + dx, y + dy):
                placed.append((0.0, 0.0, None))
                continue
            found = place(grey[y:y + BLOCK, x:x + BLOCK], onto, x + dx, y + dy)
            # it changed (a mover, the water): it says nothing
            if found and found[2] < CHANGED * grey[y:y + BLOCK, x:x + BLOCK].var():
                placed.append((found[0], found[1], (*found, grey[y:y + BLOCK, x:x + BLOCK])))
    if not placed:
        return
    mx, my = np.median([p[0] for p in placed]), np.median([p[1] for p in placed])
    for x, y, found in placed:
        if max(abs(x - mx), abs(y - my)) <= APART:
            count["still"] += 1
        elif found and found[2] < 0.5 * found[3][int(np.floor(my)) + REACH:int(np.ceil(my)) + REACH + 1, int(np.floor(mx)) + REACH:int(np.ceil(mx)) + REACH + 1].min() and tells(found[4], x - mx, y - my):
            offsets[(int(round(x - mx)), int(round(y - my)))] += 1


def main():
    case, frames = sys.argv[1], sys.argv[2:]
    count, offsets, pairs = collections.Counter(), collections.Counter(), 0
    for first, second in zip(frames, frames[1:]):
        if first and second:
            a, b = load(first), load(second)
            if np.array_equal(a, b):
                continue
            pairs += 1
            compare(a, b, count, offsets)
    shifted = sum(offsets.values())
    seen = f"{pairs} moving pairs, {count['still']} still blocks of {count['blocks']}, {shifted} off"
    if pairs < 3 or count["still"] + shifted < 0.5 * count["blocks"]:
        print(f"{case}: UNSURE (too few moving pairs or still blocks): {seen}")
        sys.exit(1)
    if shifted > TOLERATED * count["still"]:
        by = ", ".join(f"({i},{j}) px x{n}" for (i, j), n in offsets.most_common(4))
        print(f"{case}: SHIFT of blocks against the picture by {by}: {seen}")
        sys.exit(1)
    print(f"{case}: OK: {seen}")


main()
