/// <reference lib="dom" />
/** Animation Variants: the PNG files made from a variant. */
import { labImage } from "@iso-engine/generator/anim/color.ts";
import {
  cloneVariant,
  exportName,
  segmentKey,
} from "@iso-engine/generator/anim/model.ts";
import { cleanKey, cleanSheet } from "@iso-engine/generator/anim/clean.ts";
import { renderSheet } from "@iso-engine/generator/anim/render.ts";
import {
  segmentSheet,
  type SheetImage,
} from "@iso-engine/generator/anim/segment.ts";
import { downloadBlob } from "../../../libs/web/dom.ts";
import { loadSheetPixels, putExport } from "./api.ts";
import { shortName } from "./ui/sidebar.ts";
import { cleaned, ensureSeg } from "./sheets.ts";
import { showDirty, showExportPanel } from "./panels.ts";
import { type AnimGenApp } from "./app.ts";

// ------------------------------------------------------------ export

export async function toPng(
  app: AnimGenApp,
  pixels: Uint8ClampedArray,
  w: number,
  h: number,
): Promise<Blob> {
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext("2d")!.putImageData(
    new ImageData(new Uint8ClampedArray(pixels), w, h),
    0,
    0,
  );
  return await canvas.convertToBlob({ type: "image/png" });
}

export async function downloadPng(app: AnimGenApp): Promise<void> {
  const sheet = app.sheet;
  if (!sheet) return;
  const seg = ensureSeg(app, sheet);
  const { img, lab } = cleaned(app, sheet);
  const pixels = renderSheet(img, lab, seg, app.v);
  downloadBlob(
    await toPng(app, pixels, sheet.img.width, sheet.img.height),
    exportName(app.v.name, sheet.file),
  );
}

/** Renders the variant of every reference sheet and writes img/asset-gen/<exportDir>/<variant>-<sheet>.png. */
export async function exportAll(app: AnimGenApp): Promise<void> {
  if (app.busy) return;
  const sources = app.state.sources;
  if (!sources.length) return app.status("No animation to export.", "error");
  app.busy = true;
  showDirty(app);
  const v = cloneVariant(app.v);
  const written: string[] = [];
  try {
    for (const [i, s] of sources.entries()) {
      app.status(`Export ${i + 1}/${sources.length}: ${shortName(s.file)}…`);
      let sheet = app.sheets.get(s.file);
      let img: SheetImage, lab: Float32Array;
      if (sheet) img = sheet.img, lab = sheet.lab;
      else {
        const px = await loadSheetPixels(s.file);
        img = { width: px.width, height: px.height, data: px.data };
        lab = labImage(img.data);
      }
      if (sheet?.clean && sheet.clean.key === cleanKey(v.style)) {
        img = sheet.clean.img, lab = sheet.clean.lab;
      } else ({ img, lab } = cleanSheet(img, lab, v.style));
      const seg = sheet && sheet.segKey === segmentKey(v) && sheet.seg
        ? sheet.seg
        : segmentSheet(img, lab, v);
      const png = await toPng(
        app,
        renderSheet(img, lab, seg, v),
        img.width,
        img.height,
      );
      const { written: path } = await putExport(
        v.exportDir,
        exportName(v.name, s.file),
        png,
      );
      written.push(path);
      sheet = undefined;
      // Let the page breathe between sheets.
      await new Promise((r) => setTimeout(r, 0));
    }
    app.written = written;
    app.status(
      `Exported ${written.length} sheets to ${app.state.exportRoot}/${v.exportDir}/${
        app.isDirty() ? " (the variant itself is not saved)" : ""
      }.`,
    );
  } catch (e) {
    app.written = written;
    app.status(`Export: ${(e as Error).message}`, "error");
  } finally {
    app.busy = false;
    showDirty(app);
    showExportPanel(app);
  }
}
