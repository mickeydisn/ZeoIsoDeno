import type { Face, TileDef } from "../types.ts";

/** Weight of a new tile: weights are relative, 100 leaves room to fine-tune. */
export const DEFAULT_TILE_WEIGHT = 100;

export interface TileOptions {
  weight?: number;
  isFrise?: boolean;
  color?: string;
  empty?: boolean;
  layer?: string;
  name?: string;
}

/** Builds a tile definition (the file's key order comes from `formatBuildingConfig`). */
export function createTile(face: Face, opts: TileOptions = {}): TileDef {
  const tile: TileDef = {
    face,
    weight: opts.weight ?? DEFAULT_TILE_WEIGHT,
    allowMove: true,
    isFrise: opts.isFrise ?? false,
    color: opts.color ?? "#aaa",
    ...(opts.empty ? { empty: true } : {}),
    functions: [
      { func: "lvlAvgSquare", size: 5 },
      { func: "lvlAvgSquare", size: 7 },
    ],
    variants: [],
  };
  if (opts.layer !== undefined) tile.layer = opts.layer;
  if (opts.name !== undefined) tile.name = opts.name;
  return tile;
}
