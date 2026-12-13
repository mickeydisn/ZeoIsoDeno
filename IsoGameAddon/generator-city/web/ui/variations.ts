/// <reference lib="dom" />
/**
 * Variations: the same config on the next seeds, as thumbnails. A click
 * takes that seed.
 */
import { esc } from "../../../lib/web/dom.ts";
import type { SimResult } from "../../../lib/engine/generator/city/sim/run.ts";
import { buildingTypeIndex, DEFAULT_LAYERS, FrameCache, paintFrame } from "./render.ts";

export function renderVariations(root: HTMLElement, results: SimResult[]): void {
  root.innerHTML = "";
  for (const r of results) {
    const size = r.terrain.size;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const img = new ImageData(size, size);
    const types = r.input.conf.mainBuilding.buildList;
    paintFrame(r, new FrameCache(r).at(r.steps.length), { ...DEFAULT_LAYERS, graph: false }, buildingTypeIndex(r, types), img.data);
    canvas.getContext("2d")!.putImageData(img, 0, 0);
    const s = r.stats;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "variant";
    btn.dataset.seed = String(r.input.terrain.seed);
    btn.title = `Use seed ${r.input.terrain.seed}`;
    btn.append(canvas);
    btn.insertAdjacentHTML(
      "beforeend",
      `<span class="mono">seed ${esc(r.input.terrain.seed)}</span>
       <span class="hint">${s.roads + s.crossings + s.connects} roads · ${s.buildings} bld${
        s.idleRoadSteps ? ` · <b class="warn">${s.idleRoadSteps} idle</b>` : ""
      }</span>`,
    );
    root.append(btn);
  }
}
