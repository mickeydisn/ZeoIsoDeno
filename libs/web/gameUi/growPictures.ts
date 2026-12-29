/// <reference lib="dom" />
/**
 * The picture of a growing building (`BuildDef.grows`): its own start house, grown from its config with a fixed seed
 * and drawn from the sheets of its items. Made once for a config; a new growing build needs nothing by hand. The same
 * for one kind grown in it: one whole unit of its tiles.
 */
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import { applySufixFilter, sufixFilter } from "@iso-engine/asset/sufix.ts";
import { assetCellSize, assetImageCells, assetImageSrc, assetSrcPath, reducedSrcPath, type TypeAssetGroupConfig, type TypeAssetImageConfig } from "@iso-engine/asset/sheetConfig.ts";
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { reducedCell, shapeOf } from "@iso-engine/asset/pixelCells.ts";
import { isPhone, needsStrips, rowsOver, STRIP_ROWS } from "@iso-engine/asset/tallSheet.ts";
import { decodePngStrips, pngHeaderSize } from "@iso-engine/raster/png.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import { type Core, shapeBodies } from "@iso-engine/generator/building/grow/research/bodies.ts";
import { shapeSlim, slimExample } from "@iso-engine/generator/building/grow/research/slim.ts";
import { cap } from "@iso-engine/generator/building/grow/research/researchTiles.ts";
import { drawingsOf } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import { familyOf } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { GrowCell } from "@iso-engine/game/growTypes.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import type { BuildDef } from "@iso-engine/game/types.ts";
import { growConfigs } from "../growConfigs.ts";

type Group = TypeAssetGroupConfig & { anchor?: [number, number] };
type Image_ = TypeAssetImageConfig & { anchor?: [number, number] };

/** Half a tile at zoom 1, and one level of an item, px. */
const SX = 32, SY = 16, UP = 39;

const json = <T>(url: string): Promise<T> => fetch(url, { cache: "no-store" }).then((r) => r.ok ? r.json() : Promise.reject(new Error(`status ${r.status}`)));
let groups: Promise<Group[]> | null = null;

const layouts = new Map<string, Promise<LayoutTile[]>>();
const known = new Map<string, LayoutTile[]>();
const pictures = new Map<string, string | null>();

const configOf = (id: string) => growConfigs(id).then((all) => all.get(id));

/** Rows of hall shown behind a head. */
const PIECE = 2;
/** Kinds shown as several of their tile, two by two, each with its look: their one tile alone is that of another kind. */
const HEAPS: Record<string, number[]> = { stock: [2, 0, 0, 1] };

/**
 * One whole unit of a kind, from its tiles in the config: `<Kind>Lone0…` (or look `A`, or `Line` for a passage) laid out on its width, else the
 * one tile of `<Kind>Single`. A head stands before a short piece of its hall. Empty: the config has no tile of it. Pure.
 */
export function kindLayout(cfg: BuildingConfig, target: string): LayoutTile[] {
  const { names, cells } = kindCells(cfg, target);
  return layoutOf(cfg, names, cells);
}

/** The tiles of `kindLayout` and where each stands, for who wants to lay them another way (turned). Pure. */
export function kindCells(cfg: BuildingConfig, asked: string): { names: string[]; cells: GrowCell[] } {
  // a kind that became another one is drawn as it
  const target = drawingsOf(familyOf(cfg)?.family, asked)[0];
  const tiles = new Set([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => t.name));
  // a passage house alone is a house of its row: it is shown between two others, open
  const kind = familyOf(cfg)?.family.kinds[target], look = [...(kind?.between ? ["Line"] : []), "Lone", "A"].find((l) => tiles.has(`${cap(target)}${l}0`) || tiles.has(`${cap(target)}${l}`));
  // a slim house is shown as its trade alone, two by two
  if (kind?.how === "slim") {
    const laid = shapeSlim(slimExample([target], "I")).tiles;
    if (laid.every((t) => tiles.has(t.name))) return { names: laid.map((t) => t.name), cells: laid.map((t, i): GrowCell => [t.x, t.y, i, t.turn, 0]) };
  }
  // a head ends a wing: it is shown with a short piece of its hall behind it
  const bodies = familyOf(cfg)?.family.bodies, rows = bodies?.[target]?.head;
  if (bodies && rows) {
    const line = new Map(Array.from({ length: rows + PIECE }, (_, y): [string, Core] => [`0,${y}`, { kind: target, unit: 0, ...(y < rows ? { head: y } : {}) }]));
    const laid = [...shapeBodies(line, bodies).tiles];
    if (laid.every(([, t]) => tiles.has(t.name))) return { names: laid.map(([, t]) => t.name), cells: laid.map(([k, t], i): GrowCell => { const [x, y] = k.split(",").map(Number); return [x + 1, y, i, t.turn, 0]; }) };
  }
  // a tower is the bend of a house, or its crossing: it is shown with a short piece of the wings
  const tower = bodies?.[target], host = tower?.tower && tower.roof;
  if (bodies && host) {
    const line = new Map([...(tower.joint === "Fork" ? ["0,-2", "0,-1"] : []), "2,0", "1,0", "0,0", "0,1", "0,2"].map((k): [string, Core] => [k, { kind: host, unit: 0, ...(k === "0,0" ? { tower: target } : {}) }]));
    const laid = [...shapeBodies(line, bodies).tiles];
    if (laid.every(([, t]) => tiles.has(t.name))) return { names: laid.map(([, t]) => t.name), cells: laid.map(([k, t], i): GrowCell => { const [x, y] = k.split(",").map(Number); return [x + 1, y + (tower.joint === "Fork" ? 3 : 1), i, t.turn, 0]; }) };
  }
  const names: string[] = [], looks: number[] = [];
  const court = target === "FP";
  // the court has no unit of its own: a square of its open tile, one of each look, with the ornament of its workers in
  // front, which tells one quarter from another
  if (court && !tiles.has("YardIn")) return { names: [], cells: [] };
  if (court) names.push(tiles.has("WorkerSingle") ? "WorkerSingle" : "YardIn", "YardIn", "YardIn", "YardIn"), looks.push(0, 1, 2, 0);
  else if (look) {
    for (let i = 0; tiles.has(`${cap(target)}${look}${i}`); i++) names.push(`${cap(target)}${look}${i}`);
    if (!names.length) names.push(`${cap(target)}${look}`);
  } else if (tiles.has(`${cap(target)}Single`)) {
    looks.push(...HEAPS[target] ?? [0]);
    names.push(...looks.map(() => `${cap(target)}Single`));
  }
  const width = court || HEAPS[target] ? 2 : kind?.w ?? 1;
  return { names, cells: names.map((_, i): GrowCell => [i % width, Math.floor(i / width), i, 0, looks[i] ?? 0]) };
}

const walks = new Map<string, boolean | null>();
const loaded = new Map<string, BuildingConfig>();

/** The configs when they are at hand without the page asking for them (the tests). */
export function knowConfigs(all: readonly BuildingConfig[]): void {
  for (const c of all) loaded.set(c.id!, normalizeConfig(structuredClone(c)));
  walks.clear();
}

/** Can one walk on a kind's unit, but for one thing that stands in it (`t.walk` of the layout: the ground the game lets people cross)? */
const openUnit = (cfg: BuildingConfig | undefined, target: string): boolean | null => {
  const tiles = cfg ? kindLayout(cfg, target) : [];
  return tiles.length ? tiles.filter((t) => t.walk).length * 2 > tiles.length : null;
};

/** The same for a config of the game; null while it is read (`arrived` is told once), or with no tile of the kind. */
export function kindWalk(config: string, target: string, arrived: () => void): boolean | null {
  const key = `${config}:${target}`;
  if (walks.has(key)) return walks.get(key)!;
  const here = loaded.get(config);
  walks.set(key, here ? openUnit(here, target) : null);
  if (!here) {
    configOf(config).then((cfg) => {
      walks.set(key, openUnit(cfg, target));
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
    layouts.set(g.config, configOf(g.config).then((cfg) => {
      if (!cfg) return [];
      const a = grow(cfg, { config: g.config, seed: 1, units: [], blocked: [], reach: g.reach });
      const tiles = a.ok ? layoutOf(cfg, a.names, a.grown, a.closed) : [];
      known.set(g.config, tiles);
      return tiles;
    }));
    layouts.get(g.config)!.catch((e) => console.warn("Start house not made:", e));
  }
  return known.get(g.config) ?? null;
}

/** In pixel art, px of a sheet for one of its reduced copy; 0: the full sheets. Set once, before the first picture. */
let unit = 0;
export function usePictures(scale: number): void {
  unit = scale <= 0.25 ? Math.round(1 / scale) : 0;
}

interface Part {
  src: string;
  img?: HTMLCanvasElement;
  sx: number;
  sy: number;
  w: number;
  h: number;
  /** Where the cell stands in the reduced sheet, when there is one. */
  small?: { n: number; x: number; y: number; w: number; h: number; px: number; py: number };
}

/** The reduced sheet of these parts drawn back to their size, hard edges; false: there is none. */
async function cutReduced(src: string, mine: Part[]): Promise<boolean> {
  const n = mine[0].small?.n;
  if (!n) return false;
  const r = await fetch(`/${reducedSrcPath(src, n)}`);
  if (!r.ok) return false;
  const sheet = await createImageBitmap(await r.blob());
  for (const p of mine) {
    const s = p.small!, ctx = p.img!.getContext("2d", { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet, s.x, s.y, s.w, s.h, -s.px, -s.py, s.w * n, s.h * n);
  }
  sheet.close();
  return true;
}

/** Cuts the cell of each part, one sheet after the other: open together, those of one house take hundreds of megabytes. */
async function cutParts(parts: Part[]): Promise<void> {
  for (const src of new Set(parts.map((p) => p.src))) {
    const mine = parts.filter((p) => p.src === src);
    for (const p of mine) p.img = Object.assign(document.createElement("canvas"), { width: p.w, height: p.h });
    if (await cutReduced(src, mine)) continue;
    const r = await fetch(`/${assetSrcPath(src)}`);
    if (!r.ok) throw new Error(`${src}: status ${r.status}`);
    const file = await r.blob();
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

/** One picture of `layoutPictures`: its tiles, and a colour laid over some of them. */
export interface Shot {
  tiles: LayoutTile[];
  tint?: (tile: LayoutTile) => string | undefined;
}
/** Zoom of a picture (absent: fitted in 192 px) and whether it is made square. */
export interface ShotSize {
  scale?: number;
  square?: boolean;
}

/** The pictures of several layouts: each sheet is opened once for all of them. */
export async function layoutPictures(shots: readonly Shot[], size: ShotSize = {}): Promise<(string | null)[]> {
  const all = await (groups ??= json<Group[]>(ASSET_CONFIG_URL));
  const labels = new Map<string, { g: Group; image: Image_; i: number }>();
  for (const g of all) (g.images ?? []).forEach((image: Image_, i) => labels.set(image.label, { g, image, i }));
  const lists = shots.map((shot) => {
    const parts: (Part & { x: number; y: number; filter: string; tint?: string })[] = [];
    // the far tiles first, and each pile from the ground up
    for (const t of [...shot.tiles].sort((a, b) => b.x + b.y - (a.x + a.y))) {
      for (const item of t.items) {
        const [key, filter = ""] = item.key.split("#"), m = /^(.*)_(NE|NW|SE|SW)$/.exec(key);
        const found = labels.get(key) ?? (m ? labels.get(m[1]) : undefined);
        if (!found) continue;
        const { g, image, i } = found, { w, h } = assetCellSize(g), cells = assetImageCells(g.imgType, image, i);
        const at = cells.find((c) => c.dir === (m?.[2] ?? "NE")) ?? cells[0];
        const shape = shapeOf(g, image), [ax, ay] = cellAnchor(shape, 1, 1);
        const x = t.x + item.ox, y = t.y + item.oy, small = image.reduced?.includes(unit) ? reducedCell(shape, unit) : null;
        parts.push({
          tint: shot.tint?.(t), src: assetImageSrc(g, image), sx: at.col * w, sy: at.row * h, w, h, filter,
          small: small ? { ...small, n: unit, x: at.col * small.w, y: at.row * small.h } : undefined,
          x: (x - y) * SX * SHEET_SCALE - ax, y: (-(x + y) * SY - item.up * UP) * SHEET_SCALE - ay,
        });
      }
    }
    return parts;
  });
  await cutParts(lists.flat());
  return lists.map((parts) => compose(parts, size));
}

function compose(parts: (Part & { x: number; y: number; filter: string; tint?: string })[], { scale, square = true }: ShotSize): string | null {
  if (!parts.length) return null;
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
    if (p.tint) {
      const o = p.img!.getContext("2d")!;
      o.globalCompositeOperation = "source-atop", o.fillStyle = p.tint, o.fillRect(0, 0, p.w, p.h);
      o.globalCompositeOperation = "source-over";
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
  const w = r - l + 1, h = b - t + 1, side = Math.max(w, h), k = scale ?? Math.min(1, 192 / side);
  const out = document.createElement("canvas");
  out.width = Math.round((square ? side : w) * k), out.height = Math.round((square ? side : h) * k);
  out.getContext("2d")!.drawImage(whole, l, t, w, h, square ? (side - w) / 2 * k : 0, square ? (side - h) * k : 0, w * k, h * k);
  return out.toDataURL();
}

const draw = async (tiles: LayoutTile[]): Promise<string | null> => (await layoutPictures([{ tiles }]))[0];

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

/** The kind pictures being made, and whom to tell: the latest who asked. */
const coming = new Map<string, { made: Promise<unknown>; told?: () => void }>();

function makeKind(config: string, target: string): void {
  const key = `${config}:${target}`;
  if (pictures.has(key)) return;
  pictures.set(key, null);
  // one picture after the other, so the window stays light
  const made = last.catch(() => {}).then(() => configOf(config)).then((found) => found ? draw(kindLayout(found, target)) : null);
  const job: { made: Promise<unknown>; told?: () => void } = { made };
  coming.set(key, job);
  last = made;
  made.then((url) => {
    // forgotten meanwhile
    if (coming.get(key) !== job) return;
    coming.delete(key);
    pictures.set(key, url);
    if (url) job.told?.();
  }, (e) => console.warn("Piece picture not made:", e));
}

/** The picture of one kind of a growing config, or null (being made, or no tile of it); `arrived` is told once. */
export function kindPicture(config: string, target: string, arrived: () => void): string | null {
  const key = `${config}:${target}`;
  makeKind(config, target);
  const job = coming.get(key);
  if (job) job.told = arrived;
  return pictures.get(key) ?? null;
}

/** Makes that picture ahead of whoever shows it; over once it is there, or has failed. */
export async function kindPictureAhead(config: string, target: string): Promise<void> {
  makeKind(config, target);
  await coming.get(`${config}:${target}`)?.made.catch(() => {});
}

/** Lets go of the kind pictures of a config, but those of the targets still shown. */
export function forgetKindPictures(config: string, shown: ReadonlySet<string>): void {
  for (const key of [...pictures.keys()]) {
    const [id, target] = key.split(":");
    if (id === config && !shown.has(target)) pictures.delete(key), coming.delete(key);
  }
}

/** The picture of a few things of the world by their labels in the Asset Manager (a way, a bridge, a cart), or null while it is made. */
export function labelsPicture(tiles: readonly { label: string; x: number; y: number; up?: number }[], arrived: () => void): string | null {
  const key = `labels:${JSON.stringify(tiles)}`;
  if (!pictures.has(key)) {
    pictures.set(key, null);
    const made = last.catch(() => {}).then(() => draw(tiles.map(({ label, x, y, up = 0 }) => ({ x, y, items: [{ key: label, up, ox: 0, oy: 0 }], solid: null }))));
    last = made;
    made.then((url) => {
      pictures.set(key, url);
      if (url) arrived();
    }, (e) => console.warn("Picture not made:", e));
  }
  return pictures.get(key) ?? null;
}
