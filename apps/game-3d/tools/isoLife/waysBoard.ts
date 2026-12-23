/**
 * The ways up to a high bridge beside a person, straight from their figures: the bank of a rail climbing tile after
 * tile to its abutment, and the stairs, ramps and ladders of 1 to 3 levels. Sheet px (twice the screen of zoom 1).
 * `deno run -A --no-lock apps/game-3d/tools/isoLife/waysBoard.ts <out.png>`
 */
import { encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { astronautAnims } from "@iso-engine/asset/isoLife/people.ts";
import { renderCell } from "@iso-engine/asset/isoLife/sheet.ts";
import { type Poly, shift } from "@iso-engine/asset/isoLife/solid.ts";
import { WAYS_UP } from "@iso-engine/asset/isoLife/waysUp.ts";

const person = astronautAnims()[0].draw(0), CELL = { w: 192, h: 320 };
const W = 1600, H = 1100, out = new Raster(W, H);
for (let i = 0; i < W * H; i++) out.data.set([150, 196, 104, 255], i * 4);

/** Lays a cell over the board, its centre of the tile at (px, py). */
function lay(faces: Poly[], heading: number, px: number, py: number) {
  const cell = renderCell(faces, heading, CELL), [left, top] = [px - 96, py - 250];
  for (let y = 0; y < CELL.h; y++) {
    for (let x = 0; x < CELL.w; x++) {
      const k = (y * CELL.w + x) * 4, a = cell.data[k + 3] / 255, X = left + x, Y = top + y;
      if (!a || X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const d = (Y * W + X) * 4;
      for (let n = 0; n < 3; n++) out.data[d + n] = out.data[d + n] * (1 - a) + cell.data[k + n] * a;
    }
  }
}
/** The screen of the ground point (x, y), in tiles of 128 x 64 sheet px. */
const at = (x: number, y: number): [number, number] => [Math.round(64 * (x - y)), Math.round(-32 * (x + y))];

// the rail bank: six half levels up to the flat and the abutment, along +x, a person at its foot
const line = [0, 1, 2, 3, 4, 5].map((k) => `bank_rail_ramp_${k}`).concat("bank_rail_flat_3", "abutment_3");
for (let i = line.length - 1; i >= 0; i--) {
  const [x, y] = at(i, 0);
  lay(WAYS_UP[line[i]](), 0, 150 + x, 620 + y);
}
lay(person, -90, 150 + at(2, -1)[0], 620 + at(2, -1)[1]);
// the other ways, by rows: 1, 2, 3 levels, each with a person beside
["stairs_wood", "stairs_stone", "abutment", "ladder"].forEach((name, row) =>
  [1, 2, 3].forEach((n, i) => lay([...WAYS_UP[`${name}_${n}`](), ...shift(person, [0, -62, 0])], 0, 800 + 210 * i + (row % 2) * 90, 250 + 230 * row))
);
[0, 1, 2].forEach((k) => lay([...WAYS_UP[`ramp_cart_${k}`](), ...shift(person, [0, -62, 0])], 0, 140 + 150 * k, 1060 - 40 * k));
await Deno.writeFile(Deno.args[0], await encodePng(out));
