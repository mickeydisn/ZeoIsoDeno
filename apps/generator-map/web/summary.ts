/// <reference lib="dom" />
/** Map Generator: what is read back from the loaded blocks (stats, legend, colour ranges, item counts). */
import {
  countClasses,
  fieldRange,
  layerOf,
} from "@iso-engine/generator/map/viewer/layers.ts";
import { type MapConf, type MapRegion } from "./types.ts";
import { joinRegions, levelRange } from "@iso-engine/generator/map/viewer/paint.ts";
import { renderLegend, renderStats } from "./ui/sidebar.ts";
import { updateReliefGraph } from "./relief.ts";
import { type Block, type MapApp } from "./app.ts";

/** Fields the stats and legends read, besides the shown layer's. */
export const SUMMARY_FIELDS = ["fLvl", "lvl", "genLvl", "genLvl2"] as const;

export function sharesSummary(app: MapApp, b: Block): boolean {
  return b.conf === app.summaryConf && !!app.summary;
}

export function scheduleSummary(app: MapApp): void {
  if (app.summaryTimer) return;
  app.summaryTimer = window.setTimeout(() => {
    app.summaryTimer = 0;
    refreshSummary(app);
  }, 200);
}

/** Stats, legend, item counts and colour ranges from the loaded blocks. */
export function refreshSummary(app: MapApp): void {
  const blocks = app.map.currentBlocks();
  const layer = layerOf(app.prefs.layer);
  const fields = layer.field
    ? [...SUMMARY_FIELDS, layer.field]
    : [...SUMMARY_FIELDS];
  app.summary = joinRegions(blocks.map((b) => b.region), fields);
  app.summaryConf = blocks[0]?.conf ?? null;
  const sig = rangesOf(app, app.summary, app.summaryConf);
  if (sig !== app.rangesSig) {
    app.rangesSig = sig;
    app.map.requestDraw();
  }
  if (app.summary && app.summaryConf) {
    renderLegend(app.legendRoot, app.summary, app.summaryConf, layer);
  }
  updateStats(app);
  updateItemCounts(app);
  app.hist = null;
  const fLvl = app.summary?.fields.fLvl;
  if (fLvl) {
    app.hist = new Uint32Array(256);
    for (let k = 0; k < fLvl.length; k++) app.hist[fLvl[k] & 0xFF]++;
  }
  updateReliefGraph(app);
}

/** Colour ranges of the shown layer (rounded: small changes do not paint every block again). */
export function rangesOf(
  app: MapApp,
  r: MapRegion | null,
  conf: MapConf | null,
): string {
  const layer = layerOf(app.prefs.layer);
  if (!r || !conf || (layer.kind !== "level" && layer.kind !== "signed")) {
    return "";
  }
  if (layer.kind === "signed") {
    return fieldRange(r, layer.field!).map((v) => v.toFixed(1)).join();
  }
  const lr = levelRange(r, conf, layer.field as "genLvl" | "genLvl2" | "lvl");
  return [...lr.sea, ...lr.land].map((v) => v.toFixed(1)).join();
}

export function updateStats(app: MapApp): void {
  renderStats(
    app.statsRoot,
    app.summary,
    app.summaryConf,
    app.map.error,
    app.map.loadInfo(),
  );
}

export function itemCounts(app: MapApp): Map<number, number> | null {
  return app.summary ? countClasses(app.summary.item) : null;
}

/** Item tab badges: tiles of the loaded blocks per item. */
export function updateItemCounts(app: MapApp): void {
  if (app.prefs.tab !== "items") return;
  const counts = itemCounts(app);
  app.inspectorRoot.querySelectorAll<HTMLElement>(".item-count").forEach(
    (b) => {
      const n = b.dataset.items!.split(",").reduce(
        (s, i) => s + (counts?.get(Number(i)) ?? 0),
        0,
      );
      b.textContent = String(n);
      b.classList.toggle("used", n > 0);
      b.classList.toggle("unused", n === 0);
    },
  );
}
