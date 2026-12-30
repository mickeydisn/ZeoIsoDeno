import type { LandShape } from "./lands/shape.ts";

/**
 * Map generator config: the values of iso-game/map/factory, one object per
 * step of the terrain, saved as one JSON file per step in
 * iso-config/generator-map/<name>/<step>.json.
 *
 *   world   seed, global noise scale, water and mountain levels, chunks, smoothing
 *   noise   the fractal noise layers (FactoryTileRawGenerator)
 *   relief  peaks, level curve, level scale by biome relief type (FactoryTileGenerator)
 *   biomes  biome list, climate matrix, colours (data/biomes.ts, genColor)
 *   items   flora items placed on tiles (data/items.ts, FactoryBiomes)
 */

export const MAP_FILES = [
  "world",
  "noise",
  "relief",
  "biomes",
  "items",
] as const;
export type MapFileKey = typeof MAP_FILES[number];


export interface WorldConf {
  version: number;
  description: string;
  /** Seed of the simplex noise (the game's World.seed). */
  seed: string;
  /** Global frequency of every noise layer . Bigger = smaller features. */
  frequencyScale: number;
  /** Frequency applied inside the simplex call (f0 = 1/4/16 of _noise). */
  noiseBase: number;
  /** Coordinates are multiplied by zoom before any noise (FactoryGenerator._zoom_and_grain). 1 = off. */
  zoom: number;
  /** Coordinates snap to a grid of this size after the zoom (FactoryGenerator._zoom_and_grain). 0 = off. */
  grain: number;
  /** Level byte (fLvl) under which a tile is sea. */
  waterLvl: number;
  mountLvl: number;
  chunkSize: number;
  chunkBorder: number;
  /** Passes of the 8-neighbour level average (chunk smoothing). */
  smoothPasses: number;
  /** Only on a drawn land, never in a config file (lands.ts). */
  shape?: LandShape;
}


export const NOISE_KEYS = [
  "lvl",
  "lvl2",
  "peak",
  "erosion",
  "temperature",
  "hydro",
  "flore",
  "density",
  "buildTile",
] as const;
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
  /** Empty: a flat layer, 0.5 (byte 128) before the big noise and the fold. */
  octaves: Octave[];
  big: BigNoise | null;
  fold: Fold;
}

export interface NoiseConf {
  version: number;
  layers: Record<NoiseKey, NoiseLayer>;
}

// ---------- relief ----------

/** Two points at one byte make a step; a pinned point gives its exact level to its byte. */
export interface CurvePoint {
  byte: number;
  lvl: number;
  pin: boolean;
}

export const sortedPoints = (points: readonly CurvePoint[]): CurvePoint[] =>
  points.map((p, i) => ({ p, i })).sort((a, b) =>
    a.p.byte - b.p.byte || a.i - b.i
  ).map((e) => e.p);

export interface PeakConf {
  /** River: local peak under riverPeak and erosion over riverErosion. */
  riverPeak: number;
  riverErosion: number;
  /** River value: -(riverDepth * factor + riverBase). */
  riverDepth: number;
  riverBase: number;
  /** Natural river (all 0 = the old straight tracing): meander (tiles of shift), its wavelength (tiles). */
  riverWarp: number;
  riverWarpSize: number;
  /** Width change along the river (0..1), and roughness of the banks (0..1). */
  riverWidth: number;
  riverBank: number;
  /** Sand bars on the banks: width in river widths (0: none). */
  riverSand: number;
  /** Share of the river length that is a ford (0..1): a gravel crossing the player can walk. */
  riverFord: number;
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
  waterGap: number;
}

export interface ReliefConf {
  version: number;
  peak: PeakConf;
  curve: CurveConf;
  /** Level scale per relief type (Hill, Plat, Coli, Plan, River): the curve from the level byte to the tile level, points sorted by byte. */
  types: Record<string, CurvePoint[]>;
  /** Added from the detail noise: over the mountain level (world.mountLvl), and on every tile. */
  ridgeMountain: number;
  ridgeAll: number;
  gain: number;
}


export interface BiomeDef {
  id: string;
  name: string;
  lvlType: string;
  /** Red, green, blue expressions of lvl (the level byte) and flore; & 0xFF. */
  rgb: [string, string, string];
}

/** Biomes that replace the climate biome. */
export const SPECIAL_BIOMES = [
  "ocean",
  "mount",
  "beach",
  "mountEdge",
  "river",
] as const;
export type SpecialBiome = typeof SPECIAL_BIOMES[number];

export interface BiomesConf {
  version: number;
  saturation: number;
  beachBand: number;
  special: Record<SpecialBiome, string>;
  /** 8 rows (temperature / 32) x 8 columns (humidity / 32) of biome ids. */
  matrix: string[][];
  biomes: BiomeDef[];
  /** Patches, mixed borders, height and river banks (climate.ts). Absent: the two climate noises alone. */
  climate?: ClimateConf;
}

export interface ClimateConf {
  /** Size of the patches (tiles), 0: climate off; and how far they move the climate (bytes). */
  patch: number;
  strength: number;
  /** How far the borders are bent (tiles). */
  bend: number;
  /** How much two biomes are mixed at their edge (bytes). */
  mix: number;
  /** Temperature lost every 10 levels over the water; humidity gained on a river bank. */
  cool: number;
  wet: number;
  warm: number;
  damp: number;
  /** Size of the clearings (tiles), 0: none. */
  clearing: number;
}


export interface ItemDef {
  b: string[];
  /** Level byte range [min, max). */
  l: [number, number];
  /** (flore * 1024 | 0) % mod == eq, and flore in [min, max), flore = rFlore * 255. */
  flore: { mod: number; eq: number; min: number; max: number };
  key: string;
  /** Colour filter of the item sprite (not used by the generator). */
  cFilter: string;
}

/** A sort of deposit: its ore (the label of its items: `ore`, `ore`_mid, `ore`_low), the biomes that hold it, how often. */
export interface DepositKind {
  ore: string;
  b: string[];
  weight: number;
  /** Its rarity: of the patches drawn for it, how many are kept (0 to 1; default 1). */
  chance?: number;
  /** Its own radius (default: the map's `size`). */
  size?: [number, number];
  /** Never nearer the start than this (tiles). */
  from?: number;
  /** Pieces in one tile, from the poorest to the richest (default 60 to 600): more in the middle of a patch, and far from the start. */
  amount?: [number, number];
  /** Pieces in a whole patch, shared between its tiles (replaces `amount`): drawn from the seed, the far ones richer. */
  total?: [number, number];
}

/** Patches of ore scattered over the map (deposits.ts). */
export interface DepositsConf {
  /** Side of the cells the land is cut in (tiles): one patch at most in each. */
  cell: number;
  /** Chance that a cell holds a patch. */
  chance: number;
  /** Smallest and largest radius (tiles). */
  size: [number, number];
  /** No scattered patch this near the start (tiles). */
  clear: number;
  kinds: DepositKind[];
  /** Patches always there, near the start: centre, radius. */
  start: { ore: string; x: number; y: number; r: number }[];
}

/** Where the water keeps the plants away. */
export interface BanksConf {
  /** Bare bank along the rivers: the river's own width times this (1: none). */
  river: number;
  /** Bare levels above the sea. */
  sea: number;
  /** Words of the labels that do grow there, at the water's edge only (reeds). */
  keep: string[];
}

export interface ItemsConf {
  version: number;
  items: ItemDef[];
  deposits?: DepositsConf;
  banks?: BanksConf;
}


export interface MapConf {
  world: WorldConf;
  noise: NoiseConf;
  relief: ReliefConf;
  biomes: BiomesConf;
  items: ItemsConf;
}

export type MapFiles = Record<MapFileKey, string>;


/** What to generate: `size` × `size` samples from world tile (x, y), one every `step` tiles. */
export interface MapRegionRequest {
  x: number;
  y: number;
  size: number;
  /** 1 = every tile (exact, smoothed by chunk like the game); more = overview, not smoothed. */
  step: number;
}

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
  peakType: Uint8Array;
  /** Biome from the climate matrix only (index in biomes.biomes). */
  climate: Uint8Array;
  biome: Uint8Array;
  biomeRgb: Uint8Array;
  rgb: Uint8Array;
  item: Int16Array;
  ms: number;
}
