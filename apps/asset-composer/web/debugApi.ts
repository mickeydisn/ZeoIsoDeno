/// <reference lib="dom" />
/**
 * window.__rowComposer: hooks for browser automation and console checks
 * (same API as _archive/composer-3.1.html).
 */
import type { ComposerApp } from "./app.ts";
import {
  blankCells,
  parseConfig,
  serialize,
} from "@iso-engine/asset/composer/config.ts";

async function samplePng(blob: Blob, x: number, y: number) {
  const bitmap = await createImageBitmap(blob);
  const pixel = document.createElement("canvas");
  pixel.width = pixel.height = 1;
  const ctx = pixel.getContext("2d")!;
  ctx.drawImage(bitmap, x, y, 1, 1, 0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  const size = { w: bitmap.width, h: bitmap.height };
  bitmap.close();
  return { ...size, r, g, b, a };
}

export function installDebugApi(app: ComposerApp): void {
  const api = {
    serialize: () => serialize(app.state, app.library.files()),
    stats: () => ({
      rows: app.library.size,
      active: app.state.activeGroup,
      scale: app.state.imageScale,
      groups: app.state.groups.map((g) => ({
        name: g.name,
        rows: g.rows.map((r) => r.file + "#" + r.index),
      })),
    }),
    /** The export of group `name` (PNG), or null. */
    exportBlob: (name: string) => app.groupPng(name),
    /** Size and top-left pixel of the export of group `name`. */
    async exportSize(name: string) {
      const blob = await app.groupPng(name);
      return blob ? await samplePng(blob, 0, 0) : null;
    },
    async sampleExport(name: string, x: number, y: number) {
      const blob = await app.groupPng(name);
      return blob ? await samplePng(blob, x, y) : null;
    },
    sampleStage(file: string, index: number, x: number, y: number) {
      const canvas = [
        ...app.els.stage.querySelectorAll<HTMLCanvasElement>("canvas"),
      ]
        .find((c) =>
          c.dataset.file === file && Number(c.dataset.index) === index
        );
      if (!canvas) return null;
      const [r, g, b, a] =
        canvas.getContext("2d")!.getImageData(x, y, 1, 1).data;
      return { r, g, b, a, w: canvas.width, h: canvas.height };
    },
    async loadDataURL(name: string, dataUrl: string) {
      const blob = await (await fetch(dataUrl)).blob();
      await app.loadFiles(
        new Map([[name, new File([blob], name, { type: "image/png" })]]),
        name,
      );
      const sheet = app.library.sheets.get(name);
      return {
        rows: app.library.size,
        w: sheet?.width ?? 0,
        h: sheet?.height ?? 0,
      };
    },
    /** Serializes, clears every param, loads the JSON back: must give the same JSON. */
    roundTrip() {
      const text = JSON.stringify(api.serialize());
      app.state.sheets = {};
      for (const group of app.state.groups) {
        for (const row of group.rows) row.cells = blankCells();
      }
      Object.assign(app.state, parseConfig(JSON.parse(text)));
      app.render();
      return api.serialize();
    },
  };
  (globalThis as unknown as { __rowComposer: typeof api }).__rowComposer = api;
}
