/**
 * The shape of the ground as the rules meet it: the height of a corner of the tiles, what is water and
 * why a building is refused. One answer for the 3D game (chunks) and for the land in memory (land.ts). Pure.
 *
 * Heights are counted in 3D units, the same as the drawn columns. Tile (x, y) of the rules has its
 * corners on the samples (x, y) to (x + 1, y + 1) of the map: the 3D game draws the item of a sample
 * half a tile further, in the middle of that tile; a flat view draws it in the middle of its tile.
 */
import type { Point } from "../../game/types.ts";

/** 3D units of one map level, on a map that is not squeezed. */
export const LEVEL = 0.35;
/** Highest relief in 3D units: a taller world is squeezed to it. */
export const MAX_RELIEF = 30;
/** Steepest ground under a building, from its lowest to its highest corner (3D units). */
export const MAX_SLOPE = 0.75;

/** How the map levels become heights. */
export interface Relief {
  /** Lowest level of the world. */
  min: number;
  /** 3D units of one level. */
  unit: number;
  mountLvl: number;
  /** Display factor of the levels above the mountain level. */
  mountains: number;
  /** Tiles per 3D unit (1: one tile is one unit). */
  grain: number;
}

export const unitOf = (min: number, max: number, height = 1, grain = 1): number => height * Math.min(LEVEL, MAX_RELIEF / Math.max(1, max - min)) / grain;

/** Top of the column of a tile level (3D height). */
export function topOf(lvl: number, r: Relief): number {
  const l = Math.round(lvl), base = (l - Math.round(r.min)) * r.unit + 1 / r.grain;
  return Math.max(0.2 / r.grain, base + Math.max(0, l - r.mountLvl) * r.unit * (r.mountains - 1));
}

/** Height of the surface at corner (x, y): the 3 × 3 columns around, the middle counted twice. */
export function smoothTop(at: (x: number, y: number) => number, x: number, y: number, mod = 1): number {
  let sum = at(x, y), n = 1;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      sum += at(x + dx * mod, y + dy * mod);
      n++;
    }
  }
  return sum / n;
}

/** Sea or river. */
export const isWetSample = (fLvl: number, peakType: number, waterLvl: number): boolean => peakType === 1 || Math.floor(fLvl) < waterLvl;

export interface Corner {
  y: number;
  dry: boolean;
}

/** Lowest to highest corner and mean height of a set of tiles, and whether they are all dry. Null: a corner is not known. */
export function groundOfCells(cells: Point[], corner: (x: number, y: number) => Corner | null): { y: number; slope: number; dry: boolean } | null {
  let lo = Infinity, hi = -Infinity, sum = 0, n = 0, dry = true;
  for (const c of cells) {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const g = corner(c.x + dx, c.y + dy);
      if (!g) return null;
      lo = Math.min(lo, g.y);
      hi = Math.max(hi, g.y);
      sum += g.y;
      n++;
      dry &&= g.dry;
    }
  }
  return n ? { y: sum / n, slope: hi - lo, dry } : null;
}

/** Why the ground refuses a building, as a text code of the rules, or null. `rock`: a large rock stands on this tile. */
export function refusal(ground: { slope: number; dry: boolean } | null, cells: Point[], rock: (x: number, y: number) => boolean): string | null {
  if (!ground || !ground.dry) return "water_here";
  if (ground.slope > MAX_SLOPE) return "too_steep";
  return cells.some((c) => rock(c.x, c.y)) ? "plant_in_way" : null; // for a path; a building destroys it (game/land/clearing.ts)
}
