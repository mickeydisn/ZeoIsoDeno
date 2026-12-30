/**
 * Comparison board of a Voxel Environment sheet (STORY steps 2 to 4): for
 * each row, the old asset of the same label (without `vox_`, found in
 * iso-config/asset-manager) on the left, the new one on the right, both NE,
 * the label under them. To judge size, silhouette and foot without the app.
 *
 *   deno run -A agent-tools/pictures/voxel-env/compare.ts <Sheet> <out.png> [all]
 *
 * `all`: the 4 directions of the new asset instead of the old one.
 */
import { Raster } from "../../../libs/engine/raster/raster.ts";
import { decodePng, encodePng } from "../../../libs/engine/raster/png.ts";
import { checkModel, checkSheet } from "../../../libs/engine/asset/voxelEnv/conf.ts";
import { generateModel } from "../../../libs/engine/asset/voxelEnv/generate.ts";
import { renderMesh } from "../../../libs/engine/asset/voxelEnv/render.ts";
import { renderDirections } from "../../../libs/engine/asset/voxelEnv/sheet.ts";
import { tileDiamond } from "../../../libs/engine/iso/tileOutline.ts";
import type { ModelConf } from "../../../libs/engine/asset/voxelEnv/types.ts";

const ROOT = new URL("../../../", import.meta.url);
const read = (rel: string) => Deno.readTextFile(new URL(rel, ROOT));
const [sheetName, out = "compare.png", mode] = Deno.args;
if (!sheetName) throw new Error("usage: compare.ts <Sheet> <out.png> [all]");
const W = 192, H = 224, LABEL_H = 16;

// ---------- configs ----------
const models: Record<string, ModelConf> = {};
for await (const e of Deno.readDir(new URL("iso-config/asset-voxel-env/models/", ROOT))) {
  if (!e.name.endsWith(".json")) continue;
  const { conf, problems } = checkModel(JSON.parse(await read(`iso-config/asset-voxel-env/models/${e.name}`)));
  if (problems.length) console.warn(e.name, problems);
  models[e.name.slice(0, -5)] = conf;
}
const { conf: sheet, problems } = checkSheet(JSON.parse(await read(`iso-config/asset-voxel-env/sheets/${sheetName}.json`)));
if (problems.length) console.warn(sheetName, problems);

/** Old assets by label: their sheet's PNG and row. */
const old = new Map<string, { src: string; row: number }>();
for await (const e of Deno.readDir(new URL("iso-config/asset-manager/", ROOT))) {
  if (!e.name.startsWith("Nature") || !e.name.endsWith(".json")) continue;
  const c = JSON.parse(await read(`iso-config/asset-manager/${e.name}`));
  c.images.forEach((im: { label: string; row?: number }, i: number) => old.set(im.label, { src: c.src, row: im.row ?? i }));
}
const pngs = new Map<string, Raster>();
async function oldCell(label: string): Promise<Raster | null> {
  const o = old.get(label.replace(/^vox_/, ""));
  if (!o) return null;
  if (!pngs.has(o.src)) pngs.set(o.src, await decodePng(await Deno.readFile(new URL(`img/asset-opti/${o.src}`, ROOT))));
  return pngs.get(o.src)!.crop(0, o.row * H, W, H);
}

// ---------- a tiny 3x5 font ----------
const GLYPHS: Record<string, string> = {
  a: "010101111101101", b: "110101110101110", c: "011100100100011", d: "110101101101110", e: "111100110100111",
  f: "111100110100100", g: "011100101101011", h: "101101111101101", i: "111010010010111", j: "001001001101010",
  k: "101101110101101", l: "100100100100111", m: "101111111101101", n: "110101101101101", o: "010101101101010",
  p: "110101110100100", q: "010101101110011", r: "110101110101101", s: "011100010001110", t: "111010010010010",
  u: "101101101101111", v: "101101101101010", w: "101101111111101", x: "101101010101101", y: "101101010010010",
  z: "111001010100111", "0": "111101101101111", "1": "010110010010111", "2": "110001010100111", "3": "110001010001110",
  "4": "101101111001001", "5": "111100110001110", "6": "011100111101111", "7": "111001010010010", "8": "111101111101111",
  "9": "111101111001110", "_": "000000000000111", "-": "000000111000000",
};
function text(img: Raster, s: string, x: number, y: number, k = 2) {
  [...s.toLowerCase()].forEach((ch, n) => {
    const g = GLYPHS[ch];
    if (!g) return;
    for (let j = 0; j < 5; j++) {
      for (let i = 0; i < 3; i++) {
        if (g[j * 3 + i] !== "1") continue;
        for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) {
          const px = x + (n * 4 + i) * k + a, py = y + j * k + b;
          if (px >= 0 && py >= 0 && px < img.width && py < img.height) img.data.set([230, 230, 210, 255], (py * img.width + px) * 4);
        }
      }
    }
  });
}

// ---------- the board ----------
const all = mode === "all";
const perLine = all ? 2 : 4;
const cols = all ? 4 : 2;
const lines = Math.ceil(sheet.rows.length / perLine);
const board = new Raster(perLine * cols * W, lines * (H + LABEL_H));
for (let i = 0; i < board.data.length; i += 4) board.data.set([58, 62, 52, 255], i);
const over = (src: Raster, x: number, y: number) => board.draw(src, { x: 0, y: 0, w: src.width, h: src.height }, [1, 0, 0, 1, x, y]);
function tile(x: number, y: number) {
  const d = tileDiamond();
  for (let k = 0; k < 4; k++) {
    const a = d[k], b = d[(k + 1) % 4];
    for (let t = 0; t <= 128; t++) {
      const px = Math.floor(x + a.x + ((b.x - a.x) * t) / 128), py = Math.floor(y + a.y + ((b.y - a.y) * t) / 128);
      board.data.set([90, 100, 85, 255], (py * board.width + px) * 4);
    }
  }
}
for (const [i, row] of sheet.rows.entries()) {
  const x0 = (i % perLine) * cols * W, y0 = Math.floor(i / perLine) * (H + LABEL_H);
  const model = models[row.model];
  for (let c = 0; c < cols; c++) tile(x0 + c * W, y0);
  if (all) {
    if (model) renderDirections(generateModel(model, row.seed, row.overrides)).forEach((cell, c) => over(cell, x0 + c * W, y0));
  } else {
    const o = await oldCell(row.label);
    if (o) over(o, x0, y0);
    if (model) over(renderMesh(generateModel(model, row.seed, row.overrides)), x0 + W, y0);
  }
  text(board, row.label.replace(/^vox_/, "") + (model ? "" : " no model"), x0 + 6, y0 + H + 2);
}
await Deno.writeFile(out, await encodePng(board));
console.log("written", out, sheet.rows.length, "rows");
