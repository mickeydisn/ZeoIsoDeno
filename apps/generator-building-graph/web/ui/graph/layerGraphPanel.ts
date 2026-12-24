/**
 * "Layer graph" card: an editable SVG of the links between layers.
 * - each layer box: edges linked up, the name, edges linked inside (with
 *   their links drawn as arcs), edges linked down;
 * - drag from a port (edge label) to another port: new link;
 * - click a link (in the graph or in the link list): select it in both;
 * - edit, switch off or delete links in the list below the graph;
 * - hover a port or a list row: the matching links are highlighted;
 * - click a layer: open its card in the left column.
 */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { EditorContext } from "../../state.ts";
import {
  layerOf,
  tileLayer,
} from "@iso-engine/generator/building/config/model.ts";
import {
  edgeColor,
  layerColor,
} from "@iso-engine/generator/building/config/colors.ts";
import { LayerGraph } from "@iso-engine/generator/building/config/layerGraph.ts";
import {
  addLink,
  deleteLink,
  type LinkRef,
  setLinkEnabled,
  setLinkEnd,
} from "@iso-engine/generator/building/config/mutations.ts";
import { esc } from "../../../../../libs/web/dom.ts";
import { allLinks } from "@iso-engine/generator/building/config/mutations.ts";
import { labelOptions } from "../options.ts";
import {
  type GraphLayout,
  innerPath,
  layoutLayerGraph,
  linkPath,
  nodeMeta,
  PORT_W,
} from "./layerGraphLayout.ts";

export const refKey = (r: LinkRef) => `${r.off ? "off" : "on"}:${r.index}`;
export function parseRef(key: string): LinkRef {
  const [list, i] = key.split(":");
  return { off: list === "off", index: +i };
}
const sameRef = (a: LinkRef | null, b: LinkRef) =>
  !!a && a.off === b.off && a.index === b.index;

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
  selected: LinkRef | null,
): string {
  const edge = (
    ref: LinkRef,
    link: [string, string],
    d: string | null,
    extra = "",
    style = "",
  ) => {
    if (!d) return "";
    const cls = [
      "lg-edge",
      extra,
      ref.off ? "off" : "",
      sameRef(selected, ref) ? "sel" : "",
    ].join(" ");
    return `<g class="${cls}"${style} data-gl="${refKey(ref)}" data-a="${
      esc(link[0])
    }" data-b="${esc(link[1])}">
        <title>${esc(link[0])} ↔ ${esc(link[1])}${
      ref.off ? " (disabled)" : ""
    }</title>
        <path class="hit" d="${d}"/><path class="line" d="${d}"/></g>`;
  };
  const edges = layout.edges.map(({ ref, link }) =>
    edge(ref, link, linkPath(layout, link))
  ).join("");
  // Links inside a layer: arcs over its box, in the box's text color.
  const arcInk = (link: [string, string]) =>
    ` style="--arc:${inkOn(layerColor(cfg, layerOf(link[0])))}"`;
  const innerEdges = layout.innerEdges
    .map(({ ref, link }) =>
      edge(ref, link, innerPath(layout, link), "inner", arcInk(link))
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
          } · drag to another edge to link</title>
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
    <g class="edges">${edges}</g>${nodes}<g class="edges">${innerEdges}</g><path class="lg-drag" d=""/></svg>`;
}

const dot = (cfg: BuildingConfig, label: string) =>
  `<i class="dot" style="background:${
    layerColor(cfg, layerOf(label))
  };border-color:${edgeColor(cfg, label)}"></i>`;

/** Every cross-layer link, editable; the selected one is highlighted. */
/**
 * Every cross-layer link, editable; the selected one is highlighted.
 * Ordered by depth from X (as in the graph): the shallower end is shown
 * first, rows sorted by its depth, then by the other end's depth.
 */
export function renderLinkList(
  cfg: BuildingConfig,
  selected: LinkRef | null,
): string {
  const links = allLinks(cfg);
  // Disabled links count too, like in the graph layout.
  const depth = new LayerGraph({ ...cfg, faceLinks: links.map((l) => l.link) })
    .distances();
  const d = (label: string) => depth[layerOf(label)] ?? Infinity;

  const cross = links
    .filter(({ link: [a, b] }) => layerOf(a) !== layerOf(b))
    .map(({ ref, link }) => {
      // Display order of the two ends: shallower first.
      const ends: (0 | 1)[] = d(link[1]) < d(link[0]) ? [1, 0] : [0, 1];
      return { ref, link, ends, top: link[ends[0]], bottom: link[ends[1]] };
    })
    .sort((x, y) =>
      d(x.top) - d(y.top) || d(x.bottom) - d(y.bottom) ||
      x.top.localeCompare(y.top) || x.bottom.localeCompare(y.bottom)
    );

  const end = (k: string, label: string, i: 0 | 1) =>
    `${dot(cfg, label)}<select data-ge="${k}:${i}">${
      labelOptions(cfg, label)
    }</select>`;
  const rows = cross
    .map(({ ref, link, ends }) => {
      const k = refKey(ref);
      const cls = [ref.off ? "off" : "", sameRef(selected, ref) ? "sel" : ""]
        .join(" ");
      return `<div class="lk-row ${cls}" data-lrow="${k}">
        <input type="checkbox" data-gon="${k}"${
        ref.off ? "" : " checked"
      } title="enabled">
        ${end(k, link[ends[0]], ends[0])}
        <span class="arrow">↔</span>
        ${end(k, link[ends[1]], ends[1])}
        <button data-gdel="${k}" title="delete">✕</button>
      </div>`;
    })
    .join("");
  return `<details class="insp-sec disclose" data-open="links"><summary><h2>Links between layers</h2><span class="hint">${cross.length} links · tick to enable</span></summary>
    <div class="inspector-body tight">${
    rows || `<div class="hint">No link yet.</div>`
  }</div></details>`;
}

export function renderLayerGraph(
  cfg: BuildingConfig,
  selected: LinkRef | null,
): string {
  const layout = layoutLayerGraph(
    cfg,
    (l) => cfg.listFaceKey.filter((t) => tileLayer(t) === l).length,
  );
  return `<div class="lgraph-wrap">${renderSvg(cfg, layout, selected)}</div>
    <div class="hint">In each layer: edges linked up, the name, edges linked inside (arcs: ⟲ links an edge to itself), edges linked down. Drag from one edge to another to link them.
      Click a link to select it (also in "Links between layers", left). Dashed links are disabled (ignored by the generator).</div>`;
}

/**
 * Binds the graph and the link list. `root` must contain both (they sit in
 * different columns): listeners are delegated, so they survive re-renders.
 */
export function bindLayerGraph(root: HTMLElement, ctx: EditorContext): void {
  const { state } = ctx;
  let drag: { from: string; x: number; y: number } | null = null;
  /** The click that ends a drag must not clear the selection. */
  let justDragged = false;

  const svg = () => root.querySelector<SVGSVGElement>("svg.lgraph");
  const toSvg = (ev: PointerEvent) => {
    const m = svg()?.getScreenCTM()?.inverse();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m);
    return { x: p.x, y: p.y };
  };
  const select = (ref: LinkRef | null, reveal = false) => {
    state.selectedLink = ref;
    if (ref && reveal) state.openSections.add("links");
    ctx.rerenderGraph();
    if (ref && reveal) {
      root.querySelector(`[data-lrow="${refKey(ref)}"]`)?.scrollIntoView({
        block: "nearest",
      });
    }
  };
  const highlight = (match: (e: SVGGElement) => boolean) =>
    root.querySelectorAll<SVGGElement>(".lg-edge").forEach((e) =>
      e.classList.toggle("hl", match(e))
    );

  root.addEventListener("pointerdown", (ev) => {
    const port = (ev.target as Element).closest<SVGGElement>(".lg-port");
    if (!port || !svg()) return;
    ev.preventDefault();
    const rect = port.getBoundingClientRect();
    const start = toSvg(
      {
        clientX: rect.x + rect.width / 2,
        clientY: rect.y + rect.height / 2,
      } as PointerEvent,
    );
    drag = { from: port.dataset.port!, ...start };
    svg()!.classList.add("dragging");
    try {
      svg()!.setPointerCapture(ev.pointerId);
    } catch { /* synthetic pointer: no capture needed */ }
  });

  root.addEventListener("pointermove", (ev) => {
    if (!drag) return;
    const p = toSvg(ev);
    const bend = (p.y - drag.y) / 2;
    root.querySelector(".lg-drag")?.setAttribute(
      "d",
      `M${drag.x},${drag.y} C${drag.x},${drag.y + bend} ${p.x},${
        p.y - bend
      } ${p.x},${p.y}`,
    );
  });

  root.addEventListener("pointerup", (ev) => {
    if (!drag) return;
    const from = drag.from;
    drag = null;
    justDragged = true;
    svg()?.classList.remove("dragging");
    root.querySelector(".lg-drag")?.setAttribute("d", "");
    const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<
      SVGGElement
    >(".lg-port");
    const to = target?.dataset.port;
    if (!to || to === from) return;
    state.selectedLink = addLink(state.cfg, from, to);
    ctx.rerender();
  });

  // Hovering a port or a list row highlights the matching links.
  root.addEventListener("pointerover", (ev) => {
    const target = ev.target as Element;
    const label = target.closest<SVGGElement>(".lg-port")?.dataset.port;
    const row = target.closest<HTMLElement>("[data-lrow]")?.dataset.lrow;
    highlight((e) =>
      (!!label && (e.dataset.a === label || e.dataset.b === label)) ||
      e.dataset.gl === row
    );
  });

  root.addEventListener("click", (ev) => {
    const target = ev.target as Element;
    if (justDragged) return void (justDragged = false);
    if (!root.contains(target) || !target.closest("svg.lgraph")) return;
    const edge = target.closest<SVGGElement>(".lg-edge");
    if (edge) {
      const ref = parseRef(edge.dataset.gl!);
      return select(sameRef(state.selectedLink, ref) ? null : ref, true);
    }
    if (target.closest(".lg-port")) return;
    const node = target.closest<SVGGElement>(".lg-node");
    if (node) {
      const card = document.querySelector<HTMLDetailsElement>(
        `details[data-open="layer:${CSS.escape(node.dataset.node!)}"]`,
      );
      if (card) {
        card.open = true;
        card.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }
    if (state.selectedLink) select(null);
  });

  // Link list: click a row to select it; edit, toggle or delete in place.
  root.addEventListener("click", (ev) => {
    const target = ev.target as Element;
    const row = target.closest<HTMLElement>("[data-lrow]");
    if (!row || !root.contains(row)) return;
    const del = target.closest<HTMLElement>("[data-gdel]");
    if (del) {
      deleteLink(state.cfg, parseRef(del.dataset.gdel!));
      state.selectedLink = null;
      return ctx.rerender();
    }
    if (target.closest("select, input")) return;
    const ref = parseRef(row.dataset.lrow!);
    select(sameRef(state.selectedLink, ref) ? null : ref);
  });

  root.addEventListener("change", (ev) => {
    const el = ev.target as HTMLInputElement;
    if (!root.contains(el)) return;
    if (el.dataset.gon) {
      const ref = setLinkEnabled(
        state.cfg,
        parseRef(el.dataset.gon),
        el.checked,
      );
      state.selectedLink = ref;
    } else if (el.dataset.ge) {
      const key = el.dataset.ge;
      const cut = key.lastIndexOf(":");
      const ref = parseRef(key.slice(0, cut));
      setLinkEnd(state.cfg, ref, +key.slice(cut + 1) as 0 | 1, el.value);
      state.selectedLink = ref;
    } else return;
    ctx.rerender();
  });
}
