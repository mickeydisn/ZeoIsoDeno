/** HTML <option> list builders for edge-label selects. */
import type {
  BuildingConfig,
  EdgeLabel,
} from "@iso-engine/generator/building/types.ts";
import {
  allLabels,
  edgeTypeOf,
  labelsOfLayer,
  layerOf,
  orderedLayers,
} from "@iso-engine/generator/building/config/model.ts";
import { esc } from "../../../../libs/web/dom.ts";

const selected = (on: boolean) => (on ? " selected" : "");

/** Every label, grouped by layer. */
export function labelOptions(cfg: BuildingConfig, current: string): string {
  const labels = allLabels(cfg);
  return orderedLayers(cfg)
    .map((layer) => {
      const own = labels.filter((l) => layerOf(l) === layer);
      if (!own.length) return "";
      const items = own
        .map((l) => `<option${selected(l === current)}>${esc(l)}</option>`)
        .join("");
      return `<optgroup label="${esc(layer)}">${items}</optgroup>`;
    })
    .join("");
}

/** Labels of one layer, shown by edge type. */
export function layerLabelOptions(
  cfg: BuildingConfig,
  layer: string,
  current: string,
): string {
  return labelsOfLayer(cfg, layer)
    .map((l) =>
      `<option value="${esc(l)}"${selected(l === current)}>${
        esc(edgeTypeOf(l) || "any")
      }</option>`
    )
    .join("");
}

/** Value used for "no edge" in tile edge selects. */
export const UNDEFINED_EDGE = "~";

/** Tile edge choices: undefined, plus the layer's labels (and the current one). */
export function tileEdgeOptions(
  cfg: BuildingConfig,
  layer: string,
  current: EdgeLabel,
): string {
  const own = labelsOfLayer(cfg, layer);
  if (current && !own.includes(current)) own.push(current);
  const none = `<option value="${UNDEFINED_EDGE}"${
    selected(current == null)
  }>∅ undefined</option>`;
  return none +
    own
      .map((l) => {
        const foreign = layerOf(l) !== layer ? ` (${layerOf(l)})` : "";
        return `<option value="${esc(l)}"${selected(l === current)}>${
          esc(edgeTypeOf(l) || "any")
        }${esc(foreign)}</option>`;
      })
      .join("");
}
