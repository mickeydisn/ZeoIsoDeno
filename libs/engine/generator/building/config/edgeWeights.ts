/**
 * Edge weights of a grow phase: how strongly each edge label pulls growth.
 *
 *   weight = factor x max(1, 128 / base^d)
 *
 * d is the depth of the label's layer from the phase's target layer (layer
 * graph steps, enabled links only). The grow score reads the face of the new
 * tile that touches a placed neighbor, so a label leads to the target when it
 * has a direct link to a label of a layer FARTHER from the target: placing
 * that tile moves growth one layer closer (toward CL: FP_out against a placed
 * F_in). Only those labels, and the target layer's own labels, get the boost;
 * the others (F_in toward CL, F_l/F_r sideways) keep weight = factor. base is 2, or 4 for labels of a
 * layer the bias dampens (reach: layers between X and the target, contain:
 * layers beyond it, focus: both). factor is the manual edgeFactor (default 1).
 * Without a target, weight = factor.
 */
import type { BuildingConfig, GrowBias } from "../types.ts";
import { allLabels, layerOf } from "./labels.ts";
import { LayerGraph, TARGET_BOOST } from "./layerGraph.ts";

export type EdgeWeights = Record<string, number>;

export function edgeWeights(
  cfg: BuildingConfig,
  target: string,
  bias: GrowBias,
  layers: LayerGraph = new LayerGraph(cfg),
): EdgeWeights {
  const factor = (l: string) => cfg.edgeFactor?.[l] ?? 1;
  const out: EdgeWeights = {};
  const labels = allLabels(cfg);
  if (!target) {
    labels.forEach((l) => (out[l] = factor(l)));
    return out;
  }
  const dT = layers.distances(target);
  // Labels with a direct (enabled) link to a label of a layer farther from the target.
  const leads = new Set<string>();
  const depth = (l: string) => dT[layerOf(l)] ?? Infinity;
  cfg.faceLinks.forEach(([a, b]) => {
    if (depth(a) < depth(b)) leads.add(a);
    if (depth(b) < depth(a)) leads.add(b);
  });
  const dampInner = bias === "reach" || bias === "focus";
  const dampOuter = bias === "contain" || bias === "focus";
  for (const l of labels) {
    const layer = layerOf(l);
    const d = dT[layer];
    if (d === undefined || (d > 0 && !leads.has(l))) {
      out[l] = factor(l);
      continue;
    }
    const damped = (dampInner && layers.isInner(layer, target)) || (dampOuter && layers.isOuter(layer, target));
    out[l] = factor(l) * Math.max(1, TARGET_BOOST / (damped ? 4 : 2) ** d);
  }
  return out;
}

/** Weights the game engine gets: those of the first grow phase with a target. */
export function engineEdgeWeights(cfg: BuildingConfig): EdgeWeights {
  const first = cfg.phases.find((p) => p.kind === "grow" && p.target);
  return first?.kind === "grow"
    ? edgeWeights(cfg, first.target, first.bias)
    : edgeWeights(cfg, "", "radial");
}
