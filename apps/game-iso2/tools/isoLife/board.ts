/**
 * A contact board of the life sheets on iso grass, to judge them at the
 * game's size (cells drawn at half size) and 3 times bigger.
 * `deno run -A --no-lock apps/game-iso2/tools/isoLife/board.ts <layout.json> <out.png>`
 * Layout: { w, h, items: [{ png, cw, ch, col, row, x, y, k }] }: (x, y) is where
 * the tile's centre goes, k the zoom over the game's size.
 */
import { decodePng, encodePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";

interface Item {
  png: string;
  cw: number;
  ch: number;
  col: number;
  row: number;
  x: number;
  y: number;
  k: number;
  /** The tile's centre from the cell's top (default ch - 40). */
  cy?: number;
}

const layout: { w: number; h: number; items: Item[] } = JSON.parse(await Deno.readTextFile(Deno.args[0]));
const out = new Raster(layout.w, layout.h);
for (let y = 0; y < out.height; y++) {
  for (let x = 0; x < out.width; x++) {
    // tiles of 64 x 32 px in two greens
    const i = Math.floor((x / 64 + y / 32)), j = Math.floor((x / 64 - y / 32));
    out.data.set((i + j) & 1 ? [118, 164, 74, 255] : [126, 173, 80, 255], (y * out.width + x) * 4);
  }
}

const sheets = new Map<string, Raster>();
for (const it of layout.items) {
  if (!sheets.has(it.png)) sheets.set(it.png, await decodePng(await Deno.readFile(it.png)));
  const src = sheets.get(it.png)!, k = it.k / 2, w = Math.round(it.cw * k), h = Math.round(it.ch * k);
  const left = Math.round(it.x - (it.cw / 2) * k), top = Math.round(it.y - (it.cy ?? it.ch - 40) * k);
  const S = 3;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (left + x < 0 || top + y < 0 || left + x >= out.width || top + y >= out.height) continue;
      let r = 0, g = 0, b = 0, a = 0;
      for (let v = 0; v < S; v++) {
        for (let u = 0; u < S; u++) {
          const sx = it.col * it.cw + Math.floor((x + (u + 0.5) / S) / k), sy = it.row * it.ch + Math.floor((y + (v + 0.5) / S) / k);
          if (sx >= src.width || sy >= src.height) continue;
          const p = (sy * src.width + sx) * 4, pa = src.data[p + 3];
          r += src.data[p] * pa, g += src.data[p + 1] * pa, b += src.data[p + 2] * pa, a += pa;
        }
      }
      if (!a) continue;
      const d = ((top + y) * out.width + left + x) * 4, alpha = a / (S * S * 255);
      for (const [c, value] of [r / a, g / a, b / a].entries()) out.data[d + c] = out.data[d + c] * (1 - alpha) + value * alpha;
    }
  }
}
await Deno.writeFile(Deno.args[1], await encodePng(out));
