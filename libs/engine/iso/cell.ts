/** Where a sheet cell of any size falls on the screen, from the footprint it stands on. Pure, shared by the drawing and the mouse. */

/** Px of a sheet for one px on the screen at zoom 1 (sheet tile 128 x 64, screen tile 64 x 32). */
export const SHEET_SCALE = 2;
/** Px kept under the front corner of the footprint in a cell (generator/voxelBuilding/singleSheet.ts). */
const CELL_UNDER = 8;

export interface CellShape {
  /** Size of the cell in the sheet, px. */
  cw: number;
  ch: number;
  /**
   * The middle of the footprint in the cell, px. Absent: centred, the front corner 8 px above the bottom, as
   * singleSheet.ts and every 192 x 224 cell are made. The same in all directions.
   */
  centre?: readonly [number, number];
}

/** The front corner of a footprint of w x h tiles (as it lies on the map) in the cell, sheet px. */
export function cellAnchor(c: CellShape, w: number, h: number): [number, number] {
  const half = (h - w) * 32;
  return c.centre ? [c.centre[0] + half, c.centre[1] + (w + h) * 16] : [c.cw / 2 + half, c.ch - CELL_UNDER];
}
