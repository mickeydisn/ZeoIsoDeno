/** Edge-label helpers: `<layer>_<edgeType>` or a bare `<layer>`. */
import type { BuildingConfig } from "../types.ts";

/** Layer part of an edge label: `F_out` -> `F`. */
export const layerOf = (label: string): string => label.split("_")[0];

/** Edge-type part of an edge label: `F_out` -> `out`, `X` -> ``. */
export const edgeTypeOf = (label: string): string =>
  label.includes("_") ? label.slice(label.indexOf("_") + 1) : "";

/**
 * The base of an edge type: the text before its first `-`. A recipe splits a type into
 * variants that keep their base (`l-corner`, `outD-dock`: an along side, a door), so the 3D,
 * the colours and the checks read them as the base type.
 */
export const baseEdgeType = (type: string): string => type.split("-")[0];

/** Every edge label used anywhere in the config. */
export function allLabels(cfg: BuildingConfig): string[] {
  const set = new Set(Object.keys(cfg.edgeFactor ?? {}));
  cfg.faceLinks.forEach((pair) => pair.forEach((l) => set.add(l)));
  cfg.disabledFaceLinks?.forEach((pair) => pair.forEach((l) => set.add(l)));
  cfg.listFaceKey.forEach((t) => t.face.forEach((l) => l && set.add(l)));
  return [...set];
}

/** Labels belonging to one layer. */
export const labelsOfLayer = (cfg: BuildingConfig, layer: string): string[] =>
  allLabels(cfg).filter((l) => layerOf(l) === layer);
