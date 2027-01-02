/**
 * Pixels of a layer, one per sample of the region, and the colours of the
 * legends. No DOM: the map views (Map Generator, World) put them in an
 * ImageData, the tests call it directly.
 */
import { fieldRange, type LayerDef } from "./layers.ts";
import type { FieldKey, MapConf, MapRegion } from "../types.ts";

/** What paintLayer reads of the overlays of an app. */
export interface PaintOptions {
  /** Light and shadow from the tile levels. */
  shade: boolean;
}

export type RGB = [number, number, number];

type Stops = [number, RGB][];

function ramp(stops: Stops, t: number): RGB {
  if (!(t > stops[0][0])) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i];
    if (t <= t1) {
      const [t0, c0] = stops[i - 1];
      const u = (t - t0) / (t1 - t0 || 1);
      return [c0[0] + (c1[0] - c0[0]) * u, c0[1] + (c1[1] - c0[1]) * u, c0[2] + (c1[2] - c0[2]) * u];
    }
  }
  return stops[stops.length - 1][1];
}

/** Values 0..1: dark blue, purple, red, amber, pale yellow. */
export const VALUE_RAMP: Stops = [
  [0, [16, 18, 34]],
  [0.25, [62, 48, 118]],
  [0.5, [168, 62, 98]],
  [0.75, [238, 140, 52]],
  [1, [250, 238, 170]],
];
/** Sea depth 0 (deep) .. 1 (shore). */
const SEA_RAMP: Stops = [[0, [14, 32, 70]], [1, [70, 130, 170]]];
/** Land 0 (shore) .. 1 (highest). */
const LAND_RAMP: Stops = [
  [0, [70, 118, 62]],
  [0.35, [150, 160, 84]],
  [0.65, [150, 112, 72]],
  [0.85, [140, 136, 130]],
  [1, [246, 246, 246]],
];
const PEAK_COLORS: RGB[] = [[40, 40, 44], [70, 140, 230], [230, 140, 60], [150, 200, 90]];

export const cssRgb = (c: readonly number[]) => `rgb(${c.slice(0, 3).map((v) => Math.round(v)).join(",")})`;
export const cssRamp = (stops: Stops = VALUE_RAMP) =>
  `linear-gradient(90deg, ${stops.map(([t, c]) => `${cssRgb(c)} ${Math.round(t * 100)}%`).join(", ")})`;
export const SEA_CSS = cssRamp(SEA_RAMP);
export const LAND_CSS = cssRamp(LAND_RAMP);

/** Distinct colours by index (golden angle). */
export function classColor(index: number, s = 0.55, l = 0.58): RGB {
  const hue = (index * 137.508 + 25) % 360;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/** Colour of an item key: the same key keeps its colour. */
export function itemColor(key: string): RGB {
  let h = 0;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return classColor(h % 997, 0.75, 0.6);
}

export const peakColor = (type: number): RGB => PEAK_COLORS[type] ?? PEAK_COLORS[0];

/** Range shown by a "level" layer: land part only, the sea is drawn from the level byte. */
export function levelRange(r: MapRegion, conf: MapConf, field: "genLvl" | "genLvl2" | "lvl"): { sea: [number, number]; land: [number, number] } {
  const a = r.fields[field], f = r.fields.fLvl;
  const w = conf.world.waterLvl;
  let slo = Infinity, shi = -Infinity, llo = Infinity, lhi = -Infinity;
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    if (f[i] < w) {
      if (v < slo) slo = v;
      if (v > shi) shi = v;
    } else {
      if (v < llo) llo = v;
      if (v > lhi) lhi = v;
    }
  }
  return { sea: slo <= shi ? [slo, shi] : [0, 1], land: llo <= lhi ? [llo, lhi] : [0, 1] };
}

/** Colour of sample i for a layer, before the shade. */
function colorAt(r: MapRegion, conf: MapConf, layer: LayerDef, i: number, ctx: PaintContext): RGB {
  switch (layer.kind) {
    case "unit":
      return ramp(VALUE_RAMP, r.fields[layer.field!][i]);
    case "byte":
      return ramp(VALUE_RAMP, r.fields[layer.field!][i] / 255);
    case "bands": {
      const v = r.fields.fLvl[i], w = conf.world.waterLvl, m = conf.world.mountLvl;
      if (v < w) return ramp(SEA_RAMP, v / Math.max(1, w));
      if (v === w || v === m) return [250, 250, 250];
      if (v > m) return ramp(LAND_RAMP, 0.85 + 0.15 * (v - m) / Math.max(1, 255 - m));
      return ramp(LAND_RAMP, 0.8 * (v - w) / Math.max(1, m - w));
    }
    case "level": {
      const v = r.fields[layer.field!][i];
      const lr = ctx.levels!;
      if (r.fields.fLvl[i] < conf.world.waterLvl) return ramp(SEA_RAMP, (v - lr.sea[0]) / (lr.sea[1] - lr.sea[0] || 1));
      return ramp(LAND_RAMP, (v - lr.land[0]) / (lr.land[1] - lr.land[0] || 1));
    }
    case "signed": {
      const v = r.fields[layer.field!][i];
      const [lo, hi] = ctx.range!;
      if (v < 0) return ramp([[0, [40, 40, 44]], [1, [80, 160, 255]]], v / (lo || -1));
      if (v > 0) return ramp([[0, [40, 40, 44]], [1, [255, 180, 70]]], v / (hi || 1));
      return [40, 40, 44];
    }
    case "peak":
      return r.peakType[i] ? peakColor(r.peakType[i]) : dim(r.rgb, i, 0.35);
    case "biome":
      return ctx.biomeColors[(layer.key === "climate" ? r.climate : r.biome)[i]];
    case "rgb": {
      const a = layer.key === "biomeRgb" ? r.biomeRgb : r.rgb;
      return [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
    }
    case "item": {
      const it = r.item[i];
      return it < 0 ? dim(r.rgb, i, 0.4) : ctx.itemColors[it];
    }
    case "final":
      return [r.rgb[i * 3], r.rgb[i * 3 + 1], r.rgb[i * 3 + 2]];
  }
}

const dim = (a: Uint8Array, i: number, k: number): RGB => {
  const g = (a[i * 3] + a[i * 3 + 1] + a[i * 3 + 2]) / 3;
  return [g * k + 10, g * k + 10, g * k + 12];
};

interface PaintContext {
  biomeColors: RGB[];
  itemColors: RGB[];
  range?: [number, number];
  levels?: { sea: [number, number]; land: [number, number] };
}

/** Layers that look like the ground: the shade applies to them. */
const SHADED = new Set(["final", "rgb", "biome", "level", "bands", "item", "peak"]);

/**
 * RGBA pixels of `layer`, one per sample. The colour ranges of the "level"
 * and "signed" layers come from `stats` (every loaded block put together,
 * so the blocks of the map match); `r` by default.
 */
export function paintLayer(r: MapRegion, conf: MapConf, layer: LayerDef, overlays: PaintOptions, out: Uint8ClampedArray, stats: MapRegion = r): void {
  const ctx: PaintContext = {
    biomeColors: conf.biomes.biomes.map((_, i) => classColor(i)),
    itemColors: conf.items.items.map((it) => itemColor(it.key)),
  };
  if (layer.kind === "signed") ctx.range = fieldRange(stats, layer.field!);
  if (layer.kind === "level") ctx.levels = levelRange(stats, conf, layer.field as "genLvl" | "genLvl2" | "lvl");
  const shade = overlays.shade && SHADED.has(layer.kind);
  const size = r.size, lvl = r.fields.lvl, fLvl = r.fields.fLvl;
  const k = 0.06 / r.step;
  for (let i = 0; i < size * size; i++) {
    const c = colorAt(r, conf, layer, i, ctx);
    let s = 1;
    if (shade && fLvl[i] >= conf.world.waterLvl) {
      // Slope from the up-left neighbour; on the first row or column, from the down-right one (no seam between blocks).
      const row = (i / size) | 0, col = i - row * size;
      const d = row > 0 && col > 0 ? lvl[i] - lvl[i - size - 1] : row < size - 1 && col < size - 1 ? lvl[i + size + 1] - lvl[i] : 0;
      s = Math.max(0.65, Math.min(1.35, 1 + d * k));
    }
    const o = i * 4;
    out[o] = c[0] * s;
    out[o + 1] = c[1] * s;
    out[o + 2] = c[2] * s;
    out[o + 3] = 255;
  }
}

/** Every loaded block put together, for the stats, the legend and the colour ranges. Only the arrays they read are filled. */
export function joinRegions(blocks: MapRegion[], fields: readonly FieldKey[]): MapRegion | null {
  if (!blocks.length) return null;
  const n = blocks.reduce((t, b) => t + b.item.length, 0);
  const join = <T extends Float32Array | Uint8Array | Int16Array>(get: (b: MapRegion) => T, make: (n: number) => T): T => {
    const o = make(n);
    let at = 0;
    for (const b of blocks) {
      const a = get(b);
      o.set(a, at);
      at += a.length;
    }
    return o;
  };
  const first = blocks[0];
  const want = new Set(fields);
  const empty = new Float32Array(0);
  return {
    ...first,
    fields: Object.fromEntries(
      Object.keys(first.fields).map((k) => [k, want.has(k as FieldKey) ? join((b) => b.fields[k as FieldKey], (m) => new Float32Array(m)) : empty]),
    ) as Record<FieldKey, Float32Array>,
    peakType: join((b) => b.peakType, (m) => new Uint8Array(m)),
    climate: join((b) => b.climate, (m) => new Uint8Array(m)),
    biome: join((b) => b.biome, (m) => new Uint8Array(m)),
    biomeRgb: new Uint8Array(0),
    rgb: new Uint8Array(0),
    item: join((b) => b.item, (m) => new Int16Array(m)),
    ms: blocks.reduce((t, b) => t + b.ms, 0) / blocks.length,
  };
}
