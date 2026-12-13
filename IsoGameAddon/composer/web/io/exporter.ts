/// <reference lib="dom" />
/** Export: one PNG per group (rows stacked, 768 x 224 each), NOT_USED skipped. */
import { safeFileName } from "../../../core/web/fsAccess.ts";
import { NOT_USED, ROW_H, ROW_W } from "../constants.ts";
import { cellsOf, sheetOf } from "../model/config.ts";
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

/** The group image as PNG, without guides. */
export async function renderGroupPng(
  rows: RowSlice[],
  state: ComposerState,
  library: SheetLibrary,
  painter: RowPainter,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = ROW_W;
  canvas.height = ROW_H * rows.length;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  rows.forEach((row, i) => {
    painter.draw(ctx, {
      sheet: library.sheets.get(row.file),
      index: row.index,
      sheetParams: sheetOf(state, row.file),
      cells: cellsOf(state, row.file, row.index),
    }, 0, i * ROW_H);
  });
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not encode PNG");
  return blob;
}
