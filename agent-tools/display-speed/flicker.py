"""Flicker between the successive pictures of walk.ts FLICK=1: best shift from one to the next, then what still changed.
Command: python3 agent-tools/display-speed/flicker.py <out folder of walk.ts> look:effects:fps:zoom ...   (numpy, Pillow)
Output: shift, mean difference and share of points that changed; heat-<case>.png (the third pair) in the folder."""
import sys
import numpy as np
from PIL import Image

folder, cases = sys.argv[1], sys.argv[2:]
load = lambda c, i: np.asarray(Image.open(f'{folder}/fl-{c}-{i}.png').convert('RGB')).astype(np.int16)
y0, y1, x0, x1 = 700, 1750, 700, 2300  # middle of the 3456 x 2000 picture of walk.ts
for case in cases:
    c = case.replace(':', '-')
    for i in range(5):
        a, b = load(c, i), load(c, i + 1)
        A, g, h = a[y0:y1, x0:x1], a[..., 1], b[..., 1]
        best = None
        for dy in range(-40, 41):
            for dx in range(-60, 61):
                d = np.abs(g[y0:y1:9, x0:x1:9] - h[y0 + dy:y1 + dy:9, x0 + dx:x1 + dx:9]).mean()
                if best is None or d < best[0]:
                    best = (d, dx, dy)
        _, dx, dy = best
        D = np.abs(A - b[y0 + dy:y1 + dy, x0 + dx:x1 + dx]).max(2)
        print(case, i, 'shift', dx, dy, 'mean difference %.2f' % D.mean(), 'points >20: %.2f%%' % ((D > 20).mean() * 100))
        if i == 2:
            Image.fromarray(np.clip(D * 4, 0, 255).astype('uint8')).resize((800, 525), Image.BOX).save(f'{folder}/heat-{c}.png')
