/// <reference lib="dom" />
/**
 * Under the map: the steps of the construction in order, each with its
 * layers. A click shows that layer; ← and → walk through them.
 */
import { esc } from "../../../../libs/web/dom.ts";
import { ALL_LAYERS, MAP_STEPS } from "@iso-engine/generator/map/viewer/layers.ts";
import type { MapFileKey } from "../types.ts";

export function renderPipeline(
  root: HTMLElement,
  current: string,
  dirty: MapFileKey[],
): void {
  root.innerHTML = MAP_STEPS.map((s, i) =>
    `<div class="pl-step${
      s.layers.some((l) => l.key === current) ? " is-current" : ""
    }">
      <span class="pl-label" ${
      s.file
        ? `data-tab="${s.file}" title="Open ${s.file}.json in the inspector"`
        : ""
    }>${i + 1}. ${esc(s.label)}${
      s.file && dirty.includes(s.file) ? `<span class="dirty-dot"></span>` : ""
    }</span>
      <div class="pl-layers">${
      s.layers.map((l) =>
        `<button type="button" class="pl-layer${
          l.key === current ? " is-active" : ""
        }" data-layer="${l.key}" title="${esc(l.hint)}">${
          esc(l.label)
        }</button>`
      ).join("")
    }</div>
    </div>${i < MAP_STEPS.length - 1 ? `<span class="pl-arrow">→</span>` : ""}`
  ).join("");
}

/** The layer `delta` places after `key` in the pipeline. */
export function nextLayer(key: string, delta: number): string {
  const i = ALL_LAYERS.findIndex((l) => l.key === key);
  return ALL_LAYERS[Math.max(0, Math.min(ALL_LAYERS.length - 1, i + delta))]
    .key;
}
