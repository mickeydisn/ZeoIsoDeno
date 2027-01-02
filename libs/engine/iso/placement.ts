/**
 * Where the game draws an asset cell over its tile (render/utils/drawAsset.ts).
 * Browser-safe, no imports: the asset tools (Row Composer,
 * Sheet Editor) draw their iso tile guide from these same numbers.
 *
 * The anchor is the projection of the item's map point (x, y, lvl): the
 * BOTTOM vertex of the floor diamond of map cell (x, y), whose surface spans
 * x..x+1, y..y+1. One map unit is ISO_TILE_STEP_X / ISO_TILE_STEP_Y screen px
 * (times mapGridTileScale), one level ISO_LVL_SCALE px (@iso-engine/iso/isomer.ts,
 * @iso-engine/iso/projector.ts).
 */
/** One cell of a sheet: one view of an asset (also exported by config/paths.ts). */
export const ASSET_CELL_W = 192;
export const ASSET_CELL_H = 224;

/** Size of a cell on screen at mapGridTileScale 1: the 192x224 cell is drawn at half size. */
export const ASSET_DRAW_W = ASSET_CELL_W / 2;
export const ASSET_DRAW_H = ASSET_CELL_H / 2;
/** Top-left of the drawn cell, from the anchor (screen px at scale 1). */
export const ASSET_DRAW_OFFSET_X = -ASSET_DRAW_W / 2;
export const ASSET_DRAW_OFFSET_Y = -ASSET_DRAW_H + 4;

/** Screen px of one map unit along x (and -y): +x goes right and up. */
export const ISO_TILE_STEP_X = 32;
export const ISO_TILE_STEP_Y = 16;
/** Screen px of one level (z), at mapGridMod 1, not scaled by mapGridTileScale. */
export const ISO_LVL_SCALE = 39;
