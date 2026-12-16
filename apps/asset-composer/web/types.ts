/** Row Composer app types: loaded images and selection. The config types are the engine's. */
import type { Layout } from "../../../libs/engine/asset/composer/layout.ts";

export * from "../../../libs/engine/asset/composer/types.ts";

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
