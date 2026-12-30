/**
 * The ways up to a high bridge beside a person, straight from their figures, each hung on a bank of the height it
 * climbs: on the two near sides (seen full) and on a far side (only what stands over the edge). Sheet px (twice zoom 1).
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/waysBoard.ts <out.png>`
 */
import { encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { astronautAnims } from "@iso-engine/asset/isoLife/living/people.ts";
import { renderCell } from "@iso-engine/asset/isoLife/sheet.ts";
import { box, type Poly, shift } from "@iso-engine/asset/isoLife/solid.ts";
import { overEdge, WAYS_UP } from "@iso-engine/asset/isoLife/ways/waysUp.ts";

const person = astronautAnims()[0].draw(0), CELL = { w: 256, h: 340, cy: 120 };
const W = 1800, H = 1500, out = new Raster(W, H);
for (let i = 0; i < W * H; i++) out.data.set([96, 168, 200, 255], i * 4);

/** Lays figures over the board, the centre of their tile at (px, py). */
function lay(faces: Poly[], heading: number, px: number, py: number) {
  const cell = renderCell(faces, heading, CELL), [left, top] = [px - CELL.w / 2, py - CELL.cy];
  for (let y = 0; y < CELL.h; y++) {
    for (let x = 0; x < CELL.w; x++) {
      const k = (y * CELL.w + x) * 4, a = cell.data[k + 3] / 255, X = left + x, Y = top + y;
      if (!a || X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const d = (Y * W + X) * 4;
      for (let n = 0; n < 3; n++) out.data[d + n] = out.data[d + n] * (1 - a) + cell.data[k + n] * a;
    }
  }
}

/** A block of bank `n` levels high with `label` on its side `heading`, a person on top. */
function piece(label: string, n: number, heading: number, px: number, py: number) {
  const block = [...box([0, 0, -13 * n - 1], [90.5, 90.5, 26 * n], 0xa9743f), ...box([0, 0, -1], [90.5, 90.5, 2], 0x86c455)];
  lay(block, 0, px, py);
  lay(heading < 180 ? overEdge(WAYS_UP[label]()) : WAYS_UP[label](), heading, px, py);
  lay(shift(person, [-18, 14, 0]), -90, px, py);
}

const ROWS: [string, number][][] = [
  [["stairs_wood", 1], ["stairs_stone", 1], ["ramp_block", 1], ["bank_stone", 1], ["ladder_up3", 3]],
  [1, 2, 3, 4, 5].map((n): [string, number] => [`abutment_stone_up${n}`, n]),
  [1, 2, 3, 4, 5].map((n): [string, number] => [`abutment_wood_up${n}`, n]),
];
ROWS.forEach((row, r) =>
  row.forEach(([label, n], i) => {
    // towards -x (seen from the front) on the left, towards -y under it, a far side last
    const x = 130 + 340 * i;
    piece(label, n, 180, x, 130 + 420 * r);
    piece(label, n, 270, x + 150, 130 + 420 * r);
    if (r === 0) piece(label, n, 0, x + 75, 340);
  })
);
await Deno.writeFile(Deno.args[0], await encodePng(out));
