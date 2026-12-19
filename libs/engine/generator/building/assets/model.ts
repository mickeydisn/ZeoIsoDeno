/**
 * Building Asset Editor model: the drawing of each tile type of a building
 * config (`variants`, `pick`, `empty`, `rgb`, `rgbT`), edited without touching
 * the layout (faces, layers, links, phases: the Building Config Editor's).
 *
 * Every edit returns a new value and leaves its input unchanged, so the app
 * keeps an undo history of plain JSON states.
 */
import type { BuildingConfig, BuildingSize, TileAsset, TileDef, TilePick, TileVariant } from "../types.ts";
import { formatSufix, parseSufix } from "../../../asset/sufix.ts";

/** The fields of a tile the Building Asset Editor owns. */
export const DRAWING_KEYS = ["pick", "variants", "empty", "rgb", "rgbT"] as const;

/** The fields of the config the Building Asset Editor owns: the sizes, the layer colours. */
export const CONFIG_DRAWING_KEYS = ["sizes", "layerTint"] as const;

export interface TileDrawing {
  variants: TileVariant[];
  pick?: TilePick;
  empty?: boolean;
  rgb?: [number, number, number];
  rgbT?: [number, number, number];
}

export type TileList = "startTileOptions" | "listFaceKey";

/** A tile type of a building, where it lives. */
export interface TileRef {
  name: string;
  list: TileList;
  /** Index in its list. */
  at: number;
  layer: string;
  tile: TileDef;
}

type Drawable = Pick<BuildingConfig, "startTileOptions" | "listFaceKey"> & Partial<Pick<BuildingConfig, "sizes" | "layerTint">>;

/** `to` with the config drawing fields (sizes, layer colours) of `from` (the missing ones removed). */
function withConfigDrawing<T extends Drawable>(to: T, from: Drawable): T {
  const out = { ...to } as T & Record<string, unknown>;
  for (const k of CONFIG_DRAWING_KEYS) {
    if (from[k] !== undefined) out[k] = structuredClone(from[k]) as never;
    else delete out[k];
  }
  return out;
}

// ---------- tiles ----------

/** Every tile type: the start tiles (layer "start"), then listFaceKey. */
export function tilesOf(config: Drawable): TileRef[] {
  const out: TileRef[] = [];
  (config.startTileOptions ?? []).forEach((tile, at) =>
    out.push({ name: tile.name ?? "", list: "startTileOptions", at, layer: "start", tile })
  );
  (config.listFaceKey ?? []).forEach((tile, at) =>
    out.push({ name: tile.name ?? "", list: "listFaceKey", at, layer: tile.layer ?? "", tile })
  );
  return out;
}

export const tileByName = (config: Drawable, name: string): TileRef | undefined =>
  tilesOf(config).find((t) => t.name === name);

/** The drawing fields of a tile (copies). */
export function drawingOf(tile: Partial<TileDef>): TileDrawing {
  const out: TileDrawing = { variants: structuredClone(tile.variants ?? []) };
  if (tile.pick === "building") out.pick = "building";
  if (tile.empty !== undefined) out.empty = !!tile.empty;
  if (tile.rgb) out.rgb = [...tile.rgb] as [number, number, number];
  if (tile.rgbT) out.rgbT = [...tile.rgbT] as [number, number, number];
  return out;
}

/** `tile` with the drawing fields of `drawing` (the missing ones removed). */
function withDrawing(tile: TileDef, drawing: TileDrawing): TileDef {
  const out = { ...tile } as TileDef & Record<string, unknown>;
  for (const k of DRAWING_KEYS) delete out[k];
  const d = drawingOf(drawing as Partial<TileDef>);
  out.variants = d.variants;
  if (d.pick) out.pick = d.pick;
  if (d.empty !== undefined) out.empty = d.empty;
  if (d.rgb) out.rgb = d.rgb;
  if (d.rgbT) out.rgbT = d.rgbT;
  return out;
}

/** The config with tile `name`'s drawing replaced (nothing else changes). Unknown name: the same config. */
export function setTileDrawing<T extends Drawable>(config: T, name: string, drawing: TileDrawing): T {
  const ref = tileByName(config, name);
  if (!ref) return config;
  const list = [...config[ref.list]];
  list[ref.at] = withDrawing(ref.tile, drawing);
  return { ...config, [ref.list]: list };
}

/** The config with tile `name`'s drawing changed by `edit` (which gets a copy). */
export function editTileDrawing<T extends Drawable>(config: T, name: string, edit: (d: TileDrawing) => TileDrawing | void): T {
  const ref = tileByName(config, name);
  if (!ref) return config;
  const d = drawingOf(ref.tile);
  return setTileDrawing(config, name, edit(d) ?? d);
}

/**
 * `stored` with the drawing of every tile of `incoming` that has the same name
 * and the sizes and layer colours of `incoming` (the Building Asset Editor's save: faces,
 * phases, everything else stay `stored`'s).
 */
export function applyDrawings<T extends Drawable>(stored: T, incoming: Drawable): T {
  let out = withConfigDrawing(stored, incoming);
  for (const t of tilesOf(incoming)) {
    if (t.name && tileByName(out, t.name)) out = setTileDrawing(out, t.name, drawingOf(t.tile));
  }
  return out;
}

/**
 * `incoming` with the drawing of each of its tiles taken from the tile of the same
 * name in `stored` (the Building Config Editor's save: it never changes the drawing).
 * A new tile keeps its own (empty) drawing; the sizes and layer colours stay `stored`'s.
 */
export function keepDrawings<T extends Drawable>(incoming: T, stored: Drawable): T {
  let out = withConfigDrawing(incoming, stored);
  for (const t of tilesOf(stored)) {
    if (t.name && tileByName(out, t.name)) out = setTileDrawing(out, t.name, drawingOf(t.tile));
  }
  return out;
}

// ---------- variants ----------

export const newVariant = (copy?: TileVariant): TileVariant =>
  copy ? structuredClone(copy) : { weight: 1, assets: [] };

/** The share (0..1) of each variant in the rolls. */
export function variantShares(variants: readonly TileVariant[]): number[] {
  const w = variants.map((v) => (Number.isFinite(v.weight) && v.weight > 0 ? v.weight : 0));
  const total = w.reduce((a, b) => a + b, 0);
  return w.map((x) => (total > 0 ? x / total : 0));
}

/** A list with item `from` moved to index `to` (clamped). */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list];
  if (from < 0 || from >= out.length) return out;
  const [item] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(out.length, to)), 0, item);
  return out;
}

export function addVariant(d: TileDrawing, copyOf?: number): TileDrawing {
  const src = copyOf === undefined ? undefined : d.variants[copyOf];
  const v = newVariant(src);
  if (src?.name) v.name = `${src.name} copy`;
  return { ...d, variants: [...d.variants, v] };
}

export function duplicateVariant(d: TileDrawing, i: number): TileDrawing {
  if (!d.variants[i]) return d;
  const v = newVariant(d.variants[i]);
  if (v.name) v.name = `${v.name} copy`;
  const variants = [...d.variants];
  variants.splice(i + 1, 0, v);
  return { ...d, variants };
}

export const removeVariant = (d: TileDrawing, i: number): TileDrawing => ({ ...d, variants: d.variants.filter((_, k) => k !== i) });

export const moveVariant = (d: TileDrawing, from: number, to: number): TileDrawing => ({ ...d, variants: moved(d.variants, from, to) });

export function setVariant(d: TileDrawing, i: number, patch: Partial<TileVariant>): TileDrawing {
  if (!d.variants[i]) return d;
  const v: TileVariant = { ...d.variants[i], ...patch };
  if ("weight" in patch) v.weight = Math.max(0, Number.isFinite(patch.weight) ? patch.weight! : 0);
  if ("name" in patch && !patch.name) delete v.name;
  const variants = [...d.variants];
  variants[i] = v;
  return { ...d, variants };
}

// ---------- the stack of a variant ----------

export function cleanAsset(a: TileAsset): TileAsset {
  const out: TileAsset = { key: a.key };
  if (a.keyR !== undefined) out.keyR = ((Math.round(a.keyR) % 4) + 4) % 4;
  if (a.h !== undefined && Number.isFinite(a.h)) out.h = a.h;
  if (a.sufix) out.sufix = a.sufix;
  if (a.off && (a.off.x || a.off.y)) out.off = { x: a.off.x || 0, y: a.off.y || 0 };
  return out;
}

function editStack(d: TileDrawing, vi: number, edit: (assets: TileAsset[]) => TileAsset[]): TileDrawing {
  const v = d.variants[vi];
  if (!v) return d;
  const variants = [...d.variants];
  variants[vi] = { ...v, assets: edit([...v.assets]) };
  return { ...d, variants };
}

/** Adds an asset on top of the stack (one level above the highest). */
export function addAsset(d: TileDrawing, vi: number, asset?: Partial<TileAsset>): TileDrawing {
  return editStack(d, vi, (assets) => {
    const top = assets.reduce((m, a) => Math.max(m, a.h ?? 0), 0);
    return [...assets, cleanAsset({ key: "", keyR: 0, h: assets.length ? top + 1 : 1, ...asset } as TileAsset)];
  });
}

export const removeAsset = (d: TileDrawing, vi: number, ai: number): TileDrawing =>
  editStack(d, vi, (assets) => assets.filter((_, k) => k !== ai));

export const moveAsset = (d: TileDrawing, vi: number, from: number, to: number): TileDrawing =>
  editStack(d, vi, (assets) => moved(assets, from, to));

export function setAsset(d: TileDrawing, vi: number, ai: number, patch: Partial<TileAsset>): TileDrawing {
  return editStack(d, vi, (assets) => {
    if (!assets[ai]) return assets;
    const a = { ...assets[ai], ...patch } as TileAsset & Record<string, unknown>;
    for (const k of Object.keys(patch)) if ((patch as Record<string, unknown>)[k] === undefined) delete a[k];
    assets[ai] = cleanAsset(a);
    return assets;
  });
}

// ---------- copy ----------

/** `to` gets a copy of the variants and pick of `from` (its own ground colours and `empty` stay). */
export function copyDrawing(from: TileDrawing, to: TileDrawing): TileDrawing {
  const out: TileDrawing = { ...to, variants: structuredClone(from.variants) };
  if (from.pick) out.pick = from.pick;
  else delete out.pick;
  return out;
}

// ---------- coverage ----------

/** Whether a tile type draws something: "drawn" (an asset in a variant with weight), "empty" (marked empty, nothing to draw), "none". */
export function tileCoverage(tile: Partial<TileDef>): "drawn" | "empty" | "none" {
  const drawn = (tile.variants ?? []).some((v) => (v.weight ?? 1) > 0 && v.assets?.some((a) => a.key));
  return drawn ? "drawn" : tile.empty ? "empty" : "none";
}

/**
 * How much of a building is drawn: "all" (every tile type drawn or marked
 * empty), "some", "none" (no asset anywhere); with the counts.
 */
export function coverage(config: Drawable): { mark: "all" | "some" | "none"; drawn: number; empty: number; total: number } {
  const tiles = tilesOf(config);
  let drawn = 0, empty = 0;
  for (const t of tiles) {
    const c = tileCoverage(t.tile);
    if (c === "drawn") drawn++;
    else if (c === "empty") empty++;
  }
  const mark = !drawn ? "none" : drawn + empty >= tiles.length ? "all" : "some";
  return { mark, drawn, empty, total: tiles.length };
}

// ---------- colours ----------

/** A sufix value of the building and the assets that use it. */
export interface BuildingColour {
  sufix: string;
  count: number;
  /** Labels coloured by it. */
  labels: string[];
}

/** The distinct `sufix` values of the building's assets, most used first ("" = no colour change). */
export function buildingColours(config: Drawable): BuildingColour[] {
  const by = new Map<string, BuildingColour>();
  for (const t of tilesOf(config)) {
    for (const v of t.tile.variants ?? []) {
      for (const a of v.assets ?? []) {
        const s = a.sufix ?? "";
        const c = by.get(s) ?? by.set(s, { sufix: s, count: 0, labels: [] }).get(s)!;
        c.count++;
        if (a.key && !c.labels.includes(a.key)) c.labels.push(a.key);
      }
    }
  }
  return [...by.values()].sort((a, b) => b.count - a.count || a.sufix.localeCompare(b.sufix));
}

/** Every asset with sufix `from` gets `to` ("" removes it); the count of assets changed. */
export function replaceColour<T extends Drawable>(config: T, from: string, to: string): { config: T; count: number } {
  let count = 0;
  let out = config;
  for (const t of tilesOf(config)) {
    if (!(t.tile.variants ?? []).some((v) => v.assets.some((a) => (a.sufix ?? "") === from))) continue;
    out = editTileDrawing(out, t.name, (d) => {
      d.variants = d.variants.map((v) => ({
        ...v,
        assets: v.assets.map((a) => {
          if ((a.sufix ?? "") !== from) return a;
          count++;
          return cleanAsset({ ...a, sufix: to || undefined });
        }),
      }));
    });
  }
  return { config: out, count };
}

/** The sufix text normalised (`H4_S20` -> `#H4_S20_C100_B100`); an unknown text is kept as it is. */
export function normalSufix(text: string): string {
  const v = parseSufix(text);
  return v ? formatSufix(v) : text;
}

// ---------- sizes ----------

/** The grow steps of the config's phases, in all. */
export const phaseGrowTotal = (config: Pick<BuildingConfig, "phases">): number =>
  (config.phases ?? []).reduce((n, p) => n + (p.kind === "grow" ? p.count : 0), 0);

/** The sizes to choose from: the config's, else one, "default", the phases' own counts. */
export function buildingSizes(config: Pick<BuildingConfig, "phases" | "sizes">): BuildingSize[] {
  const own = (config.sizes ?? []).filter((s) => s && Number.isFinite(s.grow) && s.grow > 0);
  return own.length ? own : [{ name: "default", grow: phaseGrowTotal(config) }];
}

/** The size named `name`, else the one of the phases' own counts, else the first one. */
export function sizeOf(config: Pick<BuildingConfig, "phases" | "sizes">, name: string | undefined): BuildingSize {
  const all = buildingSizes(config);
  const total = phaseGrowTotal(config);
  return all.find((s) => s.name === name) ?? all.find((s) => s.grow === total) ?? all[0];
}

/** The config with `sizes` (an empty list removes the field: the phases' counts). */
export function setSizes<T extends Drawable>(config: T, sizes: readonly BuildingSize[]): T {
  const out = { ...config };
  const clean = sizes.map((s) => ({ name: s.name.trim() || "size", grow: Math.max(1, Math.round(+s.grow || 1)) }));
  if (clean.length) out.sizes = clean;
  else delete out.sizes;
  return out;
}

// ---------- layer colours ----------

/** The config with layer `layer`'s colour (sufix text; "" removes it). */
export function setLayerTint<T extends Drawable>(config: T, layer: string, sufix: string): T {
  const tint = { ...(config.layerTint ?? {}) };
  if (sufix) tint[layer] = sufix;
  else delete tint[layer];
  const out = { ...config };
  if (Object.keys(tint).length) out.layerTint = tint;
  else delete out.layerTint;
  return out;
}

// ---------- storeys ----------

/**
 * The variant one storey taller (`+1`) or lower (`-1`), by the levels (h) of its assets:
 * - it starts above the ground (a roof alone, a dome on the roofs): it moves up / down;
 * - one level on the ground (a cube): +1 copies it on top; -1 changes nothing;
 * - else (floors, then the roof): +1 copies the top floor under the roof, -1 removes it
 *   (only while a floor is left under the roof).
 */
export function variantStorey(v: TileVariant, dir: 1 | -1): TileVariant {
  const levels = [...new Set(v.assets.map((a) => a.h ?? 0))].sort((a, b) => a - b);
  if (!levels.length) return v;
  const shift = (a: TileAsset, from: number, by: number): TileAsset => ((a.h ?? 0) >= from ? cleanAsset({ ...a, h: (a.h ?? 0) + by }) : a);
  if (levels[0] > 0) {
    if (dir < 0 && levels[0] < 1) return v;
    return { ...v, assets: v.assets.map((a) => shift(a, 0, dir)) };
  }
  if (levels.length === 1) {
    if (dir < 0) return v;
    return { ...v, assets: [...v.assets, ...v.assets.map((a) => cleanAsset({ ...structuredClone(a), h: (a.h ?? 0) + 1 }))] };
  }
  const floor = levels[levels.length - 2];
  if (dir > 0) {
    const copies = v.assets.filter((a) => (a.h ?? 0) === floor).map((a) => cleanAsset({ ...structuredClone(a), h: floor + 1 }));
    const moved = v.assets.map((a) => shift(a, floor + 1, 1));
    return { ...v, assets: [...moved, ...copies] };
  }
  if (levels.length < 3) return v;
  return { ...v, assets: v.assets.filter((a) => (a.h ?? 0) !== floor).map((a) => shift(a, floor, -1)) };
}

/** Every tile of layer `layer`, one storey taller or lower (see variantStorey). */
export function layerStorey<T extends Drawable>(config: T, layer: string, dir: 1 | -1): T {
  let out = config;
  for (const t of tilesOf(config)) {
    if (t.layer !== layer) continue;
    out = editTileDrawing(out, t.name, (d) => ({ ...d, variants: d.variants.map((v) => variantStorey(v, dir)) }));
  }
  return out;
}

/** The storeys of layer `layer`: its tiles' highest ground-based stack, roof not counted (0: nothing drawn). */
export function layerStoreys(config: Drawable, layer: string): number {
  let most = 0;
  for (const t of tilesOf(config)) {
    if (t.layer !== layer) continue;
    for (const v of t.tile.variants) {
      const levels = [...new Set(v.assets.map((a) => a.h ?? 0))].sort((a, b) => a - b);
      if (!levels.length || levels[0] > 0) continue;
      most = Math.max(most, levels.length > 1 ? levels.length - 1 : 1);
    }
  }
  return most;
}

// ---------- names ----------

/** The layout part of a config name: `townhouse_b` -> `townhouse` (a name with no look letter is its own layout). */
export const layoutOf = (name: string): string => name.replace(/_[a-z]$/, "");

/** The next free look of `name`'s layout: `townhouse_a` (with `_b` taken) -> `townhouse_c`. */
export function nextLookName(name: string, taken: readonly string[]): string {
  const base = layoutOf(name);
  for (let c = 97; c <= 122; c++) {
    const n = `${base}_${String.fromCharCode(c)}`;
    if (!taken.includes(n)) return n;
  }
  return `${base}_copy`;
}
