/** "Config" card: id, name and the phase list (grow / close, run in order). */
import type {
  BuildingConfig,
  ClosePhase,
  GrowBias,
  GrowPhase,
  Phase,
} from "@iso-engine/generator/building/types.ts";
import type { EditorContext } from "../../state.ts";
import { orderedLayers } from "@iso-engine/generator/building/config/model.ts";
import { LayerGraph } from "@iso-engine/generator/building/config/layerGraph.ts";
import {
  DEFAULT_CLOSE_MARGIN,
  DEFAULT_CLOSE_REPAIRS,
  DEFAULT_NULL_BOOST,
} from "@iso-engine/generator/building/config/normalize.ts";
import {
  addClosePhase,
  addGrowPhase,
  movePhase,
  removePhase,
} from "@iso-engine/generator/building/config/mutations.ts";
import { dataNum, delegate, esc } from "../../../../../libs/web/dom.ts";

const BIASES: [GrowBias, string, string][] = [
  [
    "radial",
    "radial",
    "layers, and edges linked toward the target, weighted 128 / 2^depth from the target",
  ],
  [
    "reach",
    "reach",
    "layers between X and the target damped (/4 per step): grow towards the target",
  ],
  [
    "contain",
    "contain",
    "layers beyond the target damped (/4 per step): stop at the target",
  ],
  [
    "focus",
    "focus",
    "reach + contain: only the target and its close neighbours",
  ],
];

const checked = (on: boolean | undefined) => (on ? " checked" : "");

function options(values: [string, string][], current: string): string {
  return values
    .map(([v, label]) =>
      `<option value="${esc(v)}"${v === current ? " selected" : ""}>${
        esc(label)
      }</option>`
    )
    .join("");
}

/** Move / remove buttons shared by every phase row. */
function phaseTools(i: number, count: number): string {
  return `<span class="phase-tools">
    <button data-pu="${i}"${
    i === 0 ? " disabled" : ""
  } title="move up">↑</button>
    <button data-pd="${i}"${
    i === count - 1 ? " disabled" : ""
  } title="move down">↓</button>
    <button data-px="${i}" title="remove">✕</button>
  </span>`;
}

function growRow(
  cfg: BuildingConfig,
  graph: LayerGraph,
  p: GrowPhase,
  i: number,
): string {
  const layers = orderedLayers(cfg);
  const mult = p.target ? graph.multipliers(p.target, p.bias) : null;
  const multText = mult
    ? "tile pick x " + layers.map((l) => `${l}:${mult[l]}`).join(" ") +
      " · edge weights: see each layer's Edges · weight"
    : "no layer weighting (edge weights = manual factors)";
  const biasOpts = BIASES
    .map(([v, label, tip]) =>
      `<option value="${v}" title="${esc(tip)}"${
        v === p.bias ? " selected" : ""
      }>${label}</option>`
    )
    .join("");

  return `<div class="phase grow">
    <div class="phase-h"><b>${i + 1}. grow</b>${
    phaseTools(i, cfg.phases.length)
  }</div>
    <div class="row">
      <label>Steps <input type="number" min="0" data-pf="count" data-pi="${i}" value="${p.count}"></label>
      <label title="layer the growth heads for">Target <select data-pf="target" data-pi="${i}"><option value="">(none)</option>${
    options(layers.map((l) => [l, l]), p.target)
  }</select></label>
      <label title="how the target weights the layers (hover an option)">Bias <select data-pf="bias" data-pi="${i}"${
    p.target ? "" : " disabled"
  }>${biasOpts}</select></label>
      <label title="each step first tries a tile of the target layer, then falls back to the weighted pick"><input type="checkbox" data-pf="targetFirst" data-pi="${i}"${
    checked(p.targetFirst)
  }${p.target ? "" : " disabled"}> Target first</label>
    </div>
    <div class="hint">${esc(multText)}</div>
  </div>`;
}

function closeRow(cfg: BuildingConfig, p: ClosePhase, i: number): string {
  const edge = p.select === "edgeDistance";
  return `<div class="phase close">
    <div class="phase-h"><b>${i + 1}. close</b>${
    phaseTools(i, cfg.phases.length)
  }</div>
    <div class="row">
      <label>Max steps <input type="number" min="0" data-pf="maxSteps" data-pi="${i}" value="${p.maxSteps}"></label>
      <label title="which open cell is closed first">Pick <select data-pf="select" data-pi="${i}">${
    options([["nearestToNull", "nearest to null"], [
      "edgeDistance",
      "edge distance",
    ]], p.select)
  }</select></label>
      ${
    edge
      ? `<label title="score of a null edge; a label scores nullBoost / 2^(link steps to null)">Null boost <input type="number" min="1" data-pf="nullBoost" data-pi="${i}" value="${
        p.nullBoost ?? DEFAULT_NULL_BOOST
      }"></label>`
      : ""
  }
      <label title="rings of new cells this phase may add (0 = no growth); on the last ring faces must be closed by null edges">Margin <input type="number" min="0" data-pf="margin" data-pi="${i}" value="${
    p.margin ?? DEFAULT_CLOSE_MARGIN
  }"></label>
      <label title="when a cell cannot be closed, remove the tiles around it (radius 1, 2, 3) and refill; 0 = off">Repairs <input type="number" min="0" data-pf="repairs" data-pi="${i}" value="${
    p.repairs ?? DEFAULT_CLOSE_REPAIRS
  }"></label>
    </div>
  </div>`;
}

export function renderConfigPanel(cfg: BuildingConfig): string {
  const graph = new LayerGraph(cfg);
  const rows = cfg.phases
    .map((
      p,
      i,
    ) => (p.kind === "grow" ? growRow(cfg, graph, p, i) : closeRow(cfg, p, i)))
    .join("");
  return `<p class="hint">After the start tile, the phases run from top to bottom.
    <b>Grow</b> adds tiles toward a target layer; <b>close</b> finishes the open edges with null edges.</p>
  <p class="help">Id and Name label this config; a phase's Count and Max steps limit how much it adds, and the arrows reorder phases.</p>
  <div class="row">
    <label>Id <input data-k="id" value="${esc(cfg.id)}"></label>
    <label>Name <input data-k="name" value="${esc(cfg.name)}"></label>
  </div>
  <h4>Phases</h4>
  ${rows || `<div class="small">No phase: only the start tile is placed.</div>`}
  <div class="row">
    <button id="add-grow" title="add a grow phase at the end">Add grow phase</button>
    <button id="add-close" title="add a close phase at the end">Add close phase</button>
    <span class="hint end">engine: growLoopCount ${cfg.growLoopCount}, endLoopMax ${cfg.endLoopMax}</span>
  </div>
  <p class="help">Add a grow phase to build toward a layer, then a close phase last so no edge stays open.</p>`;
}

/** Fields whose change alters the row layout (multiplier text, enabled inputs). */
const STRUCTURAL = new Set(["target", "bias", "select"]);
const NUMERIC = new Set([
  "count",
  "maxSteps",
  "nullBoost",
  "margin",
  "repairs",
]);

export function bindConfigPanel(root: HTMLElement, ctx: EditorContext): void {
  const phase = (el: Element): Phase => ctx.state.cfg.phases[dataNum(el, "pi")];

  const setField = (el: HTMLInputElement) => {
    const field = el.getAttribute("data-pf")!;
    const p = phase(el) as unknown as Record<string, unknown>;
    if (el.type === "checkbox") p[field] = el.checked;
    else if (NUMERIC.has(field)) {
      p[field] = Math.max(0, Math.floor(+el.value || 0));
    } else p[field] = el.value;
    return field;
  };

  delegate(root, "input", {
    "[data-k]": (el) => {
      const key = el.getAttribute("data-k")!;
      (ctx.state.cfg as unknown as Record<string, unknown>)[key] = el.value;
      ctx.sync();
    },
    "input[type=number][data-pf]": (el) => {
      setField(el);
      ctx.sync();
    },
  });

  delegate(root, "change", {
    "select[data-pf], input[type=checkbox][data-pf]": (el) => {
      const field = setField(el);
      if (STRUCTURAL.has(field) || el.type === "checkbox") ctx.rerender();
      else ctx.sync();
    },
    // Re-render on commit so the engine totals line catches up.
    "input[type=number][data-pf]": () => ctx.rerender(),
  });

  delegate(root, "click", {
    "[data-pu]": (el) => {
      movePhase(ctx.state.cfg, dataNum(el, "pu"), -1);
      ctx.rerender();
    },
    "[data-pd]": (el) => {
      movePhase(ctx.state.cfg, dataNum(el, "pd"), 1);
      ctx.rerender();
    },
    "[data-px]": (el) => {
      removePhase(ctx.state.cfg, dataNum(el, "px"));
      ctx.rerender();
    },
    "#add-grow": () => {
      addGrowPhase(ctx.state.cfg);
      ctx.rerender();
    },
    "#add-close": () => {
      addClosePhase(ctx.state.cfg);
      ctx.rerender();
    },
  });
}
