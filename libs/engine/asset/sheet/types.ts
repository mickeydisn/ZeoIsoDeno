/** Sheet Editor types. On disk (snake_case): model.ts parseConfig / formatConfig. */
import type { TileIsoConf } from "../tileIso/model.ts";
import type { DeriveKind } from "../tileIso/derive.ts";

/** 0: none; 1: the left half is mirrored onto the right; 2: the right half onto the left. */
export type Mirror = 0 | 1 | 2;

/** What a modifier does to a cell (192x224) of a sheet. */
export interface Mods {
  offsetX: number;
  offsetY: number;
  /** Uniform scale; scaleX / scaleY multiply it on one axis. */
  scale: number;
  scaleX: number;
  scaleY: number;
  flipH: boolean;
  mirror: Mirror;
  /** Colours: hue -180..180 degrees; saturation, contrast, light -100..100. */
  hue: number;
  sat: number;
  con: number;
  bri: number;
}

/** Where a modifier applies. */
export type Scope = "sheet" | "row" | "cell";

/**
 * One picture of a cell's content: source cell `from` ("row:col" of the
 * source sheet) drawn with `mods` (on top of the cell's own modifiers).
 */
export interface Layer {
  from: string;
  mods: Mods;
}

/**
 * The modifiers of one sheet: on all of it, on rows (by index), on cells
 * ("row:col"); and the cells whose content is not their own source cell
 * (Shift+drag: copied, swapped, merged or emptied), by "row:col": the layers
 * drawn bottom to top ([]: an empty cell). `tiles`: the tile iso of rows
 * (by index) whose form or mask is not the default cube; a mask is rendered.
 * `derive`: the rows a slope or a wall row adds under the sheet, by its
 * index (tileIso/derive.ts: roof corners of a slope, the wall corner of a
 * wall, built from its cells).
 */
export interface SheetMods {
  sheet: Mods;
  rows: Record<string, Mods>;
  cells: Record<string, Mods>;
  layers: Record<string, Layer[]>;
  tiles: Record<string, TileIsoConf>;
  derive: Record<string, DeriveKind[]>;
}

/** iso-config/asset-sheet-editor/<dir>.json: the modified sheets of img/asset-gen/<dir>. */
export interface DirConfig {
  version: number;
  dir: string;
  /** By PNG name (the original, never the _fixed one). */
  sheets: Record<string, SheetMods>;
}

/** A cell of the sheet shown. */
export interface CellPos {
  row: number;
  col: number;
}
