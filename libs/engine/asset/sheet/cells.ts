/** Cells of a sheet: their keys, the sheet grid, and the content of a cell (moved, merged, emptied). Pure. */
import { ASSET_CELL_H, ASSET_CELL_W } from "../../config/paths.ts";
import type { CellPos, Layer, Mods, Scope, SheetMods } from "./types.ts";
import { combineMods, defaultMods, isDefaultMods } from "./mods.ts";

export const CELL_W = ASSET_CELL_W;
export const CELL_H = ASSET_CELL_H;

export const cellKey = (row: number, col: number): string => `${row}:${col}`;

/** "row:col" to [row, col]. */
export const parseKey = (key: string): [number, number] => {
  const [r, c] = key.split(":").map(Number);
  return [r, c];
};

/** What cell (row, col) shows, bottom to top: its own source cell unless it was moved. */
export function cellLayers(s: SheetMods | undefined, row: number, col: number): Layer[] {
  const key = cellKey(row, col);
  return s?.layers[key] ?? [{ from: key, mods: defaultMods() }];
}

/** The cell shows its own source cell, as it is. */
export const isOwn = (layers: Layer[], key: string): boolean =>
  layers.length === 1 && layers[0].from === key && isDefaultMods(layers[0].mods);

function setLayers(s: SheetMods, key: string, layers: Layer[]): void {
  if (isOwn(layers, key)) delete s.layers[key];
  else s.layers[key] = layers.map((l) => ({ from: l.from, mods: { ...l.mods } }));
}

function setCellMods(s: SheetMods, key: string, m: Mods | undefined): void {
  if (!m || isDefaultMods(m)) delete s.cells[key];
  else s.cells[key] = { ...m };
}

/** Cell `dst` gets the content and the cell modifiers of `src` (src unchanged). */
export function copyCell(s: SheetMods, src: CellPos, dst: CellPos): void {
  const sk = cellKey(src.row, src.col), dk = cellKey(dst.row, dst.col);
  if (sk === dk) return;
  setLayers(s, dk, cellLayers(s, src.row, src.col));
  setCellMods(s, dk, s.cells[sk]);
}

/** Cells `a` and `b` trade their content and cell modifiers. */
export function swapCells(s: SheetMods, a: CellPos, b: CellPos): void {
  const ak = cellKey(a.row, a.col), bk = cellKey(b.row, b.col);
  if (ak === bk) return;
  const la = cellLayers(s, a.row, a.col), lb = cellLayers(s, b.row, b.col);
  const ma = s.cells[ak], mb = s.cells[bk];
  setLayers(s, ak, lb);
  setLayers(s, bk, la);
  setCellMods(s, ak, mb);
  setCellMods(s, bk, ma);
}

/**
 * `src` is drawn over `dst`: dst keeps its content and gets the layers of src
 * on top. The cell modifiers of both go into their layers, so each part looks
 * as before; dst's cell modifiers are then reset (src unchanged). Row and
 * sheet modifiers stay those of dst's place.
 */
export function mergeCell(s: SheetMods, src: CellPos, dst: CellPos): void {
  const sk = cellKey(src.row, src.col), dk = cellKey(dst.row, dst.col);
  if (sk === dk) return;
  const bake = (layers: Layer[], cell: Mods | undefined) =>
    layers.map((l) => ({ from: l.from, mods: cell ? combineMods(cell, l.mods) : l.mods }));
  const layers = [...bake(cellLayers(s, dst.row, dst.col), s.cells[dk]), ...bake(cellLayers(s, src.row, src.col), s.cells[sk])];
  setLayers(s, dk, layers);
  delete s.cells[dk];
}

/** The cell shows nothing (its cell modifiers are dropped). */
export function emptyCell(s: SheetMods, pos: CellPos): void {
  const k = cellKey(pos.row, pos.col);
  s.layers[k] = [];
  delete s.cells[k];
}

/** The cell shows its own source cell again (its cell modifiers are kept). */
export function restoreCell(s: SheetMods, pos: CellPos): void {
  delete s.layers[cellKey(pos.row, pos.col)];
}

/** Columns and rows of a sheet: every pixel is in a cell (partial cells at the right and bottom). */
export function sheetGrid(width: number, height: number): { cols: number; rows: number } {
  return { cols: Math.max(1, Math.ceil(width / CELL_W)), rows: Math.max(1, Math.ceil(height / CELL_H)) };
}

/** Cells of the grid a scope covers. */
export function scopeCells(scope: Scope, row: number, col: number, grid: { cols: number; rows: number }): [number, number][] {
  if (scope === "cell") return [[row, col]];
  const rows = scope === "row" ? [row] : Array.from({ length: grid.rows }, (_, r) => r);
  return rows.flatMap((r) => Array.from({ length: grid.cols }, (_, c) => [r, c] as [number, number]));
}

export const byNumber = (a: string, b: string) => {
  const [a0, a1 = 0] = a.split(":").map(Number), [b0, b1 = 0] = b.split(":").map(Number);
  return a0 - b0 || a1 - b1;
};
