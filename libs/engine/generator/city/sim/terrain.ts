/**
 * Terrain of the city simulator.
 *
 * The preview map is a square of the shared map (`@iso-engine/map`), made by
 * the Map Generator's engine from a map config: same levels, water and
 * colours as the game. `Terrain` is what the UI reads of it: plain arrays.
 */

/** The preview map: a square of the world, from a map config of iso-config/generator-map/. */
export interface TerrainParams {
  /** Map config name (iso-config/generator-map/<map>/). */
  map: string;
  /** World tile of the map's top-left corner. */
  x: number;
  y: number;
  /** Width and height in tiles. */
  size: number;
  /** Tiles covered by one building (the game grows a real building there). */
  buildSize: number;
}

export const DEFAULT_TERRAIN: TerrainParams = {
  map: "default",
  x: -130,
  y: -130,
  size: 260,
  buildSize: 14,
};

type NumKey = Exclude<keyof TerrainParams, "map">;

/** Ranges for the UI and for clamping stored values. */
export const TERRAIN_RANGES: Record<
  NumKey,
  { min: number; max: number; step: number }
> = {
  x: { min: -1e6, max: 1e6, step: 1 },
  y: { min: -1e6, max: 1e6, step: 1 },
  size: { min: 60, max: 2000, step: 10 },
  buildSize: { min: 1, max: 80, step: 1 },
};

export interface Terrain {
  size: number;
  /** Level of each tile (index y * size + x). */
  lvl: Float32Array;
  /** 1 = blocked (the pathfinder refuses it). */
  block: Uint8Array;
  /** 1 = water, for the colours and the tile info. */
  water: Uint8Array;
  /** Per-tile random 0..1, the game's tile.rFlore. */
  rFlore: Float32Array;
  /** Ground colour of each tile (rgb, 3 per tile). */
  rgb: Uint8Array;
}

/** Seed of the building shapes for a preview map (stands in for the game's building generator). */
export const terrainSeed = (p: TerrainParams): number =>
  (Math.imul(p.x | 0, 73856093) ^ Math.imul(p.y | 0, 19349663)) >>> 0;
