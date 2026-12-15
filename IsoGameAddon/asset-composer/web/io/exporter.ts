/// <reference lib="dom" />
/**
 * Export, NOT_USED skipped:
 *  - a group: one PNG, <group>.png. Rows are stacked, each the size of its
 *    layout (768x224, 1536x224 or 768x448);
 *  - an animation group (anim layout): one folder, <group lowercase>/, with
 *    one PNG per row (768x1792): anim-1.png, anim-2.png... (animFolder.ts).
 */
import { safeFileName } from "../../../lib/web/fsAccess.ts";
import { NOT_USED } from "../../../lib/engine/asset/composer/constants.ts";
import { cellsOf, sheetOf } from "../../../lib/engine/asset/composer/config.ts";
import { groupLayout } from "../../../lib/engine/asset/composer/layout.ts";
import { animFileName, animFolderName, isAnimFileName } from "../../../lib/engine/asset/animFolder.ts";
import type { RowPainter } from "../render/rowPainter.ts";
import type { ComposerState, RowSlice } from "../types.ts";
import type { SheetLibrary } from "./library.ts";

export interface ExportJob {
  /** The group. */
  name: string;
  /** Unique (case-insensitive) PNG path in the output folder: "Wall.png", "perso-move/anim-1.png". */
  filename: string;
  rows: RowSlice[];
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

export function exportJobs(state: ComposerState, library: SheetLibrary): ExportJob[] {
  const names = exportNames(state);
  const jobs: ExportJob[] = [];
  for (const group of state.groups) {
    const name = names.get(group.name);
    if (!name || !group.rows.length) continue;
    const rows = group.rows.map((r) => library.row(r.file, r.index)).filter((r): r is RowSlice => !!r);
    if (!rows.length) continue;
    if (isAnimGroup(state, group.name)) {
      rows.forEach((row, i) => jobs.push({ name: group.name, filename: `${name}/${animFileName(i)}`, rows: [row] }));
    } else jobs.push({ name: group.name, filename: name, rows });
  }
  return jobs;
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

/** The group image as PNG, without guides. */
export async function renderGroupPng(
  rows: RowSlice[],
  state: ComposerState,
  library: SheetLibrary,
  painter: RowPainter,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(...rows.map((r) => r.width));
  canvas.height = rows.reduce((sum, r) => sum + r.height, 0);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  let y = 0;
  for (const row of rows) {
    painter.draw(ctx, {
      sheet: library.sheets.get(row.file),
      index: row.index,
      layout: row.layout,
      sheetParams: sheetOf(state, row.file),
      cells: cellsOf(state, row.file, row.index),
    }, 0, y);
    y += row.height;
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not encode PNG");
  return blob;
}
