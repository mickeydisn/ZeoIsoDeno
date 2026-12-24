"""
keyR of a sheet row by silhouette: the 4 direction alpha masks of the row are matched to a row
of known keyR (each cyclic shift; best mean IoU). Margin = best - second best: near 0 means the
shape is symmetric and the turn cannot be told (a straight tube). Used for banana3-roles.json.

  python apps/generator-building-graph/tools/banana3/silhouette.py img/asset-opti/banana3 '[{"refSheet":"Wall-A","refRow":0,"refKeyR":1,"sheet":"Walk-Door","rows":[0,1]}]'
"""
import sys, os, json
from PIL import Image
src = sys.argv[1]
CW, CH = 192, 224
cache = {}
def masks(sheet, row):
    k = (sheet, row)
    if k not in cache:
        im = cache.setdefault(sheet, Image.open(os.path.join(src, sheet + ".png")).convert("RGBA")) if sheet not in cache else cache[sheet]
        out = []
        for d in range(4):
            a = im.crop((d * CW, row * CH, (d + 1) * CW, (row + 1) * CH)).split()[3].point(lambda v: 255 if v > 40 else 0)
            out.append(set(i for i, v in enumerate((a.get_flattened_data() if hasattr(a, "get_flattened_data") else a.getdata())) if v))
        cache[k] = out
    return cache[k]
def iou(a, b):
    return len(a & b) / max(1, len(a | b))
def best_shift(ref, row):
    scores = [sum(iou(ref[d], row[(d + s) % 4]) for d in range(4)) / 4 for s in range(4)]
    s = max(range(4), key=lambda i: scores[i])
    margin = scores[s] - sorted(scores)[-2]
    return s, scores[s], margin
# (sheet,row) known keyR -> candidates
jobs = json.loads(sys.argv[2])
for j in jobs:
    ref = masks(j["refSheet"], j["refRow"])
    for r in j["rows"]:
        s, sc, m = best_shift(ref, masks(j["sheet"], r))
        k = (j["refKeyR"] + s) % 4
        print(f'{j["sheet"]}_{r:03d} vs {j["refSheet"]}_{j["refRow"]:03d}(r{j["refKeyR"]}): keyR {k}  iou {sc:.2f} margin {m:.2f}')
