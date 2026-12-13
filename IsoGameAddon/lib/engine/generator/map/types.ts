/**
 * Map generator config: the values of IsoGame/map/factory, one object per
 * step of the terrain, saved as one JSON file per step in
 * IsoConf/generator-map/<name>/<step>.json.
 *
 *   world   seed, global noise scale, water and mountain levels, chunks, smoothing
 *   noise   the fractal noise layers (FactoryTileRawGenerator)
 *   relief  peaks, level curve, level scale by biome relief type (FactoryTileGenerator)
 *   biomes  biome list, climate matrix, colours (data/biomes.ts, genColor)
 *   items   flora items placed on tiles (data/items.ts, FactoryBiomes)
 */

export const MAP_FILES = ["world", "noise", "relief", "biomes", "items"] as const;
export type MapFileKey = typeof MAP_FILES[number];

// ---------- world ----------

export interface WorldConf {
  version: number;
  description: string;
  /** Seed of the simplex noise (the game's World.seed). */
  seed: string;
  /** Global frequency of every noise layer (F of factoryTileRawGenerator.ts). Bigger = smaller features. */
  frequencyScale: number;
  /** Frequency applied inside the simplex call (f0 = 1/4/16 of _noise). */
  noiseBase: number;
  /** Coordinates are multiplied by zoom before any noise (FactoryGenerator._zoom_and_grain). 1 = off. */
  zoom: number;
  /** Coordinates snap to a grid of this size after the zoom (FactoryGenerator._zoom_and_grain). 0 = off. */
  grain: number;
  /** Level byte (fLvl) under which a tile is sea. */
  waterLvl: number;
  /** Level byte (fLvl) over which a tile is mountain. */
  mountLvl: number;
  /** Tiles per chunk side: smoothing is done chunk by chunk, like the game. */
  chunkSize: number;
  /** Extra tiles generated around a chunk for its smoothing. */
  chunkBorder: number;
  /** Passes of the 8-neighbour level average (ChunkGen._smoothMatrix). */
  smoothPasses: number;
}

// ---------- noise ----------

export const NOISE_KEYS = ["lvl", "lvl2", "peak", "erosion", "temperature", "hydro", "flore", "density", "buildTile"] as const;
export type NoiseKey = typeof NOISE_KEYS[number];

/** One octave: amplitude, frequency (times frequencyScale), offset added to x and y. */
export interface Octave {
  a: number;
  f: number;
  t: number;
}

/** A large, slow noise added to the octaves: (noise * 2 - 1) * a, frequency frequencyScale / period. */
export interface BigNoise {
  period: number;
  a: number;
  t: number;
}

/** After the octaves: none; abs = |(v - .5) * 2| (ridges); up = values under .5 mirrored (1 - v). */
export const FOLDS = ["none", "abs", "up"] as const;
export type Fold = typeof FOLDS[number];

export interface NoiseLayer {
  octaves: Octave[];
  big: BigNoise | null;
  fold: Fold;
}

export interface NoiseConf {
  version: number;
  layers: Record<NoiseKey, NoiseLayer>;
}

// ---------- relief ----------

/** Break points of the level scale (LvlX / Lvl2 of FactoryTileGenerator). */
export const BREAK_KEYS = ["Z", "W1", "W2", "P0", "P1", "P2", "M1", "M2", "T"] as const;
export type BreakKey = typeof BREAK_KEYS[number];

/** The level bands of genLvlScale, in order. */
export const SEGMENT_KEYS = ["Z_W1", "W1_W2", "P0_P1", "P1_P2", "P2_M1", "M1_M2", "M2_T"] as const;
export type SegmentKey = typeof SEGMENT_KEYS[number];

/** Linear map of the raw level from breaks[from] to levels[to], plus add. */
export interface Segment {
  from: [BreakKey, BreakKey];
  to: [BreakKey, BreakKey];
  add: number;
}

export interface PeakConf {
  /** River: local peak under riverPeak and erosion over riverErosion. */
  riverPeak: number;
  riverErosion: number;
  /** River value: -(riverDepth * factor + riverBase). */
  riverDepth: number;
  riverBase: number;
  /** Talus: local peak under talusPeak and erosion under talusErosion; value talusHeight * factor. */
  talusPeak: number;
  talusErosion: number;
  talusHeight: number;
  /** Hill: local peak over hillPeak; value hillHeight * (1 - (1 - factor)^hillPow) + hillBase. */
  hillPeak: number;
  hillPow: number;
  hillHeight: number;
  hillBase: number;
}

/** genLvl: the first level curve (cubic under the pivot, square over it). */
export interface CurveConf {
  pivot: number;
  sea: number;
  land: number;
  base: number;
  /** Taken off the sea level and the river beds. */
  waterGap: number;
}

export interface ReliefConf {
  version: number;
  peak: PeakConf;
  curve: CurveConf;
  /** Raw level byte where each band starts (LvlX). */
  breaks: Record<BreakKey, number>;
  /** Tile level at each break (Lvl2). */
  levels: Record<BreakKey, number>;
  /** Level scale per relief type (Hill, Plat, Coli, Plan, River): one segment per band. */
  types: Record<string, Record<SegmentKey, Segment>>;
  /** Added from the detail noise: mountain bands (M1..T) and every tile. */
  ridgeMountain: number;
  ridgeAll: number;
  /** Final level multiplier. */
  gain: number;
}

// ---------- biomes ----------

export interface BiomeDef {
  id: string;
  name: string;
  /** Key of relief.types. */
  lvlType: string;
  /** Red, green, blue expressions of lvl (the level byte) and flore; & 0xFF. */
  rgb: [string, string, string];
}

/** Biomes that replace the climate biome. */
export const SPECIAL_BIOMES = ["ocean", "mount", "beach", "mountEdge", "river"] as const;
export type SpecialBiome = typeof SPECIAL_BIOMES[number];

export interface BiomesConf {
  version: number;
  /** Saturation kept in the tile colour (genColor). */
  saturation: number;
  /** Level bytes over waterLvl that are beach. */
  beachBand: number;
  special: Record<SpecialBiome, string>;
  /** 8 rows (temperature / 32) x 8 columns (humidity / 32) of biome ids. */
  matrix: string[][];
  biomes: BiomeDef[];
}

// ---------- items ----------

export interface ItemDef {
  /** Biome ids the item grows in. */
  b: string[];
  /** Level byte range [min, max). */
  l: [number, number];
  /** (flore * 1024 | 0) % mod == eq, and flore in [min, max), flore = rFlore * 255. */
  flore: { mod: number; eq: number; min: number; max: number };
  key: string;
  /** Colour filter of the item sprite (not used by the generator). */
  cFilter: string;
}

export interface ItemsConf {
  version: number;
  items: ItemDef[];
}

// ---------- whole config ----------

export interface MapConf {
  world: WorldConf;
  noise: NoiseConf;
  relief: ReliefConf;
  biomes: BiomesConf;
  items: ItemsConf;
}

/** The text of each file of a config folder. */
export type MapFiles = Record<MapFileKey, string>;

// ---------- generation ----------

/** What to generate: `size` × `size` samples from world tile (x, y), one every `step` tiles. */
export interface MapRegionRequest {
  x: number;
  y: number;
  size: number;
  /** 1 = every tile (exact, smoothed by chunk like the game); more = overview, not smoothed. */
  step: number;
}

/** Float fields of every sample, in the order of the steps. */
export const FIELD_KEYS = [
  "rLvl",
  "rLvl2",
  "rPeak",
  "rErosion",
  "rTemp",
  "rHydro",
  "rFlore",
  "rDensity",
  "rBuildTile",
  "fLvl",
  "fTemp",
  "fHydro",
  "fDensity",
  "peakLocal",
  "peakValue",
  "genLvl",
  "genLvlWater",
  "genLvl2",
  "lvl",
] as const;
export type FieldKey = typeof FIELD_KEYS[number];

export const PEAK_TYPES = ["", "river", "talus", "hill"] as const;

export interface MapRegion {
  x: number;
  y: number;
  size: number;
  step: number;
  /** Float layers, index row * size + col (world tile x + col * step, y + row * step). */
  fields: Record<FieldKey, Float32Array>;
  /** Index in PEAK_TYPES. */
  peakType: Uint8Array;
  /** Biome from the climate matrix only (index in biomes.biomes). */
  climate: Uint8Array;
  /** Final biome (index in biomes.biomes). */
  biome: Uint8Array;
  /** Biome colour before the saturation (rgb, 3 per sample). */
  biomeRgb: Uint8Array;
  /** Tile colour (rgb, 3 per sample). */
  rgb: Uint8Array;
  /** Index in items.items, -1 = none. */
  item: Int16Array;
  ms: number;
}
