/**
 * Left column: edge-type colors, and one card per layer (color, name, tiles,
 * inner links, edges + weights). Cards start closed.
 */
import type {
  BuildingConfig,
  TileDef,
} from "@iso-engine/generator/building/types.ts";
import { LayerGraph } from "@iso-engine/generator/building/config/layerGraph.ts";
import {
  EdgeGraph,
  NULL_EDGE,
} from "@iso-engine/generator/building/config/edgeGraph.ts";
import {
  type EdgeWeights,
  edgeWeights,
} from "@iso-engine/generator/building/config/edgeWeights.ts";
import type { EditorContext, EditorState } from "../../state.ts";
import {
  allLabels,
  edgeTypeOf,
  edgeTypes,
  layerDepth,
  layerOf,
  orderedLayers,
  tileLayer,
} from "@iso-engine/generator/building/config/model.ts";
import {
  edgeColor,
  layerColor,
} from "@iso-engine/generator/building/config/colors.ts";
import {
  addEdge,
  addInnerLink,
  addTile,
  allLinks,
  deleteEdge,
  deleteLayer,
  deleteLink,
  deleteTile,
  setLinkEnabled,
  setLinkEnd,
  setTileEdge,
  setTileEmpty,
} from "@iso-engine/generator/building/config/mutations.ts";
import {
  data,
  dataNum,
  dataPair,
  delegate,
  esc,
} from "../../../../../libs/web/dom.ts";
import { layerLabelOptions, UNDEFINED_EDGE } from "../options.ts";
import { renderTileRow } from "./tileRow.ts";
import {
  FIXED_LAYER,
  renameLayer,
} from "@iso-engine/generator/building/config/compose.ts";
import { parseRef, refKey } from "../graph/layerGraphPanel.ts";

function renderEdgeTypeColors(cfg: BuildingConfig): string {
  const inputs = edgeTypes(cfg)
    .map((t) =>
      `<label><input type="color" data-ec="${esc(t)}" value="${
        cfg.edgeColor[t]
      }"> ${esc(t)}</label>`
    )
    .join("");
  return `<details class="insp-sec disclose" data-open="edgeTypes"><summary><h2>Edge colours</h2><span class="hint">one per edge type</span></summary>
    <div class="inspector-body inline-body">${inputs}</div></details>`;
}

/** Values shared by every layer card of one render. */
interface LayerContext {
  depth: Record<string, number>;
  /** Per edge label: steps to a null edge (null itself = 0). */
  nullDist: Map<string, number>;
  /** Computed edge weights of each grow phase with a target. */
  phaseWeights: { name: string; weights: EdgeWeights }[];
}

const UNREACHED = 99;

/** Tile depth: sum of its edges' distances to a null edge. */
export function tileDepth(t: TileDef, nullDist: Map<string, number>): number {
  return t.face.reduce(
    (sum, l) => sum + (l === null ? 0 : nullDist.get(l) ?? UNREACHED),
    0,
  );
}

function layerContext(cfg: BuildingConfig): LayerContext {
  const layers = new LayerGraph(cfg), edges = new EdgeGraph(cfg);
  const phaseWeights = cfg.phases.flatMap((p, i) =>
    p.kind === "grow" && p.target
      ? [{
        name: `${i + 1}. ${p.target}`,
        weights: edgeWeights(cfg, p.target, p.bias, layers),
      }]
      : []
  );
  return {
    depth: layerDepth(cfg),
    nullDist: edges.distancesFrom([NULL_EDGE]),
    phaseWeights,
  };
}

/** One row per edge: type, manual factor, computed weight per grow phase. */
function renderEdgeRows(
  cfg: BuildingConfig,
  own: string[],
  ctx: LayerContext,
): string {
  return own
    .map((l) => {
      const computed = ctx.phaseWeights.length
        ? ctx.phaseWeights.map((p) =>
          `${esc(p.name)}: <b>${+(p.weights[l] ?? 0).toFixed(2)}</b>`
        ).join(" · ")
        : "no targeted grow phase";
      return `<div class="edge-row" style="border-left-color:${
        edgeColor(cfg, l)
      }">
        <b class="edge-name">${esc(edgeTypeOf(l) || "any")}</b>
        <label title="manual factor (0 = never pulls growth)">× <input type="number" min="0" step="any" data-w="${
        esc(l)
      }" value="${cfg.edgeFactor[l] ?? 1}"></label>
        <span class="small" title="weight = factor x 128 / 2^(layer depth from the target), only for edges linked to a layer farther from the target (placing them grows toward it)">${computed}</span>
        <button data-dl="${esc(l)}" title="delete edge">✕</button>
      </div>`;
    })
    .join("");
}

function renderLayer(
  cfg: BuildingConfig,
  layer: string,
  ctx: LayerContext,
  file: string,
): string {
  const y = esc(layer);
  const own = allLabels(cfg).filter((l) => layerOf(l) === layer);

  const links = allLinks(cfg)
    .map(({ ref, link: [a, b] }) => {
      if (layerOf(a) !== layer || layerOf(b) !== layer) return "";
      const k = refKey(ref);
      return `<span class="${
        ref.off ? "off" : ""
      }"><input type="checkbox" data-lon="${k}"${
        ref.off ? "" : " checked"
      } title="enabled"><select data-p="${k}:0">${
        layerLabelOptions(cfg, layer, a)
      }</select>↔<select data-p="${k}:1">${
        layerLabelOptions(cfg, layer, b)
      }</select><button data-dp="${k}">✕</button></span>`;
    })
    .join("");

  // Tiles of the layer, nearest to null first.
  const tiles = cfg.listFaceKey
    .map((t, i) => ({ t, i, d: tileDepth(t, ctx.nullDist) }))
    .filter(({ t }) => tileLayer(t) === layer)
    .sort((a, b) => a.d - b.d || a.i - b.i);
  const tileRows = tiles.map(({ t, i, d }) => renderTileRow(cfg, t, i, d, file)).join(
    "",
  );

  return `<details class="insp-sec disclose layer" data-open="layer:${y}" style="--layer:${
    layerColor(cfg, layer)
  }">
    <summary><h2>${y}</h2><span class="hint">depth ${
    ctx.depth[layer] ?? "-"
  } · ${own.length} edges · ${tiles.length} tiles</span></summary>
    <div class="inspector-body">
    <div class="row"><label>Colour <input type="color" data-lcol="${y}" value="${
    layerColor(cfg, layer)
  }"></label>${
    layer === FIXED_LAYER
      ? `<span class="hint">fixed layer, shared by every preset</span>`
      : `<label title="rename the layer everywhere: edges, links, tiles, phase targets">Name <input data-rn="${y}" value="${y}" class="layer-name"></label>`
  }<button data-dly="${y}" class="end-btn" title="delete the layer, its edges, tiles and links (asks first)">Delete layer</button></div>
    <h4>Tiles <span class="hint">nearest to the outside first · click a tile to edit its edges</span></h4>
    <div class="tiles">${tileRows}</div>
    <button data-at="${y}" title="add a tile to ${y}">+ Tile</button>
    <h4>Links inside ${y} <span class="hint">edges of this layer that may touch</span></h4>
    <div class="pairs">${links || `<span class="hint">No link inside the layer.</span>`}</div>
    <button data-ap="${y}" title="link two edges of ${y}">+ Link inside</button>
    <details class="edges" data-open="edges:${y}"><summary>Edges and weights <span class="hint">× factor, computed weight per grow phase</span></summary>
      ${renderEdgeRows(cfg, own, ctx)}
      <div class="row"><input data-ne="${y}" placeholder="new edge type (e.g. in)" class="new-edge" title="Enter: add"><button data-ae="${y}" title="add this edge to ${y}">+ Edge</button></div>
    </details>
    </div>
  </details>`;
}

export function renderLayersPanel(state: EditorState): string {
  const { cfg } = state;
  const ctx = layerContext(cfg);
  const layers = orderedLayers(cfg);
  return `<div class="panel-h layers-h"><h2>Layers</h2>
      <span class="hint">${layers.length} layers · ${cfg.listFaceKey.length} tiles</span></div>
    <p class="hint layers-hint">From X (outside) inwards.</p>
    <p class="help layers-hint">Click a layer in the Layer graph to open its card; edit its tiles, edge weights and edge colours here.</p>` +
    renderEdgeTypeColors(cfg) +
    layers.map((l) => renderLayer(cfg, l, ctx, state.file)).join("");
}

export function bindLayersPanel(root: HTMLElement, ctx: EditorContext): void {
  const cfg = () => ctx.state.cfg;

  delegate(root, "input", {
    "[data-w]": (el) => {
      cfg().edgeFactor[data(el, "w")] = +el.value;
      ctx.sync();
    },
    "[data-tw]": (el) => {
      cfg().listFaceKey[dataNum(el, "tw")].weight = +el.value;
      ctx.sync();
    },
  });

  // Enter in a "new edge type" field: same as its + Edge button.
  root.addEventListener("keydown", (ev) => {
    const el = ev.target as HTMLElement;
    if (ev.key !== "Enter" || !el.matches("[data-ne]")) return;
    root.querySelector<HTMLButtonElement>(
      `[data-ae="${CSS.escape(el.getAttribute("data-ne")!)}"]`,
    )?.click();
  });

  delegate(root, "change", {
    // Committed factor / weight: refresh the computed weights and the order.
    "[data-w], [data-tw]": () => ctx.rerender(),
    "[data-ec]": (el) => {
      cfg().edgeColor[data(el, "ec")] = el.value;
      ctx.rerender();
    },
    "[data-rn]": (el) => {
      const from = data(el, "rn");
      const error = renameLayer(cfg(), from, el.value);
      if (error) {
        el.value = from;
        return alert(error);
      }
      // Keep the card open under its new name.
      if (ctx.state.openSections.delete(`layer:${from}`)) {
        ctx.state.openSections.add(`layer:${el.value.trim()}`);
      }
      ctx.rerender();
    },
    "[data-lcol]": (el) => {
      cfg().layerColor[data(el, "lcol")] = el.value;
      ctx.rerender();
    },
    "[data-p]": (el) => {
      const key = data(el, "p");
      const cut = key.lastIndexOf(":");
      setLinkEnd(
        cfg(),
        parseRef(key.slice(0, cut)),
        +key.slice(cut + 1) as 0 | 1,
        el.value,
      );
      ctx.rerender();
    },
    "[data-lon]": (el) => {
      setLinkEnabled(cfg(), parseRef(data(el, "lon")), el.checked);
      ctx.state.selectedLink = null;
      ctx.rerender();
    },
    "[data-f]": (el) => {
      const [i, side] = dataPair(el, "f");
      setTileEdge(
        cfg(),
        i,
        side,
        el.value === UNDEFINED_EDGE ? null : el.value,
      );
      ctx.rerender();
    },
    "[data-fr]": (el) => {
      cfg().listFaceKey[dataNum(el, "fr")].isFrise = el.checked;
      ctx.rerender();
    },
    "[data-em]": (el) => {
      setTileEmpty(cfg(), dataNum(el, "em"), el.checked);
      ctx.rerender();
    },
  });

  delegate(root, "click", {
    "[data-dl]": (el) => {
      deleteEdge(cfg(), data(el, "dl"));
      ctx.rerender();
    },
    "[data-ae]": (el) => {
      const layer = data(el, "ae");
      const input = root.querySelector<HTMLInputElement>(
        `[data-ne="${CSS.escape(layer)}"]`,
      );
      const type = input?.value.trim();
      if (!type) return;
      addEdge(cfg(), layer, type);
      ctx.rerender();
    },
    "[data-dly]": (el) => {
      const layer = data(el, "dly");
      if (!confirm(`Delete the layer ${layer}, its edges, tiles and links? (Revert brings back the saved file.)`)) return;
      deleteLayer(cfg(), layer);
      ctx.rerender();
    },
    "[data-dp]": (el) => {
      deleteLink(cfg(), parseRef(data(el, "dp")));
      ctx.state.selectedLink = null;
      ctx.rerender();
    },
    "[data-ap]": (el) => {
      addInnerLink(cfg(), data(el, "ap"));
      ctx.rerender();
    },
    "[data-dt]": (el) => {
      deleteTile(cfg(), dataNum(el, "dt"));
      // Tile indexes shift: forget which tiles were open.
      [...ctx.state.openSections].filter((k) => k.startsWith("tile:")).forEach((
        k,
      ) => ctx.state.openSections.delete(k));
      ctx.rerender();
    },
    "[data-at]": (el) => {
      addTile(cfg(), data(el, "at"));
      ctx.rerender();
    },
  });
}
