/// <reference lib="dom" />
/** Animation Variants: the source sheets and the render cycle (segment, recolour, preview). */
import { labImage } from "@iso-engine/generator/anim/color.ts";
import { segmentKey } from "@iso-engine/generator/anim/model.ts";
import {
  relabelPalette,
  sheetPalette,
} from "@iso-engine/generator/anim/palette.ts";
import { cleanKey, cleanSheet } from "@iso-engine/generator/anim/clean.ts";
import { maskSheet, renderSheet } from "@iso-engine/generator/anim/render.ts";
import {
  segmentSheet,
  sheetGrid,
  type SheetImage,
} from "@iso-engine/generator/anim/segment.ts";
import type { Segmentation, ViewMode } from "./types.ts";
import { loadSheetPixels } from "./api.ts";
import { shortName } from "./ui/sidebar.ts";
import { KEEP_SHEETS, type Sheet } from "./prefs.ts";
import { showPalette, showPartPick, showSources } from "./panels.ts";
import { type AnimGenApp } from "./app.ts";

// ------------------------------------------------------------ sheets

export async function selectSource(
  app: AnimGenApp,
  file: string,
): Promise<void> {
  if (app.loading === file) return;
  let sheet = app.sheets.get(file);
  if (!sheet) {
    app.loading = file;
    app.status(`Loading ${shortName(file)}…`);
    try {
      const pixels = await loadSheetPixels(file);
      const img: SheetImage = {
        width: pixels.width,
        height: pixels.height,
        data: pixels.data,
      };
      sheet = {
        file,
        img,
        lab: labImage(img.data),
        clean: null,
        seg: null,
        segKey: "",
        palette: null,
      };
    } catch (e) {
      app.loading = "";
      return app.status(`${file}: ${(e as Error).message}`, "error");
    }
    app.loading = "";
    app.sheets.set(file, sheet);
    for (const key of app.sheets.keys()) {
      if (app.sheets.size <= KEEP_SHEETS) break;
      if (key !== file) app.sheets.delete(key);
    }
  }
  app.sheet = sheet;
  app.prefs.source = file;
  app.savePrefs();
  app.stage.setSize(sheet.img.width, sheet.img.height);
  app.el.stageTitle.textContent = shortName(file);
  app.el.stageTitle.title = file;
  app.shownKey = "";
  showSources(app);
  buildAnim(app);
  schedule(app);
  app.status(`${file}: ${sheet.img.width}×${sheet.img.height}`);
}

export function stepSource(app: AnimGenApp, step: number): void {
  const files = app.state.sources.map((s) => s.file);
  if (!files.length) return;
  const at = files.indexOf(app.sheet?.file ?? "");
  void selectSource(app, files[(at + step + files.length) % files.length]);
}

/** Masks of the sheet for the current detection (made again only when it changed). */
export function ensureSeg(app: AnimGenApp, sheet: Sheet): Segmentation {
  const key = segmentKey(app.v);
  if (!sheet.seg || sheet.segKey !== key) {
    const { img, lab } = cleaned(app, sheet);
    const t = performance.now();
    sheet.seg = segmentSheet(img, lab, app.v);
    sheet.segKey = key;
    app.timing += `${app.timing ? " · " : ""}masks ${
      Math.round(performance.now() - t)
    } ms`;
    if (sheet.palette) relabelPalette(sheet.palette, sheet.seg.labels);
  }
  if (!sheet.palette) {
    const { img, lab } = cleaned(app, sheet);
    sheet.palette = sheetPalette(img, lab, sheet.seg.labels);
  }
  return sheet.seg;
}

/** The denoised sheet for the current variant (made again only when its settings changed). */
export function cleaned(
  app: AnimGenApp,
  sheet: Sheet,
): { img: SheetImage; lab: Float32Array } {
  const key = cleanKey(app.v.style);
  if (!key) return sheet;
  if (sheet.clean?.key !== key) {
    const t = performance.now();
    sheet.clean = { key, ...cleanSheet(sheet.img, sheet.lab, app.v.style) };
    // Palette colours come from the cleaned pixels.
    sheet.palette = null;
    app.timing += `${app.timing ? " · " : ""}denoise ${
      Math.round(performance.now() - t)
    } ms`;
  }
  return sheet.clean;
}

// ------------------------------------------------------------ render cycle

/** Draws again at the next frame (several edits in a frame: one render). */
export function schedule(app: AnimGenApp): void {
  if (!app.raf) {
    app.raf = requestAnimationFrame(() => {
      app.raf = 0;
      renderNow(app);
    });
  }
}

export function renderNow(app: AnimGenApp): void {
  const sheet = app.sheet;
  if (!sheet) return;
  app.timing = "";
  const segBefore = sheet.seg;
  const seg = ensureSeg(app, sheet);
  const view: ViewMode = app.peek ? "original" : app.prefs.view;
  const src = cleaned(app, sheet);
  const key = view === "original"
    ? `o|${sheet.file}`
    : view === "mask"
    ? `m|${sheet.file}|${sheet.segKey}|${app.selected}`
    : `r|${sheet.file}|${JSON.stringify(app.v)}`;
  if (key !== app.shownKey) {
    const t = performance.now();
    const pixels = view === "original"
      ? sheet.img.data
      : view === "mask"
      ? maskSheet(src.img, src.lab, seg, app.selected)
      : renderSheet(src.img, src.lab, seg, app.v);
    if (view === "result") {
      app.timing += `${app.timing ? " · " : ""}render ${
        Math.round(performance.now() - t)
      } ms`;
    }
    app.stage.show(pixels);
    app.shownKey = key;
  }
  drawOverlay(app);
  if (seg !== segBefore || !segBefore) {
    showPartPick(app);
    showPalette(app);
  }
  if (app.timing) {
    app.el.stageHint.textContent = `${seg.cells.length} cells · ${app.timing}`;
  }
}

export function drawOverlay(app: AnimGenApp): void {
  app.stage.drawOverlay(
    app.sheet?.seg ?? null,
    app.v,
    app.selected,
    app.prefs.grid,
    app.prefs.bands,
  );
}

export function buildAnim(app: AnimGenApp): void {
  const sheet = app.sheet;
  if (!sheet) return;
  const grid = sheetGrid(sheet.img.width, sheet.img.height);
  app.stage.buildAnim(grid.cellW, grid.cellH, grid.rows, grid.cols);
}

export function applyScale(app: AnimGenApp): void {
  app.el.stage.style.setProperty("--scale", String(app.prefs.scale));
}
