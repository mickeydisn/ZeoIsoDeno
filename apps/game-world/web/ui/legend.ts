/// <reference lib="dom" />
/** The layers panel: each layer with a switch, its types with their count; a click on a type lights it on the map. */
import { h } from "../../../../libs/web/dom.ts";
import { type Layer, LAYER_NAMES } from "../world/model.ts";
import type { TypeCount } from "../world/query.ts";

export interface LegendState {
  hidden: Set<string>;
  highlight: string;
}

/** Which layers are unfolded (kept while the page lives). */
const open = new Set<Layer>(["buildings", "citizens", "places"]);

function swatch(t: TypeCount): HTMLElement {
  const url = t.icon?.();
  return h("span", { class: "swatch", style: { "--c": t.color } }, url ? h("img", { src: url, alt: "" }) : null);
}

export function renderLegend(root: HTMLElement, types: TypeCount[], state: LegendState, changed: () => void, note: string): void {
  const layers = new Map<Layer, TypeCount[]>();
  for (const t of types) layers.set(t.layer, [...layers.get(t.layer) ?? [], t]);
  const draw = () => renderLegend(root, types, state, changed, note);
  root.replaceChildren(
    ...[...layers].map(([layer, rows]) => {
      const check = h("input", { type: "checkbox", checked: !state.hidden.has(layer), attrs: { "aria-label": `Show ${LAYER_NAMES[layer]}` } });
      check.addEventListener("change", () => {
        check.checked ? state.hidden.delete(layer) : state.hidden.add(layer);
        changed();
      });
      const fold = h(
        "button",
        { type: "button", class: "layer-name", attrs: { "aria-expanded": String(open.has(layer)) }, onclick: () => (open.has(layer) ? open.delete(layer) : open.add(layer), draw()) },
        h("span", null, LAYER_NAMES[layer]),
        h("small", null, rows.reduce((n, r) => n + r.count, 0).toLocaleString("en")),
      );
      const list = open.has(layer)
        ? rows.map((t) => {
          const key = `${layer}/${t.type}`;
          return h(
            "button",
            { type: "button", class: "type-row", title: "Highlight on the map", attrs: { "aria-pressed": String(state.highlight === key) }, onclick: () => (state.highlight = state.highlight === key ? "" : key, changed(), draw()) },
            swatch(t),
            h("span", null, t.name),
            h("small", null, t.count.toLocaleString("en")),
          );
        })
        : [];
      return h("section", { class: "layer" }, h("div", { class: "layer-head" }, check, fold), ...list);
    }),
    note ? h("p", { class: "legend-note" }, note) : h("span"),
  );
}
