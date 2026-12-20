/**
 * Pure helpers of the top-down world view (the game-world app): the area a
 * view may ask for, how the tiles of an area are packed into typed arrays
 * (cheap to send from the worker to the page), and the rule "this tile is
 * changed from the generated original" and its reset.
 * No DOM, no Deno.
 *
 *   deno test -A libs/engine/world/tests/view_test.ts
 */
import type { Tile } from "../map/tile.ts";
import { diffTile } from "../map/tileDelta.ts";

/** The biggest area one request may ask for, in tiles per side. */
export const REGION_MAX = 256;

/** Bits of the packed `flags` array. */
export const TILE_FLAG = {
  block: 1,
  frise: 2,
  water: 4,
  /** The tile differs from what the generator made (it has saved deltas). */
  changed: 8,
} as const;

/** What the page asks: the corners are tile coordinates, both included. */
export interface RegionRequest {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** A clamped area: `w × h` tiles from (x0, y0). */
export interface Region {
  x0: number;
  y0: number;
  w: number;
  h: number;
}

/**
 * The asked area, with its corners in order, whole numbers and at most
 * `max` tiles per side (the far side is cut). Bad numbers give a 1 × 1 area.
 */
export function clampRegion(r: RegionRequest, max = REGION_MAX): Region {
  const n = (v: number) => (Number.isFinite(v) ? Math.floor(v) : 0);
  const xa = n(r.x0), xb = n(r.x1), ya = n(r.y0), yb = n(r.y1);
  const x0 = Math.min(xa, xb), y0 = Math.min(ya, yb);
  return {
    x0,
    y0,
    w: Math.min(max, Math.abs(xb - xa) + 1),
    h: Math.min(max, Math.abs(yb - ya) + 1),
  };
}

/** What the view reads from one tile. */
export interface TileSample {
  lvl: number;
  /** [r, g, b, (a)] */
  color: ArrayLike<number>;
  isBlock: boolean;
  isFrise: boolean;
  water: boolean;
  /** Number of items on the tile (items + the item box, if any). */
  itemCount: number;
  /** 0 = no building, else the building id. */
  buildingId: number;
  changed: boolean;
}

/** The tiles of a region, one value per tile in row order: index = (y - y0) * w + (x - x0). */
export interface PackedRegion extends Region {
  height: Float32Array;
  /** r, g, b per tile (3 values). */
  rgb: Uint8Array;
  /** `TILE_FLAG` bits. */
  flags: Uint8Array;
  /** Item count, capped at 255. */
  items: Uint8Array;
  /** 0 = no building. */
  building: Int32Array;
}

/** The `flags` byte of a sample. */
export function tileFlags(s: TileSample): number {
  return (s.isBlock ? TILE_FLAG.block : 0) |
    (s.isFrise ? TILE_FLAG.frise : 0) |
    (s.water ? TILE_FLAG.water : 0) |
    (s.changed ? TILE_FLAG.changed : 0);
}

/** Index of tile (x, y) in a packed region, -1 outside it. */
export function packedIndex(p: Region, x: number, y: number): number {
  const i = x - p.x0, j = y - p.y0;
  return i < 0 || j < 0 || i >= p.w || j >= p.h ? -1 : j * p.w + i;
}

/** Pack the tiles of `region`; `sampleAt` gives one tile. */
export function packRegion(
  region: Region,
  sampleAt: (x: number, y: number) => TileSample,
): PackedRegion {
  const n = region.w * region.h;
  const out: PackedRegion = {
    ...region,
    height: new Float32Array(n),
    rgb: new Uint8Array(n * 3),
    flags: new Uint8Array(n),
    items: new Uint8Array(n),
    building: new Int32Array(n),
  };
  let k = 0;
  for (let j = 0; j < region.h; j++) {
    for (let i = 0; i < region.w; i++, k++) {
      const s = sampleAt(region.x0 + i, region.y0 + j);
      out.height[k] = s.lvl;
      out.rgb[k * 3] = s.color[0];
      out.rgb[k * 3 + 1] = s.color[1];
      out.rgb[k * 3 + 2] = s.color[2];
      out.flags[k] = tileFlags(s);
      out.items[k] = Math.min(255, s.itemCount);
      out.building[k] = s.buildingId;
    }
  }
  return out;
}

/** Read one tile back from a packed region (null outside it). */
export function unpackTile(
  p: PackedRegion,
  x: number,
  y: number,
): TileSample | null {
  const k = packedIndex(p, x, y);
  if (k < 0) return null;
  const f = p.flags[k];
  return {
    lvl: p.height[k],
    color: [p.rgb[k * 3], p.rgb[k * 3 + 1], p.rgb[k * 3 + 2], 255],
    isBlock: (f & TILE_FLAG.block) !== 0,
    isFrise: (f & TILE_FLAG.frise) !== 0,
    water: (f & TILE_FLAG.water) !== 0,
    itemCount: p.items[k],
    buildingId: p.building[k],
    changed: (f & TILE_FLAG.changed) !== 0,
  };
}

/**
 * The rule "changed from the original": the tile has an edit that differs
 * from the tile a fresh chunk makes (level `cell.lvl`, generated colour and
 * items, no block, no frise, no item box). It is the save code's delta rule
 * (`diffTile`), except for the level: a fresh chunk smooths its levels
 * (`cell.lvl`), while the save code compares with the raw `genLvl2`, so a
 * smoothed tile would count as changed without any edit.
 */
export function isTileChanged(tile: Tile): boolean {
  const delta = diffTile(tile);
  if (!delta) return false;
  const { x: _x, y: _y, lvl, ...rest } = delta;
  if (lvl !== undefined && lvl !== tile.cell.lvl) return true;
  return Object.keys(rest).length > 0;
}

/** Water: the generated water surface is above the generated ground. */
export function isWaterTile(tile: Tile): boolean {
  return tile.genLvlWater > tile.genLvl;
}

/** Items shown for a tile: its items plus its item box. */
export function itemCountOf(tile: Tile): number {
  return tile.items.length + (tile.itemsBox ? 1 : 0);
}

/**
 * Put a tile back to what the generator made: level, colour, block, frise,
 * items and item box. Uses the tile's own setters, so the map tells its
 * listeners (the game marks the chunk for saving). The caller still has to
 * mark the chunk (nothing changes when the tile was already original).
 */
export function resetTile(tile: Tile): void {
  // Frise locks level and colour, so it goes first.
  tile.isFrise = false;
  tile.isBlock = false;
  tile.lvl = tile.cell.lvl; // what a fresh chunk gives this tile
  tile.color = [...tile.genColor];
  tile.items = [...tile.genItems];
  tile.itemsRemoved = false;
  tile.itemsBox = null;
  tile.itemsBoxRemoved = false;
}
