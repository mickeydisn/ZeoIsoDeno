/**
 * A canal beside a person, straight from the figures: every join (straight, bend, tee, cross, end, a wide basin) in
 * the three banks, the flow, the foam round a pillar, reeds, post, quay and lock. Sheet px (twice zoom 1).
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/canalBoard.ts <out.png>`
 */
import { encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { astronautAnims } from "@iso-engine/asset/isoLife/living/people.ts";
import { renderCell } from "@iso-engine/asset/isoLife/sheet.ts";
import type { Poly } from "@iso-engine/asset/isoLife/solid.ts";
import { type Bank, CANAL, waterAnims } from "@iso-engine/asset/isoLife/ways/canal.ts";

const CELL = { w: 192, h: 224 }, W = 1800, H = 1200, out = new Raster(W, H);
const [flow, foam] = waterAnims(), person = astronautAnims()[0].draw(0);
for (let i = 0; i < W * H; i++) out.data.set([150, 196, 104, 255], i * 4);
const put = (X: number, Y: number, c: ArrayLike<number>, a: number) => {
  if (X < 0 || Y < 0 || X >= W || Y >= H) return;
  const d = (Y * W + X) * 4;
  for (let n = 0; n < 3; n++) out.data[d + n] = out.data[d + n] * (1 - a) + c[n] * a;
};
function lay(faces: Poly[], heading: number, px: number, py: number, bare = false) {
  const cell = renderCell(faces, heading, CELL, bare);
  for (let y = 0; y < CELL.h; y++) {
    for (let x = 0; x < CELL.w; x++) {
      const k = (y * CELL.w + x) * 4;
      if (cell.data[k + 3]) put(px - 96 + x, py - 184 + y, cell.data.subarray(k, k + 3), cell.data[k + 3] / 255);
    }
  }
}
const water = (px: number, py: number) => {
  for (let y = -32; y <= 32; y++) for (let x = -64; x <= 64; x++) if (Math.abs(x) / 64 + Math.abs(y) / 32 <= 1) put(px + x, py + y, [72, 160, 205], 1);
};
/** The sides NE NW SW SE and the corners N W S E, in the order of the frames. */
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]];

/** A shape of water tiles drawn with its banks, at (ox, oy). */
function canal(cells: [number, number][], kind: Bank, ox: number, oy: number, extra: Record<string, [string, number]> = {}) {
  const wet = new Set(cells.map(([x, y]) => `${x},${y}`)), has = (x: number, y: number) => wet.has(`${x},${y}`);
  const screen = ([x, y]: [number, number]): [number, number] => [ox + 64 * (x - y), oy - 32 * (x + y)];
  const order = [...cells].sort((a, b) => b[0] + b[1] - a[0] - a[1]);
  for (const c of order) water(...screen(c));
  for (const [x, y] of order) lay(flow.draw((x + 2 * y + 12) % 4), 0, ...screen([x, y]), true);
  for (const [x, y] of order) {
    const [px, py] = screen([x, y]), piece = (what: string, i: number) => lay(CANAL[`canal_${kind}_${what}`][i](), 0, px, py);
    SIDES.forEach(([dx, dy], i) => has(x + dx, y + dy) || piece("edge", i));
    CORNERS.forEach(([dx, dy], i) => {
      if (!has(x + dx, y) && !has(x, y + dy)) piece("out", 4 + i);
      else if (has(x + dx, y) && has(x, y + dy) && !has(x + dx, y + dy)) piece("in", 4 + i);
    });
    const e = extra[`${x},${y}`];
    if (e) lay(e[0] === "water_foam" ? foam.draw(1) : CANAL[e[0]][e[1]](), 0, px, py, e[0] === "water_foam");
  }
}
const run = (n: number, x: number, y: number, dx: number, dy: number) => Array.from({ length: n }, (_, i): [number, number] => [x + i * dx, y + i * dy]);

// a bend, a tee and an end in stone, with a lock and a quay
canal([...run(5, 0, 0, 1, 0), ...run(3, 4, 1, 0, 1), ...run(3, 2, -3, 0, 1)], "stone", 330, 480, { "1,0": ["canal_lock", 0], "3,0": ["canal_quay", 1], "4,3": ["canal_reeds", 1] });
// a cross in wood
canal([...run(5, -2, 0, 1, 0), ...run(2, 0, -2, 0, 1), ...run(2, 0, 1, 0, 1)], "wood", 900, 330, { "-2,0": ["canal_post", 1], "2,0": ["canal_reeds", 1] });
// a wide basin in earth, two arms, a pillar and its foam
canal([...run(3, 0, 0, 1, 0), ...run(3, 0, 1, 1, 0), ...run(3, 0, 2, 1, 0), ...run(3, 3, 1, 1, 0)], "earth", 1180, 900, { "1,1": ["water_foam", 0], "2,2": ["canal_reeds", 0], "5,1": ["canal_post", 1] });
lay(person, -90, 250, 800);
lay(person, -90, 760, 620);
await Deno.writeFile(Deno.args[0], await encodePng(out));
