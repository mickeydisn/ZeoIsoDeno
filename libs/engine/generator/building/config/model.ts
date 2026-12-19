/**
 * Read-only queries over a BuildingConfig: labels, layers, layer graph.
 */
import type { BuildingConfig, TileDef } from "../types.ts";
import { allLabels, edgeTypeOf, layerOf } from "./labels.ts";
import { LayerGraph } from "./layerGraph.ts";

export { allLabels, baseEdgeType, edgeTypeOf, labelsOfLayer, layerOf } from "./labels.ts";

/** Link steps of each layer from `root` (default X) in the layer graph. */
export function layerDepth(cfg: BuildingConfig, root?: string): Record<string, number> {
  return new LayerGraph(cfg).distances(root);
}

/** All layers, ordered by depth from X, then by first appearance. */
export function orderedLayers(cfg: BuildingConfig): string[] {
  const list = [
    ...new Set([
      ...allLabels(cfg).map(layerOf),
      ...Object.keys(cfg.layerColor || {}),
    ]),
  ];
  const d = layerDepth(cfg);
  return list
    .map((l, i) => [l, i] as const)
    .sort((a, b) => (d[a[0]] ?? 99) - (d[b[0]] ?? 99) || a[1] - b[1])
    .map((x) => x[0]);
}

/** Distinct edge types (`out`, `in`, ...) across all labels. */
export const edgeTypes = (cfg: BuildingConfig): string[] => [
  ...new Set(allLabels(cfg).map(edgeTypeOf).filter(Boolean)),
];

/** Layer guessed from a tile's first defined edge. */
export function inferTileLayer(t: TileDef): string {
  const first = t.face.find(Boolean);
  return first ? layerOf(first) : "X";
}

export const tileLayer = (t: TileDef): string => t.layer || inferTileLayer(t);
