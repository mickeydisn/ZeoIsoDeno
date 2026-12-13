import type { Layout } from "./model/layout.ts";

/** Scale and shift applied to every row of one sheet (PNG file), and how it is cut. */
export interface SheetParams {
  scale: number;
  offsetX: number;
  offsetY: number;
  /** How the sheet is cut into rows (model/layout.ts); unset: not known yet. */
  layout?: Layout;
}

/** Shift and scale of one cell, applied after the sheet params. */
export interface CellParams {
  offsetX: number;
  offsetY: number;
  scale: number;
}

/**
 * A row of a sheet placed in a group: one asset, with its cells (4 or 8,
 * by the sheet's layout).
 */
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
  /**
   * Working folder relative to the repository root, for a config of
   * IsoConf/composer/; "" for a conf-composer.json kept
   * inside the folder.
   */
  folder: string;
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

/** One row (asset) cut from a loaded sheet. */
export interface RowSlice {
  file: string;
  index: number;
  layout: Layout;
  /** Size of the row: the layout's unit. */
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

/** A selected row (no cell). */
export interface RowSel {
  file: string;
  index: number;
}

/** The selected cell. */
export interface CellRef {
  file: string;
  index: number;
  /** Cell index in the row (layoutGeometry().cells). */
  col: number;
}

/** conf-composer.json (version 2), snake_case on disk. */
export interface ComposerConfigFile {
  version: 2;
  /** Only in the configs of IsoConf/composer/. */
  folder?: string;
  input_path: string;
  output_path: string;
  image_scale: number;
  active_group: string;
  show_tiles: boolean;
  show_tiles_up: boolean;
  tiles_up_distance: number;
  sheets: Record<string, { scale: number; offset_x: number; offset_y: number; layout?: string }>;
  groups: {
    name: string;
    rows: { file: string; index: number; cells: { offset_x: number; offset_y: number; scale: number }[] }[];
  }[];
}
