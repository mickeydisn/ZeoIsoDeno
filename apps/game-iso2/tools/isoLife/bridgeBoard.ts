/**
 * Every bridge of the ages over a strip of water, three levels up, straight from the figures, a person walking on
 * each: its feet behind, its decks along +x, one tile of each. Sheet px (twice zoom 1).
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/bridgeBoard.ts <out.png>`
 */
import { encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { astronautAnims } from "@iso-engine/asset/isoLife/living/people.ts";
import { renderCell } from "@iso-engine/asset/isoLife/sheet.ts";
import { type Poly, shift } from "@iso-engine/asset/isoLife/solid.ts";
import { bridge, type BridgeLook, BRIDGE_PARTS, foot } from "@iso-engine/asset/isoLife/ways/bridges.ts";

const person = astronautAnims()[0].draw(0), CELL = { w: 192, h: 320 };
const W = 1900, H = 1500, out = new Raster(W, H);
for (let i = 0; i < W * H; i++) out.data.set([96, 168, 200, 255], i * 4);

function lay(faces: Poly[], heading: number, px: number, py: number) {
  const cell = renderCell(faces, heading, CELL), [left, top] = [px - 96, py - (CELL.h - 40)];
  for (let y = 0; y < CELL.h; y++) {
    for (let x = 0; x < CELL.w; x++) {
      const k = (y * CELL.w + x) * 4, a = cell.data[k + 3] / 255, X = left + x, Y = top + y;
      if (!a || X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const d = (Y * W + X) * 4;
      for (let n = 0; n < 3; n++) out.data[d + n] = out.data[d + n] * (1 - a) + cell.data[k + n] * a;
    }
  }
}

/** A bridge of four tiles along +x from (ox, oy): three spans and its end; the third is a rail where there is one. */
function show(look: BridgeLook, ox: number, oy: number, n: number) {
  const rail = BRIDGE_PARTS[look].includes("rail");
  for (let i = 3; i >= 0; i--) {
    const px = ox + 64 * i, py = oy - 32 * i, part = i === 3 ? "end" : rail && i < 2 ? "rail" : "mid";
    if (n) lay(foot(look, n), 0, px, py);
    lay(bridge(look, part, n, 1), 0, px, py);
    if (i === 1) lay(shift(person, [0, 0, 26 * n + (part === "rail" ? 0 : 7)]), 0, px, py);
  }
}
(Object.keys(BRIDGE_PARTS) as BridgeLook[]).forEach((look, k) => {
  const x = 130 + 450 * (k % 4), y = 380 + 420 * Math.floor(k / 4);
  show(look, x, y, 3);
});
// the same low, and turned the other way
show("lattice", 1480, 800, 0);
show("covered", 130, 1330, 0);
show("hump", 700, 1330, 5);
await Deno.writeFile(Deno.args[0], await encodePng(out));
