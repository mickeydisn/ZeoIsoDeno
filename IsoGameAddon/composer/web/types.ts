/** Scale and shift applied to every row of one sheet (PNG file). */
export interface SheetParams {
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** Shift and scale of one cell, applied after the sheet params. */
export interface CellParams {
  offsetX: number;
  offsetY: number;
  scale: number;
}

/** A row of a sheet placed in a group, with its four cells. */
export interface RowRef {
  file: string;
  index: number;
  cells: CellParams[];
}

export interface Group {
  name: string;
  rows: RowRef[];
}

/** Everything saved in conf-composer.json. */
export interface ComposerState {
  inputPath: string;
  outputPath: string;
  /** View zoom of the stage canvases (not exported). */
  imageScale: number;
  activeGroup: string;
  showTiles: boolean;
  showTilesUp: boolean;
  tilesUpDistance: number;
  sheets: Record<string, SheetParams>;
  /** The first group is always NOT_USED. */
  groups: Group[];
}

/** One row cut from a loaded sheet. */
export interface RowSlice {
  file: string;
  index: number;
  width: number;
  height: number;
  sheetW: number;
  sheetH: number;
}

export type SheetImage = ImageBitmap | HTMLImageElement;

export interface LoadedSheet {
  file: string;
  image: SheetImage;
  width: number;
  height: number;
}

/** The selected cell. */
export interface CellRef {
  file: string;
  index: number;
  col: number;
}

/** conf-composer.json (version 2), snake_case on disk. */
export interface ComposerConfigFile {
  version: 2;
  input_path: string;
  output_path: string;
  image_scale: number;
  active_group: string;
  show_tiles: boolean;
  show_tiles_up: boolean;
  tiles_up_distance: number;
  sheets: Record<string, { scale: number; offset_x: number; offset_y: number }>;
  groups: {
    name: string;
    rows: { file: string; index: number; cells: { offset_x: number; offset_y: number; scale: number }[] }[];
  }[];
}
