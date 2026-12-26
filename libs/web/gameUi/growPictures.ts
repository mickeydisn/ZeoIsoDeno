/// <reference lib="dom" />
/**
 * The picture of a growing building (`BuildDef.grows`): its own start house, grown from its config with a fixed seed
 * and drawn from the sheets of its items. Made once for a config; a new growing build needs nothing by hand.
 */
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import { applySufixFilter, sufixFilter } from "@iso-engine/asset/sufix.ts";
import { assetCellSize, assetImageCells, assetImageSrc, assetSrcPath, type TypeAssetGroupConfig, type TypeAssetImageConfig } from "@iso-engine/asset/sheetConfig.ts";
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import type { BuildDef } from "@iso-engine/game/types.ts";

type Group = TypeAssetGroupConfig & { anchor?: [number, number] };
type Image_ = TypeAssetImageConfig & { anchor?: [number, number] };

/** Half a tile at zoom 1, and one level of an item, px. */
const SX = 32, SY = 16, UP = 39;

const json = <T>(url: string): Promise<T> => fetch(url, { cache: "no-store" }).then((r) => r.ok ? r.json() : Promise.reject(new Error(`status ${r.status}`)));
let configs: Promise<BuildingConfig[]> | null = null, groups: Promise<Group[]> | null = null;

const layouts = new Map<string, Promise<LayoutTile[]>>();
const known = new Map<string, LayoutTile[]>();
const pictures = new Map<string, string | null>();

/** The start house of a growing build, as it is when nothing was grown; null while it is being read. */
export function startLayout(def: BuildDef): LayoutTile[] | null {
  const g = def.grows;
  if (!g) return null;
  if (!layouts.has(g.config)) {
    layouts.set(g.config, (configs ??= json<BuildingConfig[]>("/building-config/api/buildings")).then((all) => {
      const found = all.find((c) => c.id === g.config);
      if (!found) return [];
      const cfg = normalizeConfig(structuredClone(found)), a = grow(cfg, { config: g.config, seed: 1, units: [], blocked: [], reach: g.reach });
      const tiles = a.ok ? layoutOf(cfg, a.names, a.grown, a.closed) : [];
      known.set(g.config, tiles);
      return tiles;
    }));
    layouts.get(g.config)!.catch((e) => console.warn("Start house not made:", e));
  }
  return known.get(g.config) ?? null;
}

/** Cuts the cell of each part, one sheet after the other: open together, those of one house take hundreds of megabytes. */
async function cutParts(parts: { src: string; img?: HTMLCanvasElement; sx: number; sy: number; w: number; h: number }[]): Promise<void> {
  for (const src of new Set(parts.map((p) => p.src))) {
    const r = await fetch(`/${assetSrcPath(src)}`);
    if (!r.ok) throw new Error(`${src}: status ${r.status}`);
    // decoded beside the page, not during a picture
    const sheet = await createImageBitmap(await r.blob());
    for (const p of parts) {
      if (p.src !== src) continue;
      p.img = Object.assign(document.createElement("canvas"), { width: p.w, height: p.h });
      p.img.getContext("2d", { willReadFrequently: true })!.drawImage(sheet, p.sx, p.sy, p.w, p.h, 0, 0, p.w, p.h);
    }
    sheet.close();
  }
}

async function draw(tiles: LayoutTile[]): Promise<string | null> {
  const all = await (groups ??= json<Group[]>(ASSET_CONFIG_URL));
  const labels = new Map<string, { g: Group; image: Image_; i: number }>();
  for (const g of all) (g.images ?? []).forEach((image: Image_, i) => labels.set(image.label, { g, image, i }));
  const parts: { src: string; img?: HTMLCanvasElement; sx: number; sy: number; w: number; h: number; x: number; y: number; filter: string }[] = [];
  // the far tiles first, and each pile from the ground up
  for (const t of [...tiles].sort((a, b) => b.x + b.y - (a.x + a.y))) {
    for (const item of t.items) {
      const [key, filter = ""] = item.key.split("#"), m = /^(.*)_(NE|NW|SE|SW)$/.exec(key);
      const found = labels.get(key) ?? (m ? labels.get(m[1]) : undefined);
      if (!found) continue;
      const { g, image, i } = found, { w, h } = assetCellSize(g), cells = assetImageCells(g.imgType, image, i);
      const at = cells.find((c) => c.dir === (m?.[2] ?? "NE")) ?? cells[0];
      const centre = image.anchor ?? (g.anchor ? [g.anchor[0], g.anchor[1] - 32] as [number, number] : undefined);
      const [ax, ay] = cellAnchor(centre ? { cw: w, ch: h, centre } : { cw: w, ch: h }, 1, 1);
      const x = t.x + item.ox, y = t.y + item.oy;
      parts.push({
        src: assetImageSrc(g, image), sx: at.col * w, sy: at.row * h, w, h, filter,
        x: (x - y) * SX * SHEET_SCALE - ax, y: (-(x + y) * SY - item.up * UP) * SHEET_SCALE - ay,
      });
    }
  }
  if (!parts.length) return null;
  await cutParts(parts);
  const x0 = Math.min(...parts.map((p) => p.x)), y0 = Math.min(...parts.map((p) => p.y));
  const whole = document.createElement("canvas");
  whole.width = Math.ceil(Math.max(...parts.map((p) => p.x + p.w)) - x0), whole.height = Math.ceil(Math.max(...parts.map((p) => p.y + p.h)) - y0);
  const g = whole.getContext("2d", { willReadFrequently: true })!;
  for (const p of parts) {
    // a tint of the config (`#h30_s80`): on its own cell, as the scene does
    if (p.filter) {
      const o = p.img!.getContext("2d", { willReadFrequently: true })!, px = o.getImageData(0, 0, p.w, p.h);
      if (applySufixFilter(px.data, sufixFilter(p.filter))) o.putImageData(px, 0, 0);
    }
    g.drawImage(p.img!, p.x - x0, p.y - y0);
  }
  // cut to what is drawn, in a square, standing on its bottom
  const data = g.getImageData(0, 0, whole.width, whole.height).data;
  let l = whole.width, t = whole.height, r = -1, b = -1;
  for (let y = 0; y < whole.height; y++) {
    for (let x = 0; x < whole.width; x++) {
      if (data[(y * whole.width + x) * 4 + 3] < 20) continue;
      l = Math.min(l, x), r = Math.max(r, x), t = Math.min(t, y), b = Math.max(b, y);
    }
  }
  if (r < 0) return null;
  const w = r - l + 1, h = b - t + 1, side = Math.max(w, h), k = Math.min(1, 192 / side);
  const out = document.createElement("canvas");
  out.width = out.height = Math.round(side * k);
  out.getContext("2d")!.drawImage(whole, l, t, w, h, (side - w) / 2 * k, (side - h) * k, w * k, h * k);
  return out.toDataURL();
}

let last: Promise<unknown> = Promise.resolve();
/** The picture of a growing build, or null while it is made; `arrived` is told once. */
export function growPicture(def: BuildDef, arrived: () => void): string | null {
  const g = def.grows!;
  if (!pictures.has(g.config)) {
    pictures.set(g.config, null);
    startLayout(def);
    // one house after the other
    const made = Promise.all([layouts.get(g.config)!, last.catch(() => {})]).then(([tiles]) => draw(tiles));
    last = made;
    made.then((url) => {
      pictures.set(g.config, url);
      arrived();
    }, (e) => console.warn("Building picture not made:", e));
  }
  return pictures.get(g.config) ?? null;
}
