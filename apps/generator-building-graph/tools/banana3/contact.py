"""
Numbered contact sheets of the banana3 sheets (rows x 4 directions, scale 0.4), to name the
role of each row by eye (PLAN.md step 7).

  python apps/generator-building-graph/tools/banana3/contact.py img/asset-opti/banana3 <out dir>
"""
import sys, os
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
groups = {
  "walls": ["Wall-A", "Wall-B", "Wall-Cube", "Walk-Door"],
  "roofs": ["Roof-A", "Roof-B", "Roof-C", "Roof-Dome"],
  "fences": ["Fence-A", "Fence-B", "Fence-C"],
  "tunnels": ["TunnelPath", "TunnelTJoin", "TunnelCorner", "TunnelDoor", "TunnelXJoin"],
}
SC = 0.4; CW, CH = 192, 224
for g, sheets in groups.items():
  ims = [Image.open(os.path.join(src, s + ".png")).convert("RGBA") for s in sheets]
  colw = int(768 * SC) + 40
  h = max(im.height for im in ims) * SC + 30
  canvas = Image.new("RGBA", (colw * len(ims), int(h)), (40, 40, 48, 255))
  d = ImageDraw.Draw(canvas)
  for i, (s, im) in enumerate(zip(sheets, ims)):
    x0 = i * colw
    d.text((x0 + 4, 4), s, fill=(255, 255, 0, 255))
    small = im.resize((int(im.width * SC), int(im.height * SC)))
    canvas.alpha_composite(small, (x0 + 36, 24))
    for r in range(im.height // CH):
      y = 24 + int(r * CH * SC)
      d.line([(x0 + 36, y), (x0 + colw - 4, y)], fill=(90, 90, 100, 255))
      d.text((x0 + 4, y + 30), str(r), fill=(255, 255, 255, 255))
  canvas.save(os.path.join(out, f"contact_{g}.png"))
  print(g, canvas.size)
