/**
 * Far away the plants and walls are in the pictures of the land: those before a sprite are drawn again, inside its
 * rectangle only. Here, which tiles and which rectangles.
 */
import { ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LAND_SIDE, type LandSquare, type SceneLand, tileKey } from "./land.ts";
import type { Patch } from "./patches.ts";

/** How many tiles in front of a sprite a plant may still cover it. */
const PLANT_REACH = 5;

/** A tower is seen over what stands far behind it. `highest`: px the land rises over a tile's own picture. */
export const plantReach = (highest: number): number => PLANT_REACH + Math.ceil(highest / (2 * SY));

/** The tile of a `tileKey`. */
export const keyX = (key: number): number => Math.floor(key / 0x100000) - 0x80000;
export const keyY = (key: number): number => key % 0x100000 - 0x80000;

/** Adds a patch to those of a tile; true when the tile had some already. */
export function mark(tiles: Map<number, number[]>, key: number, patch: number): boolean {
  const known = tiles.get(key);
  // a few patches a tile: a list is made much faster than a set, and there are thousands of tiles at each picture
  if (!known) tiles.set(key, [patch]);
  else if (!known.includes(patch)) known.push(patch);
  return !!known;
}

const inSquare = (x: number, y: number): number => (x & (LAND_SIDE - 1)) * LAND_SIDE + (y & (LAND_SIDE - 1));

export class Mend {
  /** The tiles whose plants and walls are drawn again, and in which patches. */
  readonly before = new Map<number, number[]>();
  /** The rectangle of each sprite drawn. */
  readonly patches: Patch[] = [];
  /** The tiles of a square something stands on. */
  private taken = new WeakMap<LandSquare, Uint8Array>();

  constructor(private land: SceneLand) {}

  clear(): void {
    this.before.clear();
    this.patches.length = 0;
  }

  /** Marks the tiles in front of a footprint whose plants may cover it, in its patch. */
  plantsBefore(x: number, y: number, w: number, h: number, patch: number, highest: number): void {
    const reach = plantReach(highest);
    for (let i = -reach; i < w; i++) {
      for (let j = -reach; j < h; j++) if ((i < 0 || j < 0) && i - j <= w + 1 && j - i <= h + 1 && this.stands(x + i, y + j)) mark(this.before, tileKey(x + i, y + j), patch);
    }
  }

  /** Does something of the land stand on this tile? */
  private stands(x: number, y: number): boolean {
    const square = this.land.square(Math.floor(x / LAND_SIDE), Math.floor(y / LAND_SIDE));
    if (!square) return false;
    let taken = this.taken.get(square);
    if (!taken) {
      this.taken.set(square, taken = new Uint8Array(LAND_SIDE * LAND_SIDE));
      for (const t of square.things) taken[inSquare(Math.round(t.x), Math.round(t.y))] = 1;
    }
    return taken[inSquare(x, y)] > 0;
  }
}
