/// <reference lib="dom" />
/**
 * Export: one PNG per group, NOT_USED skipped. Rows are stacked, each the
 * size of its layout (768x224, 1536x224, 768x448 or 768x1792).
 */
import { safeFileName } from "../../../lib/web/fsAccess.ts";
import { NOT_USED } from "../../../lib/engine/asset/composer/constants.ts";
import { cellsOf, sheetOf } from "../../../lib/engine/asset/composer/config.ts";
import type { RowPainter } from "../render/rowPainter.ts";
import type { ComposerState, RowSlice } from "../types.ts";
import type { SheetLibrary } from "./library.ts";

export interface ExportJob {
  name: string;
  /** Unique (case-insensitive) PNG file name. */
  filename: string;
  rows: RowSlice[];
}

export function exportJobs(state: ComposerState, library: SheetLibrary): ExportJob[] {
  const used = new Set<string>();
  const jobs: ExportJob[] = [];
  for (const group of state.groups) {
    if (group.name === NOT_USED || !group.rows.length) continue;
    const base = safeFileName(group.name, "group");
    let filename = base + ".png";
    for (let n = 2; used.has(filename.toLowerCase()); n++) filename = `${base}-${n}.png`;
    used.add(filename.toLowerCase());
    const rows = group.rows.map((r) => library.row(r.file, r.index)).filter((r): r is RowSlice => !!r);
    if (rows.length) jobs.push({ name: group.name, filename, rows });
  }
  return jobs;
}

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
