/**
 * The Row Composer's export, pure: which PNG each group gives, what each is
 * made of, and its pixels (Raster, no canvas). The browser (web/io/exporter.ts)
 * and the config pipeline on the server (libs/server/asset/builders.ts) share it.
 *
 * Export, NOT_USED skipped:
 *  - a group: one PNG, <group>.png. Rows are stacked, each the size of its
 *    layout (768x224, 1536x224 or 768x448);
 *  - an animation group (anim layout): one folder, <group lowercase>/, with
 *    one PNG per row (768x1792): anim-1.png, anim-2.png... (animFolder.ts).
 */
import { safeFileName } from "../../core/path.ts";
import { IDENTITY, type Matrix, Raster, type Rect, scale, translate } from "../../raster/raster.ts";
import { animFileName, animFolderName, isAnimFileName } from "../animFolder.ts";
import { cellsOf, normalizeCell, rowKey, sheetOf } from "./config.ts";
import { CELL_H, CELL_W, NOT_USED, ROW_H } from "./constants.ts";
import { groupLayout, type Layout, layoutGeometry, layoutOf, unitCount } from "./layout.ts";
import type { CellParams, ComposerState, SheetParams } from "./types.ts";

/** One row (asset) cut from a sheet. */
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

export interface ExportJob {
  /** The group. */
  name: string;
  /** Unique (case-insensitive) PNG path in the output folder: "Wall.png", "perso-move/anim-1.png". */
  filename: string;
  rows: RowSlice[];
}

/** The rows of each sheet ({ file, width, height }) by its layout. */
export function cutRows(sheets: Iterable<{ file: string; width: number; height: number }>, state: ComposerState): RowSlice[] {
  const rows: RowSlice[] = [];
  for (const sheet of sheets) {
    const layout = layoutOf(state, sheet.file);
    const { width, height } = layoutGeometry(layout);
    for (let index = 0; index < unitCount(sheet.height, layout); index++) {
      rows.push({ file: sheet.file, index, layout, width, height, sheetW: sheet.width, sheetH: sheet.height });
    }
  }
  return rows;
}

/** True when `group` exports a folder of animations (anim layout), not one PNG. */
export const isAnimGroup = (state: ComposerState, group: string): boolean =>
  group !== NOT_USED && groupLayout(state, group) === "anim";

/**
 * The export of each group, in the output folder: "<group>.png", or for an
 * animation group its folder "<group lowercase>" (holding anim-<n>.png).
 * Unique, case ignored (a clash takes "-2", "-3"...).
 */
export function exportNames(state: ComposerState): Map<string, string> {
  const used = new Set<string>();
  const names = new Map<string, string>();
  for (const group of state.groups) {
    if (group.name === NOT_USED) continue;
    const anim = isAnimGroup(state, group.name);
    const base = anim ? animFolderName(group.name) : safeFileName(group.name, "group");
    const ext = anim ? "" : ".png";
    let name = base + ext;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base}-${n}${ext}`;
    used.add(name.toLowerCase());
    names.set(group.name, name);
  }
  return names;
}

/** The PNG to write, from the rows found (`row(file, index)`: undefined when the sheet has no such row). */
export function exportJobs(state: ComposerState, row: (file: string, index: number) => RowSlice | undefined): ExportJob[] {
  const names = exportNames(state);
  const jobs: ExportJob[] = [];
  for (const group of state.groups) {
    const name = names.get(group.name);
    if (!name || !group.rows.length) continue;
    const rows = group.rows.map((r) => row(r.file, r.index)).filter((r): r is RowSlice => !!r);
    if (!rows.length) continue;
    if (isAnimGroup(state, group.name)) {
      rows.forEach((r, i) => jobs.push({ name: group.name, filename: `${name}/${animFileName(i)}`, rows: [r] }));
    } else jobs.push({ name: group.name, filename: name, rows });
  }
  return jobs;
}

/** A row lookup over `rows` (for exportJobs). */
export function rowLookup(rows: RowSlice[]): (file: string, index: number) => RowSlice | undefined {
  const map = new Map(rows.map((r) => [rowKey(r.file, r.index), r]));
  return (file, index) => map.get(rowKey(file, index));
}

/** True for a file of an animation folder ("perso-move/anim-3.png"): the composer owns it, it may delete it. */
export const isAnimExport = (filename: string): boolean =>
  filename.includes("/") && isAnimFileName(filename.slice(filename.lastIndexOf("/") + 1));

/**
 * What each PNG is made of (file name -> rows, cell and sheet params): a PNG
 * whose signature changed must be rendered again.
 */
export function exportSignatures(jobs: ExportJob[], state: ComposerState): Map<string, string> {
  return new Map(jobs.map((job) => {
    const files = [...new Set(job.rows.map((r) => r.file))].sort();
    return [job.filename, JSON.stringify({
      rows: job.rows.map((r) => [r.file, r.index, cellsOf(state, r.file, r.index)]),
      sheets: files.map((f) => [f, sheetOf(state, f)]),
    })];
  }));
}

/** The jobs whose PNG differs from `saved` (signatures of the last save). */
export function changedJobs(jobs: ExportJob[], state: ComposerState, saved: Map<string, string>): ExportJob[] {
  const now = exportSignatures(jobs, state);
  return jobs.filter((job) => saved.get(job.filename) !== now.get(job.filename));
}

// ---------- pixels ----------

/** Source x range of column `col` of `cols` in a sheet `srcW` wide. */
function colSpan(srcW: number, col: number, cols: number): [number, number] {
  return [Math.round((col * srcW) / cols), Math.round(((col + 1) * srcW) / cols)];
}

const CELL: Rect = { x: 0, y: 0, w: CELL_W, h: CELL_H };

/** One cell of row `index` of `sheet` after the sheet params (scaled, bottom-centred, shifted). */
function cellSource(sheet: Raster | undefined, layout: Layout, index: number, p: SheetParams, col: number, band: number): Raster {
  const out = new Raster(CELL_W, CELL_H);
  if (!sheet) return out;
  const { cols, bands } = layoutGeometry(layout);
  const y0 = (index * bands + band) * ROW_H;
  const y1 = Math.min(sheet.height, y0 + ROW_H);
  const [x0, x1] = colSpan(sheet.width, col, cols);
  const sw0 = x1 - x0, sh0 = y1 - y0;
  if (sw0 <= 0 || sh0 <= 0) return out;
  const dx = (CELL_W - sw0 * p.scale) / 2 + p.offsetX;
  const dy = CELL_H - sh0 * p.scale + p.offsetY;
  const m: Matrix = translate(scale(translate(IDENTITY, dx, dy), p.scale, p.scale), -x0, -y0);
  out.draw(sheet, { x: x0, y: y0, w: sw0, h: sh0 }, m, CELL);
  return out;
}

/** Draws a row at (0, top) of `out`: each cell of its layout, then the cell params (older configs). */
function drawRow(out: Raster, sheet: Raster | undefined, row: RowSlice, p: SheetParams, cells: CellParams[], top: number): void {
  layoutGeometry(row.layout).cells.forEach(({ col, band }, k) => {
    const cell = normalizeCell(cells[k]);
    const source = cellSource(sheet, row.layout, row.index, p, col, band);
    const x = col * CELL_W, y = top + band * CELL_H;
    let m = translate(IDENTITY, x + CELL_W / 2 + cell.offsetX, y + CELL_H / 2 + cell.offsetY);
    m = translate(scale(m, cell.scale, cell.scale), -CELL_W / 2, -CELL_H / 2);
    out.draw(source, CELL, m, { x, y, w: CELL_W, h: CELL_H });
  });
}

/** The PNG of a job: its rows stacked, each from its decoded sheet (`sheets`: by file name). */
export function renderJob(job: ExportJob, state: ComposerState, sheets: ReadonlyMap<string, Raster>): Raster {
  const out = new Raster(Math.max(...job.rows.map((r) => r.width)), job.rows.reduce((sum, r) => sum + r.height, 0));
  let top = 0;
  for (const row of job.rows) {
    drawRow(out, sheets.get(row.file), row, sheetOf(state, row.file), cellsOf(state, row.file, row.index), top);
    top += row.height;
  }
  out.premultiplyRound();
  return out;
}
