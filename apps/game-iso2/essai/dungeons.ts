/**
 * The picture of the dungeons one under the other, headless, in the game's iso view:
 *   deno run -A --no-check --config deno.json apps/game-iso2/essai/dungeons.ts [out.png] [seed] [width] [ids,…]
 */
import { DUNGEONS } from "../../../libs/engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { dungeonPicture } from "../../../libs/engine/generator/voxelBuilding/dungeonScene.ts";
import { encodePng } from "../../../libs/engine/raster/png.ts";
import { Raster } from "../../../libs/engine/raster/raster.ts";

const out = Deno.args[0] ?? "dungeons.png", seed = Number(Deno.args[1] ?? 3), width = Number(Deno.args[2] ?? 1800);
const ids = Deno.args[3]?.split(",") ?? Object.keys(DUNGEONS);
const rows = ids.map((id) => dungeonPicture(id, seed, width).raster);
const W = Math.max(...rows.map((r) => r.width)), H = rows.reduce((n, r) => n + r.height, 0);
const sheet = new Raster(W, H);
for (let i = 0; i < W * H; i++) sheet.data.set([30, 32, 40, 255], i * 4);
let top = 0;
for (const p of rows) {
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
    const s = (y * p.width + x) * 4, d = ((y + top) * W + x) * 4, a = p.data[s + 3] / 255;
    for (let c = 0; c < 3; c++) sheet.data[d + c] = Math.round(p.data[s + c] * a + sheet.data[d + c] * (1 - a));
  }
  top += p.height;
}
Deno.writeFileSync(out, await encodePng(sheet));
console.log(out, W, H);
