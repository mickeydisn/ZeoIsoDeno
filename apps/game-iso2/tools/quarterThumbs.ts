/**
 * The pictures of the quarters in the window of the mayor: each quarter of the rules, grown to a middle size from its
 * config with a fixed seed, without the tall trees, cut close. Made again in one command, from the repository root:
 *
 *   deno run -A --no-lock apps/game-iso2/tools/quarterThumbs.ts
 *
 * Writes web/img/quarters/<build>.png and the list of those it could make (web/js/ui/town/mayorThumbs.json).
 */
import { applySufixFilter, sufixFilter } from "@iso-engine/asset/sufix.ts";
import { assetCellSize, assetImageCells, assetImageSrc, assetSrcPath, type TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { shapeOf } from "@iso-engine/asset/pixelCells.ts";
import { decodePng, encodePalettePng } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { type BuildingFiles, readLibrary } from "@iso-engine/generator/building/assemble/library.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { askUnits } from "@iso-engine/game/growing/land.ts";
import type { GrowAnswer, GrowsDef } from "@iso-engine/game/growing/types.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readAssetConfFiles, REPO_ROOT } from "../../../libs/server/asset/assetConfigFiles.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const OUT = `${REPO_ROOT}/apps/game-iso2/web/img/quarters`, LIST = `${REPO_ROOT}/apps/game-iso2/web/js/ui/town/mayorThumbs.json`;
/** Px of a picture, and its weight at most. */
const W = 300, H = 188, MOST = 25_000;
/** Units grown (the yard apart), sorts of pieces shown, seeds tried. */
const UNITS = 12, SORTS = 6, SEEDS = [1, 2, 3, 4];
/** The tall trees round the courts and the houses (generator/building/grow/layout.ts). */
const TREES = /garden-colombage-essai_(wall_1_0|corner_1_0|corner_2_0)/;
/** Half a tile at zoom 1, and one level of an item, px (as libs/web/gameUi/pictures/growPictures.ts). */
const SX = 32, SY = 16, UP = 39;

const folder = (dir: string): Record<string, unknown> =>
  Object.fromEntries([...Deno.readDirSync(`${REPO_ROOT}/iso-config/${dir}`)].filter((e) => e.name.endsWith(".json"))
    .map((e) => [e.name.slice(0, -5), JSON.parse(Deno.readTextFileSync(`${REPO_ROOT}/iso-config/${dir}/${e.name}`))]));

/** The quarter grown unit by unit, as the game does it: the yard first, then its own pieces in turn. */
export function grown(g: GrowsDef, cfg: ReturnType<typeof normalizeConfig>, seed: number): { units: number; tiles: LayoutTile[] } | null {
  const own = g.kinds.filter((k) => !k.way && !k.group && k.target !== "worker");
  const yard = own.find((k) => k.id === "yard"), pieces = own.filter((k) => k !== yard).slice(0, SORTS);
  let at: Extract<GrowAnswer, { ok: true }>;
  const first = grow(cfg, { config: g.config, seed, units: [], blocked: [], reach: g.reach });
  if (!first.ok) return null;
  at = first;
  const done: { kind: string; n: number }[] = [];
  const order = [...(yard ? [yard] : []), ...Array.from({ length: UNITS }, (_, i) => pieces[i % pieces.length])];
  for (const kind of pieces.length ? order : []) {
    const next = grow(cfg, { config: g.config, seed, from: { names: at.names, grown: at.grown, closed: at.closed, done }, units: askUnits(g, [kind.id]), blocked: [], reach: g.reach });
    if (next.ok) at = next, done.push({ kind: kind.id, n: 1 });
  }
  return { units: done.length, tiles: layoutOf(cfg, at.names, at.grown, at.closed) };
}

const groups: TypeAssetGroupConfig[] = (await readAssetConfFiles()).map((f) => f.config);
const labels = new Map(groups.flatMap((g) => (g.images ?? []).map((image, i) => [image.label, { g, image, i }] as const)));
const sheets = new Map<string, Promise<Raster>>();
const sheet = (src: string) => sheets.get(src) ?? sheets.set(src, Deno.readFile(`${REPO_ROOT}/${assetSrcPath(src)}`).then(decodePng)).get(src)!;

/** The tiles drawn one over the other, the far ones first, as one picture cut to what is drawn. */
export async function compose(tiles: LayoutTile[], hidden: RegExp | null = TREES): Promise<Raster> {
  const parts = [...tiles].sort((a, b) => b.x + b.y - (a.x + a.y)).flatMap((t) => t.items.flatMap((item) => {
    const [key, filter = ""] = item.key.split("#"), m = /^(.*)_(NE|NW|SE|SW)$/.exec(key);
    const found = labels.get(key) ?? (m ? labels.get(m[1]) : undefined);
    if (!found || hidden?.test(key)) return [];
    const { g, image, i } = found, { w, h } = assetCellSize(g), cells = assetImageCells(g.imgType, image, i);
    const cell = cells.find((c) => c.dir === (m?.[2] ?? "NE")) ?? cells[0];
    const [ax, ay] = cellAnchor(shapeOf(g, image), 1, 1), x = t.x + item.ox, y = t.y + item.oy;
    return [{ src: assetImageSrc(g, image), sx: cell.col * w, sy: cell.row * h, w, h, filter, x: Math.round((x - y) * SX * SHEET_SCALE - ax), y: Math.round((-(x + y) * SY - item.up * UP) * SHEET_SCALE - ay) }];
  }));
  const x0 = Math.min(...parts.map((p) => p.x)), y0 = Math.min(...parts.map((p) => p.y));
  const whole = new Raster(Math.max(...parts.map((p) => p.x + p.w)) - x0, Math.max(...parts.map((p) => p.y + p.h)) - y0);
  for (const p of parts) {
    const from = await sheet(p.src), cell = new Uint8ClampedArray(p.w * p.h * 4);
    for (let y = 0; y < p.h && p.sy + y < from.height; y++) cell.set(from.data.subarray(((p.sy + y) * from.width + p.sx) * 4, ((p.sy + y) * from.width + p.sx + p.w) * 4), y * p.w * 4);
    if (p.filter) applySufixFilter(cell, sufixFilter(p.filter));
    for (let y = 0; y < p.h; y++) {
      for (let x = 0; x < p.w; x++) {
        const s = (y * p.w + x) * 4, a = cell[s + 3] / 255;
        if (!a) continue;
        const d = ((p.y - y0 + y) * whole.width + p.x - x0 + x) * 4, under = whole.data[d + 3] / 255 * (1 - a), all = a + under;
        for (let c = 0; c < 3; c++) whole.data[d + c] = (cell[s + c] * a + whole.data[d + c] * under) / all;
        whole.data[d + 3] = all * 255;
      }
    }
  }
  return whole;
}

/** Cut to what is seen, made to fit the picture (each px the mean of those it covers), standing on its bottom. */
function fit(whole: Raster): Raster {
  let l = whole.width, t = whole.height, r = -1, b = -1;
  for (let y = 0; y < whole.height; y++) {
    for (let x = 0; x < whole.width; x++) {
      if (whole.data[(y * whole.width + x) * 4 + 3] < 20) continue;
      l = Math.min(l, x), r = Math.max(r, x), t = Math.min(t, y), b = Math.max(b, y);
    }
  }
  const cw = r - l + 1, ch = b - t + 1, k = Math.min(1, W / cw, H / ch), w = Math.round(cw * k), h = Math.round(ch * k);
  const out = new Raster(W, H), left = Math.floor((W - w) / 2), top = Math.floor((H - h) / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let n = 0, a = 0;
      const rgb = [0, 0, 0];
      for (let j = t + Math.floor(y / k); j < t + Math.min(ch, Math.floor((y + 1) / k)); j++) {
        for (let i = l + Math.floor(x / k); i < l + Math.min(cw, Math.floor((x + 1) / k)); i++) {
          const s = (j * whole.width + i) * 4, al = whole.data[s + 3];
          for (let c = 0; c < 3; c++) rgb[c] += whole.data[s + c] * al;
          a += al, n++;
        }
      }
      const d = ((top + y) * W + left + x) * 4;
      if (!a) continue;
      for (let c = 0; c < 3; c++) out.data[d + c] = rgb[c] / a;
      out.data[d + 3] = a / n;
    }
  }
  return out;
}

/** The picture in `most` colours at most (median cut); the alpha in a few steps. */
function fewer(image: Raster, most: number): Raster {
  const data = new Uint8ClampedArray(image.data), seen: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    data[i + 3] = Math.round(data[i + 3] / 85) * 85;
    if (data[i + 3]) seen.push(i);
    else data.fill(0, i, i + 4);
  }
  const boxes = [seen], wide = (box: number[]) => [0, 1, 2, 3].map((c) => {
    let lo = 255, hi = 0;
    for (const i of box) lo = Math.min(lo, data[i + c]), hi = Math.max(hi, data[i + c]);
    return [hi - lo, c];
  }).sort((a, b) => b[0] - a[0])[0];
  while (boxes.length < most - 1) {
    const ranked = boxes.map((box, n) => ({ n, box, side: wide(box) })).filter((x) => x.side[0] > 0).sort((a, b) => b.side[0] * Math.sqrt(b.box.length) - a.side[0] * Math.sqrt(a.box.length));
    if (!ranked.length) break;
    const { n, box, side: [, c] } = ranked[0];
    box.sort((a, b) => data[a + c] - data[b + c]);
    boxes.splice(n, 1, box.slice(0, box.length >> 1), box.slice(box.length >> 1));
  }
  for (const box of boxes) {
    const mean = [0, 1, 2, 3].map((c) => Math.round(box.reduce((n, i) => n + data[i + c], 0) / box.length));
    for (const i of box) data.set(mean, i);
  }
  const out = new Raster(image.width, image.height);
  out.data.set(data);
  return out;
}

if (import.meta.main) {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  const library = readLibrary({ graphs: folder("generator-building-graph"), kits: folder("asset-building-kit"), kits3d: folder("asset-voxel-building-kit"), buildings: folder("building-config") } as BuildingFiles);
  await Deno.mkdir(OUT, { recursive: true });
  const made: string[] = [];
  let weight = 0;
  for (const def of rules!.builds.filter((b) => b.grows)) {
    try {
      const cfg = normalizeConfig(structuredClone(library.configs[def.grows!.config]));
      // the seed that takes the most pieces, then the fewest tiles: the most built, the closest
      const best = SEEDS.flatMap((seed) => grown(def.grows!, cfg, seed) ?? []).sort((a, b) => b.units - a.units || a.tiles.length - b.tiles.length)[0];
      const picture = fit(await compose(best.tiles));
      let png = new Uint8Array();
      for (let colours = 255; colours > 16 && (!png.length || png.length > MOST); colours = Math.floor(colours * 0.7)) png = await encodePalettePng(fewer(picture, colours)) as Uint8Array<ArrayBuffer>;
      await Deno.writeFile(`${OUT}/${def.id}.png`, png);
      made.push(def.id), weight += png.length;
      console.log(`${def.id}: ${best.units} pieces, ${(png.length / 1000).toFixed(1)} Ko`);
    } catch (e) {
      console.log(`${def.id}: not made (${(e as Error).message})`);
    }
  }
  await Deno.writeTextFile(LIST, `${JSON.stringify(made)}\n`);
  console.log(`${made.length} pictures, ${(weight / 1000).toFixed(0)} Ko in all`);
}
