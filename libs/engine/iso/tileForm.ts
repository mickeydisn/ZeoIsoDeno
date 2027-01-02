/**
 * Tile iso, the geometry under it: the game's tile in a sheet cell, the form
 * drawn over it and the mask of a row. The presets, ranges and labels are in
 * asset/tileIso/tileIsoConfig.ts, the drawing in tileOutline.ts.
 */
import {
  ASSET_CELL_H,
  ASSET_CELL_W,
  ASSET_DRAW_H,
  ASSET_DRAW_OFFSET_X,
  ASSET_DRAW_OFFSET_Y,
  ASSET_DRAW_W,
  ISO_LVL_SCALE,
  ISO_TILE_STEP_X,
  ISO_TILE_STEP_Y,
} from "./placement.ts";

// ---------- geometry: where the game puts the tile in a cell ----------

/** Cell pixels per screen pixel of the game at mapGridTileScale 1 (the cell is drawn at half size). */
const CELL_PER_SCREEN = ASSET_CELL_W / ASSET_DRAW_W;

/**
 * The game's tile in a 192x224 cell (placement.ts):
 *  - anchor: the bottom vertex of the tile at level 0 (96, 216);
 *  - stepX / stepY: cell px of one map unit (half the tile's width / height:
 *    the tile is 128x64);
 *  - levelH: cell px of one level (78). The game scales the cell and the item
 *    level by mapGridTileScale alike, so these hold at every zoom.
 */
export const TILE_ISO = {
  cellW: ASSET_CELL_W,
  cellH: ASSET_CELL_H,
  anchorX: -ASSET_DRAW_OFFSET_X * (ASSET_CELL_W / ASSET_DRAW_W),
  anchorY: -ASSET_DRAW_OFFSET_Y * (ASSET_CELL_H / ASSET_DRAW_H),
  stepX: ISO_TILE_STEP_X * CELL_PER_SCREEN,
  stepY: ISO_TILE_STEP_Y * CELL_PER_SCREEN,
  levelH: ISO_LVL_SCALE * CELL_PER_SCREEN,
} as const;

/**
 * Direction of a cell -> quarter turns from NE, counter-clockwise seen from
 * above (the game's 4 views, plus the 8-axes and perso / anim ones).
 */
export const DIR_TURNS: Readonly<Record<string, number>> = {
  NE: 0,
  N: 0.5,
  NW: 1,
  W: 1.5,
  SW: 2,
  S: 2.5,
  SE: 3,
  E: 3.5,
};

// ---------- forms ----------

export type FormKind =
  | "tile"
  | "box"
  | "corner"
  | "slope"
  | "roofCorner"
  | "roofValley"
  | "pyramid";

/** The forms with a slope: they have a start height (`b`). */
export const SLOPED_KINDS: readonly FormKind[] = ["slope", "roofCorner", "roofValley", "pyramid"];
export const isSloped = (kind: FormKind): boolean => SLOPED_KINDS.includes(kind);

/** The volume drawn over a cell. */
export interface TileIsoForm {
  kind: FormKind;
  /** Footprint, in tiles: along the form's own x (w) and y (d). */
  w: number;
  d: number;
  /** Height in levels (of a sloped form: of the slope, above its start). */
  h: number;
  /** Footprint centre from the tile centre, in tiles (in the NE cell). */
  x: number;
  y: number;
  /** Base above the tile, in levels. */
  z: number;
  /** Thickness of the walls of a wall corner, in tiles. */
  t: number;
  /**
   * Where the slope starts, in levels above the base (sloped forms only,
   * SLOPED_KINDS): straight walls up to it, then the slope rises h more.
   */
  b: number;
  /** Quarter turns in the NE cell (0..3). */
  rot: number;
  /** The other cells of a row turn with their direction. */
  turn: boolean;
}

/**
 * What is erased from a cell:
 *  - off: nothing;
 *  - tile: everything under the game's tile (the 1x1 diamond at level 0);
 *  - base: everything under the form's footprint;
 *  - shape: everything outside the form's outline.
 * The margin (px) moves that border outwards. The mask is part of the
 * export: the saved PNG is masked like the stage shows it.
 */
export type MaskMode = "off" | "tile" | "base" | "shape";

/** The tile iso of one row (asset): its form and its mask. */
export interface TileIsoConf {
  form: TileIsoForm;
  mask: MaskMode;
  /** Px added around the masked border. */
  margin: number;
}
