import type { Layout } from "./layout.ts";

/** Scale and shift applied to every row of one sheet (PNG file), and how it is cut. */
export interface SheetParams {
  scale: number;
  offsetX: number;
  offsetY: number;
  /** How the sheet is cut into rows (model/layout.ts); unset: not known yet. */
  layout?: Layout;
}

/**
 * Shift and scale of one cell, applied after the sheet params. No longer
 * edited in the Row Composer (cells are fixed in the Sheet Editor): kept so
 * older configs render the same; the Row section clears them.
 */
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
   * iso-config/asset-composer/; "" for a conf-composer.json kept
   * inside the folder.
   */
  folder: string;
  inputPath: string;
  outputPath: string;
  /** View zoom of the stage canvases (not exported). */
  imageScale: number;
  activeGroup: string;
  /** Guides: the game's tile, and each row's form (tile iso, set in the Sheet Editor). */
  showTiles: boolean;
  showForm: boolean;
  sheets: Record<string, SheetParams>;
  /** The first group is always NOT_USED. */
  groups: Group[];
}

/** conf-composer.json (version 2), snake_case on disk. */
export interface ComposerConfigFile {
  version: 2;
  /** Only in the configs of iso-config/asset-composer/. */
  folder?: string;
  input_path: string;
  output_path: string;
  image_scale: number;
  active_group: string;
  show_tiles: boolean;
  show_form: boolean;
  sheets: Record<string, { scale: number; offset_x: number; offset_y: number; layout?: string }>;
  groups: {
    name: string;
    rows: {
      file: string;
      index: number;
      cells: { offset_x: number; offset_y: number; scale: number }[];
    }[];
  }[];
}
