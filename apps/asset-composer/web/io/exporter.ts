/// <reference lib="dom" />
/**
 * Export, NOT_USED skipped:
 *  - a group: one PNG, <group>.png. Rows are stacked, each the size of its
 *    layout (768x224, 1536x224 or 768x448);
 *  - an animation group (anim layout): one folder, <group lowercase>/, with
 *    one PNG per row (768x1792): anim-1.png, anim-2.png... (animFolder.ts).
 */
import { cellsOf, sheetOf } from "@iso-engine/asset/composer/config.ts";
import {
  type ExportJob,
  exportJobs as engineExportJobs,
} from "@iso-engine/asset/composer/export.ts";
import type { RowPainter } from "../render/rowPainter.ts";
import type { ComposerState, RowSlice } from "../types.ts";
import type { SheetLibrary } from "./library.ts";

// The export plan is the engine's (shared with the config pipeline on the server, which writes the PNG).
export {
  changedJobs,
  type ExportJob,
  exportNames,
  exportSignatures,
  isAnimExport,
  isAnimGroup,
} from "@iso-engine/asset/composer/export.ts";

/** The PNG to write, from the rows of `library`. */
export const exportJobs = (
  state: ComposerState,
  library: SheetLibrary,
): ExportJob[] =>
  engineExportJobs(state, (file, index) => library.row(file, index));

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
    painter.draw(
      ctx,
      {
        sheet: library.sheets.get(row.file),
        index: row.index,
        layout: row.layout,
        sheetParams: sheetOf(state, row.file),
        cells: cellsOf(state, row.file, row.index),
      },
      0,
      y,
    );
    y += row.height;
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!blob) throw new Error("Could not encode PNG");
  return blob;
}
