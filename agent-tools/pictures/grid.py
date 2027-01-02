"""Cuts the same box in several pictures and lays them in a grid, to compare them side by side.
Command: python3 agent-tools/pictures/grid.py <out.png> <columns> <x0,y0,x1,y1> <picture.png>...   (Pillow)
Output: the file named first."""
import sys
from PIL import Image

out, cols, box, *names = sys.argv[1:]
cols, box = int(cols), tuple(map(int, box.split(',')))
crops = [Image.open(n).crop(box) for n in names]
w, h = crops[0].size
sheet = Image.new('RGB', (w * cols, h * ((len(crops) + cols - 1) // cols)))
for k, c in enumerate(crops):
    sheet.paste(c, (k % cols * w, k // cols * h))
sheet.save(out)
