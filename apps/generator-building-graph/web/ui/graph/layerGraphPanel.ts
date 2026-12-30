/**
 * "Layer graph" card: a picture of the links between layers, read only.
 * - each layer box: edges linked up, the name, edges linked inside (with
 *   their links drawn as arcs), edges linked down;
 * - hover an edge: its links are highlighted.
 */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import {
  layerOf,
  tileLayer,
} from "@iso-engine/generator/building/config/model.ts";
import {
  edgeColor,
  layerColor,
} from "@iso-engine/generator/building/config/colors.ts";
import { LayerGraph } from "@iso-engine/generator/building/config/layerGraph.ts";
import { esc } from "../../../../../libs/web/dom.ts";
import {
  type GraphLayout,
  innerPath,
  layoutLayerGraph,
  linkPath,
  nodeMeta,
  PORT_W,
} from "./layerGraphLayout.ts";

/** Black or white text, whichever reads better on `hex`. */
function inkOn(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
  if (!m) return "#000";
  const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55 ? "#111" : "#fff";
}

function renderSvg(
  cfg: BuildingConfig,
  layout: GraphLayout,
): string {
  const edge = (
    off: boolean,
    link: [string, string],
    d: string | null,
    extra = "",
    style = "",
  ) => {
    if (!d) return "";
    const cls = [
      "lg-edge",
      extra,
      off ? "off" : "",
    ].join(" ");
    return `<g class="${cls}"${style} data-a="${
      esc(link[0])
    }" data-b="${esc(link[1])}">
        <title>${esc(link[0])} ↔ ${esc(link[1])}${
      off ? " (disabled)" : ""
    }</title>
        <path class="hit" d="${d}"/><path class="line" d="${d}"/></g>`;
  };
  const edges = layout.edges.map(({ ref, link }) =>
    edge(!!ref.off, link, linkPath(layout, link))
  ).join("");
  // Links inside a layer: arcs over its box, in the box's text color.
  const arcInk = (link: [string, string]) =>
    ` style="--arc:${inkOn(layerColor(cfg, layerOf(link[0])))}"`;
  const innerEdges = layout.innerEdges
    .map(({ ref, link }) =>
      edge(!!ref.off, link, innerPath(layout, link), "inner", arcInk(link))
    )
    .join("");

  const nodes = [...layout.nodes.values()]
    .map((n) => {
      const fill = layerColor(cfg, n.layer);
      const ink = inkOn(fill);
      const tip = {
        up: "linked to a layer above",
        in: "linked inside the layer",
        down: "linked below",
      };
      const ports = n.ports
        .map((p) =>
          `<g class="lg-port${p.idle ? " idle" : ""}" data-port="${
            esc(p.label)
          }" transform="translate(${p.x},${p.y})">
            <title>${esc(p.label)} · ${
            p.idle ? "no link" : tip[p.side]
          }</title>
            <rect x="${-PORT_W / 2 + 3}" y="-10" width="${
            PORT_W - 6
          }" height="20" rx="10" fill="${edgeColor(cfg, p.label)}"/>
            <text y="4" fill="${inkOn(edgeColor(cfg, p.label))}">${
            esc(p.type)
          }</text>
          </g>`
        )
        .join("");
      return `<g class="lg-node" data-node="${esc(n.layer)}">
        <rect class="box" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="8" fill="${fill}"/>
        <text class="title" x="${
        n.x + n.w / 2
      }" y="${n.nameY}" fill="${ink}"><tspan class="name">${
        esc(n.layer)
      }</tspan><tspan class="meta" dx="6">${nodeMeta(n)}</tspan></text>
        ${ports}
      </g>`;
    })
    .join("");

  return `<svg class="lgraph" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}">
    <g class="edges">${edges}</g>${nodes}<g class="edges">${innerEdges}</g></svg>`;
}

export function renderLayerGraph(cfg: BuildingConfig): string {
  const layout = layoutLayerGraph(
    cfg,
    (l) => cfg.listFaceKey.filter((t) => tileLayer(t) === l).length,
  );
  return `<div class="lgraph-wrap">${renderSvg(cfg, layout)}</div>
    <div class="hint">In each layer: edges linked up, the name, edges linked inside (arcs), edges linked down. Point at an edge to see its links. Dashed links are switched off.</div>`;
}

/** Pointing at an edge highlights its links. */
export function bindLayerGraph(root: HTMLElement): void {
  root.addEventListener("pointerover", (ev) => {
    const label = (ev.target as Element).closest<SVGGElement>(".lg-port")?.dataset.port;
    root.querySelectorAll<SVGGElement>(".lg-edge").forEach((e) =>
      e.classList.toggle("hl", !!label && (e.dataset.a === label || e.dataset.b === label))
    );
  });
}
