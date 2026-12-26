/// <reference lib="dom" />
/**
 * The picture of a growing building (`BuildDef.grows`): its own start house, grown from its config with a fixed seed
 * and drawn from the sheets of its items. Made once for a config; a new growing build needs nothing by hand. The same
 * for one kind grown in it: one whole unit of its tiles.
 */
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import { applySufixFilter, sufixFilter } from "@iso-engine/asset/sufix.ts";
import { assetCellSize, assetImageCells, assetImageSrc, assetSrcPath, type TypeAssetGroupConfig, type TypeAssetImageConfig } from "@iso-engine/asset/sheetConfig.ts";
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { isPhone, needsStrips, rowsOver, STRIP_ROWS } from "@iso-engine/asset/tallSheet.ts";
import { decodePngStrips, pngHeaderSize } from "@iso-engine/raster/png.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import { cap } from "@iso-engine/generator/building/grow/researchTiles.ts";
import { familyOf } from "@iso-engine/generator/building/grow/siteFamilies.ts";
import type { GrowCell } from "@iso-engine/game/growTypes.ts";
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

const configList = () => configs ??= json<BuildingConfig[]>("/building-config/api/buildings");

/** Kinds shown as several of their tile, two by two, each with its look: their one tile alone is that of another kind. */
const HEAPS: Record<string, number[]> = { stock: [2, 0, 0, 1] };

/**
 * One whole unit of a kind, from its tiles in the config: `<Kind>Lone0…` (or look `A`, or `Line` for a passage) laid out on its width, else the
 * one tile of `<Kind>Single`. Empty: the config has no tile of it. Pure.
 */
export function kindLayout(cfg: BuildingConfig, target: string): LayoutTile[] {
  const tiles = new Set([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => t.name));
  // a passage house alone is a house of its row: it is shown between two others, open
  const kind = familyOf(cfg)?.family.kinds[target], look = [...(kind?.between ? ["Line"] : []), "Lone", "A"].find((l) => tiles.has(`${cap(target)}${l}0`) || tiles.has(`${cap(target)}${l}`));
  const names: string[] = [], looks: number[] = [];
  const court = target === "FP";
  // the court has no unit of its own: a square of its open tile, one of each look, with the ornament of its workers in
  // front, which tells one quarter from another
  if (court && !tiles.has("YardIn")) return [];
  if (court) names.push(tiles.has("WorkerSingle") ? "WorkerSingle" : "YardIn", "YardIn", "YardIn", "YardIn"), looks.push(0, 1, 2, 0);
  else if (look) {
    for (let i = 0; tiles.has(`${cap(target)}${look}${i}`); i++) names.push(`${cap(target)}${look}${i}`);
    if (!names.length) names.push(`${cap(target)}${look}`);
  } else if (tiles.has(`${cap(target)}Single`)) {
    looks.push(...HEAPS[target] ?? [0]);
    names.push(...looks.map(() => `${cap(target)}Single`));
  }
  const width = court || HEAPS[target] ? 2 : kind?.w ?? 1;
  return layoutOf(cfg, names, names.map((_, i): GrowCell => [i % width, Math.floor(i / width), i, 0, looks[i] ?? 0]));
}

const walks = new Map<string, boolean | null>();
const loaded = new Map<string, BuildingConfig>();

/** The configs when they are at hand without the page asking for them (the tests). */
export function knowConfigs(all: readonly BuildingConfig[]): void {
  for (const c of all) loaded.set(c.id!, c);
  walks.clear();
}

/** Can one walk on a kind's unit, but for one thing that stands in it (`t.walk` of the layout: the ground the game lets people cross)? */
const openUnit = (cfg: BuildingConfig | undefined, target: string): boolean | null => {
  const tiles = cfg ? kindLayout(normalizeConfig(structuredClone(cfg)), target) : [];
  return tiles.length ? tiles.filter((t) => t.walk).length * 2 > tiles.length : null;
};

/** The same for a config of the game; null while it is read (`arrived` is told once), or with no tile of the kind. */
export function kindWalk(config: string, target: string, arrived: () => void): boolean | null {
  const key = `${config}:${target}`;
  if (walks.has(key)) return walks.get(key)!;
  const here = loaded.get(config);
  walks.set(key, here ? openUnit(here, target) : null);
  if (!here) {
    configList().then((all) => {
      walks.set(key, openUnit(all.find((c) => c.id === config), target));
      arrived();
    }).catch((e) => console.warn("Piece ground not read:", e));
  }
  return walks.get(key)!;
}

/** The start house of a growing build, as it is when nothing was grown; null while it is being read. */
export function startLayout(def: BuildDef): LayoutTile[] | null {
  const g = def.grows;
  if (!g) return null;
  if (!layouts.has(g.config)) {
    layouts.set(g.config, configList().then((all) => {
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
    const file = await r.blob(), mine = parts.filter((p) => p.src === src);
    for (const p of mine) p.img = Object.assign(document.createElement("canvas"), { width: p.w, height: p.h });
    const size = pngHeaderSize(new Uint8Array(await file.slice(0, 24).arrayBuffer()));
    if (needsStrips(size, isPhone(navigator.userAgent, navigator.maxTouchPoints))) {
      // a tall picture on a phone: each strip is cut by the parts it crosses, then closed
      await decodePngStrips(file, STRIP_ROWS, async (top, height, rgba, width) => {
        const strip = await createImageBitmap(new ImageData(rgba, width, height));
        for (const p of mine) {
          const rows = rowsOver({ top, height }, p.sy, p.h);
          if (rows) p.img!.getContext("2d", { willReadFrequently: true })!.drawImage(strip, p.sx, rows[0] - top, p.w, rows[1] - rows[0], 0, rows[0] - p.sy, p.w, rows[1] - rows[0]);
        }
        strip.close();
      });
      continue;
    }
    // decoded beside the page, not during a picture
    const sheet = await createImageBitmap(file);
    for (const p of mine) p.img!.getContext("2d", { willReadFrequently: true })!.drawImage(sheet, p.sx, p.sy, p.w, p.h, 0, 0, p.w, p.h);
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

/** The picture of one kind of a growing config, or null (being made, or no tile of it); `arrived` is told once. */
export function kindPicture(config: string, target: string, arrived: () => void): string | null {
  const key = `${config}:${target}`;
  if (!pictures.has(key)) {
    pictures.set(key, null);
    // one picture after the other, so the window stays light
    const made = last.catch(() => {}).then(configList).then((all) => {
      const found = all.find((c) => c.id === config);
      return found ? draw(kindLayout(normalizeConfig(structuredClone(found)), target)) : null;
    });
    last = made;
    made.then((url) => {
      pictures.set(key, url);
      if (url) arrived();
    }, (e) => console.warn("Piece picture not made:", e));
  }
  return pictures.get(key) ?? null;
}

/** The picture of a few things of the world by their labels in the Asset Manager (a way, a bridge, a cart), or null while it is made. */
export function labelsPicture(tiles: readonly { label: string; x: number; y: number }[], arrived: () => void): string | null {
  const key = `labels:${JSON.stringify(tiles)}`;
  if (!pictures.has(key)) {
    pictures.set(key, null);
    const made = last.catch(() => {}).then(() => draw(tiles.map(({ label, x, y }) => ({ x, y, items: [{ key: label, up: 0, ox: 0, oy: 0 }], solid: null }))));
    last = made;
    made.then((url) => {
      pictures.set(key, url);
      if (url) arrived();
    }, (e) => console.warn("Picture not made:", e));
  }
  return pictures.get(key) ?? null;
}
