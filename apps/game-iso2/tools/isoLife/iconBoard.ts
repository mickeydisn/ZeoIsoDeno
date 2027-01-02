/**
 * Every icon on a grey dialog and, under it, the small one on a belt.
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/iconBoard.ts <out.png>`
 */
import { encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { iconCell, ICONS } from "@iso-engine/asset/isoLife/icons/icons.ts";

const ids = Object.keys(ICONS), COLS = 14, W = 84, H = 92;
const out = new Raster(COLS * W, Math.ceil(ids.length / COLS) * H);

function paste(cell: Raster, left: number, top: number, k: number) {
  for (let y = 0; y < cell.height * k; y++) {
    for (let x = 0; x < cell.width * k; x++) {
      const s = (Math.floor(y / k) * cell.width + Math.floor(x / k)) * 4, d = ((top + y) * out.width + left + x) * 4, a = cell.data[s + 3] / 255;
      for (let c = 0; c < 3; c++) out.data[d + c] = out.data[d + c] * (1 - a) + cell.data[s + c] * a;
    }
  }
}

for (let i = 0; i < out.data.length; i += 4) out.data.set([92, 96, 104, 255], i);
ids.forEach((id, n) => {
  const x = (n % COLS) * W, y = Math.floor(n / COLS) * H;
  paste(iconCell(id, 64), x + 10, y + 2, 1);
  for (let j = 68; j < 90; j++) for (let i = 30; i < 54; i++) out.data.set([60, 64, 72, 255], ((y + j) * out.width + x + i) * 4);
  paste(iconCell(id, 20), x + 32, y + 69, 1);
});
await Deno.writeFile(Deno.args[0], await encodePng(out));
console.log(ids.join(" "));
