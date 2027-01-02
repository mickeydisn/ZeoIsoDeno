/**
 * The layers of the map construction, by step: what the Map Generator can
 * show on its map. Each step is a config file; the last one is the map as
 * the game draws it.
 */
import type { FieldKey, MapFileKey, MapRegion } from "../types.ts";

/**
 *  unit    0..1 value, ramp
 *  byte    0..255 byte, ramp
 *  bands   level byte with the water and mountain lines
 *  level   tile level, height colours (range of the region)
 *  signed  negative blue, positive amber
 *  peak    peak type classes
 *  biome   one colour per biome
 *  rgb     a colour of the generator
 *  item    items over the tile colour
 *  final   tile colour, shaded, with items
 */
export type LayerKind = "unit" | "byte" | "bands" | "level" | "signed" | "peak" | "biome" | "rgb" | "item" | "final";

export interface LayerDef {
  key: string;
  label: string;
  kind: LayerKind;
  /** Float field shown (unit, byte, bands, level, signed). */
  field?: FieldKey;
  hint: string;
}

export interface StepDef {
  /** Config file of the step; null = the result. */
  file: MapFileKey | null;
  key: string;
  label: string;
  layers: LayerDef[];
}

export const MAP_STEPS: StepDef[] = [
  {
    file: "noise",
    key: "noise",
    label: "Noise",
    layers: [
      { key: "rLvl", label: "Height", kind: "unit", field: "rLvl", hint: "Height noise (rLvl): lands and seas." },
      { key: "rLvl2", label: "Detail", kind: "unit", field: "rLvl2", hint: "Detail noise (rLvl2): ridges." },
      { key: "rPeak", label: "Peak", kind: "unit", field: "rPeak", hint: "Peak noise, folded (rPeak)." },
      { key: "rErosion", label: "Erosion", kind: "unit", field: "rErosion", hint: "Erosion noise (rErosion)." },
      { key: "rTemp", label: "Temperature", kind: "unit", field: "rTemp", hint: "Temperature noise." },
      { key: "rHydro", label: "Humidity", kind: "unit", field: "rHydro", hint: "Humidity noise." },
      { key: "rFlore", label: "Flora", kind: "unit", field: "rFlore", hint: "Flora noise (rFlore): picks the items." },
      { key: "rDensity", label: "Density", kind: "unit", field: "rDensity", hint: "Density noise, folded up." },
      { key: "rBuildTile", label: "Build tile", kind: "unit", field: "rBuildTile", hint: "Build tile noise." },
    ],
  },
  {
    file: "relief",
    key: "relief",
    label: "Relief",
    layers: [
      { key: "fLvl", label: "Level byte", kind: "bands", field: "fLvl", hint: "fLvl: height byte, with the water and mountain levels." },
      { key: "peakLocal", label: "Local peak", kind: "unit", field: "peakLocal", hint: "(1 - erosion) × peak: decides river, talus or hill." },
      { key: "peakType", label: "Peaks", kind: "peak", hint: "River, talus and hill tiles." },
      { key: "peakValue", label: "Peak value", kind: "signed", field: "peakValue", hint: "Added to the level: rivers dig, taluses and hills raise." },
      { key: "genLvl", label: "Level curve", kind: "level", field: "genLvl", hint: "genLvl: the first level curve, with the peaks." },
      { key: "genLvl2", label: "Scaled level", kind: "level", field: "genLvl2", hint: "genLvl2: level scaled by the biome's relief type." },
      { key: "lvl", label: "Smoothed level", kind: "level", field: "lvl", hint: "The tile level: genLvl2 smoothed chunk by chunk." },
    ],
  },
  {
    file: "biomes",
    key: "biomes",
    label: "Biomes",
    layers: [
      { key: "climate", label: "Climate", kind: "biome", hint: "Biome of the climate matrix (temperature × humidity) alone." },
      { key: "biome", label: "Biome", kind: "biome", hint: "Final biome: sea, beach, mountain and rivers replace the climate's." },
      { key: "biomeRgb", label: "Biome colour", kind: "rgb", hint: "The biome's colour expressions at the level byte." },
      { key: "rgb", label: "Tile colour", kind: "rgb", hint: "Biome colour with the saturation of the config (genColor)." },
    ],
  },
  {
    file: "items",
    key: "items",
    label: "Items",
    layers: [{ key: "item", label: "Items", kind: "item", hint: "Tiles with an item, one colour per item key." }],
  },
  {
    file: null,
    key: "final",
    label: "Map",
    layers: [{ key: "final", label: "Map", kind: "final", hint: "Tile colours, shaded by the levels, with the items: the game's map." }],
  },
];

export const ALL_LAYERS: LayerDef[] = MAP_STEPS.flatMap((s) => s.layers);

export const layerOf = (key: string): LayerDef => ALL_LAYERS.find((l) => l.key === key) ?? ALL_LAYERS[ALL_LAYERS.length - 1];
export const stepOfLayer = (key: string): StepDef => MAP_STEPS.find((s) => s.layers.some((l) => l.key === key)) ?? MAP_STEPS[MAP_STEPS.length - 1];

/** The layer shown first when a step's config is opened. */
export const STEP_LAYER: Record<MapFileKey, string> = {
  world: "final",
  noise: "rLvl",
  relief: "lvl",
  biomes: "biome",
  items: "item",
};

/** Min and max of a field over a region (finite values). */
export function fieldRange(r: MapRegion, field: FieldKey): [number, number] {
  const a = r.fields[field];
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return lo <= hi ? [lo, hi] : [0, 1];
}

/** Tiles of each value of a class array (biome, item + 1, peak type). */
export function countClasses(values: ArrayLike<number>, offset = 0): Map<number, number> {
  const out = new Map<number, number>();
  for (let i = 0; i < values.length; i++) {
    const v = values[i] + offset;
    out.set(v, (out.get(v) ?? 0) + 1);
  }
  return out;
}
