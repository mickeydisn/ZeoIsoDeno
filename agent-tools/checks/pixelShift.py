"""Still blocks of consecutive frames against the move of the whole picture (run by pixelShift.ts).

Command: python3 agent-tools/checks/pixelShift.py <case> <frame.png>... ("" between frames: no pair across it)
Output: one line, "<case>: OK ..." or "<case>: SHIFT ... by (dx,dy) px ..."; exit code 1 unless OK.
"""
import collections
import sys

import numpy as np
from PIL import Image

BLOCK, REACH, COLOUR, SHARE, TOLERATED = 32, 2, 24, 0.01, 0.005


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


def compare(a, b, count, offsets):
    dx, dy = move(a, b)
    h, w, _ = a.shape
    near = sorted(((i, j) for i in range(-REACH, REACH + 1) for j in range(-REACH, REACH + 1) if i or j), key=lambda o: abs(o[0]) + abs(o[1]))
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
                count["still"] += 1
                continue
            for i, j in near:
                if same(block, b, x + dx + i, y + dy + j):
                    offsets[(i, j)] += 1
                    break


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
    if pairs < 3 or count["still"] < 0.5 * count["blocks"]:
        print(f"{case}: UNSURE (too few moving pairs or still blocks): {seen}")
        sys.exit(1)
    if shifted > TOLERATED * count["still"]:
        by = ", ".join(f"({i},{j}) px x{n}" for (i, j), n in offsets.most_common(4))
        print(f"{case}: SHIFT of blocks against the picture by {by}: {seen}")
        sys.exit(1)
    print(f"{case}: OK: {seen}")


main()
