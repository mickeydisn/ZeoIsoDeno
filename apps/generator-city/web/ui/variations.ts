/// <reference lib="dom" />
/**
 * Variations: the same config on other places of the world, as
 * thumbnails. A click moves the preview map there.
 */
import { esc } from "../../../../libs/web/dom.ts";
import type { SimResult } from "@iso-engine/generator/city/sim/run.ts";
import {
  buildingTypeIndex,
  DEFAULT_LAYERS,
  FrameCache,
  paintFrame,
} from "./render.ts";

export function renderVariations(
  root: HTMLElement,
  results: SimResult[],
): void {
  root.innerHTML = "";
  for (const r of results) {
    const size = r.terrain.size;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const img = new ImageData(size, size);
    const types = r.input.conf.mainBuilding.buildList;
    paintFrame(
      r,
      new FrameCache(r).at(r.steps.length),
      { ...DEFAULT_LAYERS, graph: false },
      buildingTypeIndex(r, types),
      img.data,
    );
    canvas.getContext("2d")!.putImageData(img, 0, 0);
    const s = r.stats;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "variant";
    const t = r.input.terrain;
    btn.dataset.x = String(t.x);
    btn.dataset.y = String(t.y);
    btn.title = `Move the preview map to (${t.x}, ${t.y})`;
    btn.append(canvas);
    btn.insertAdjacentHTML(
      "beforeend",
      `<span class="mono">${esc(t.x)}, ${esc(t.y)}</span>
       <span class="hint">${
        s.roads + s.crossings + s.connects
      } roads · ${s.buildings} bld${
        s.idleRoadSteps ? ` · <b class="warn">${s.idleRoadSteps} idle</b>` : ""
      }</span>`,
    );
    root.append(btn);
  }
}
