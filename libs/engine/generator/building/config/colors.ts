import type { BuildingConfig, EdgeLabel } from "../types.ts";
import { baseEdgeType, edgeTypeOf } from "./model.ts";

export const DEFAULT_EDGE_COLORS: Record<string, string> = {
  in: "#3fa34d",
  out: "#d9534f",
  l: "#e0a030",
  r: "#4a90d9",
  outD: "#a64ca6",
};

export const DEFAULT_LAYER_COLORS: Record<string, string> = {
  "0": "#808080",
  X: "#5c6b7a",
  F: "#9fbf63",
  FP: "#d8b97f",
  CL: "#5aa0d6",
};

const FALLBACK = "#888888";

/** Color of an "any" edge (a label with no type, e.g. `X_`). */
export const ANY_EDGE_COLOR = "#999999";

/** Stable color derived from a string: hsl(hash, 60%, 52%) as hex. */
export function hashColor(s: string): string {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return hslToHex(h, 0.6, 0.52);
}

function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

export const layerColor = (cfg: BuildingConfig, layer: string): string =>
  (cfg.layerColor || {})[layer] || FALLBACK;

/** Default colour of an edge type: its own, else its base type's (`l-corner` as `l`), else a hash. */
export const defaultEdgeColor = (type: string): string =>
  DEFAULT_EDGE_COLORS[type] || DEFAULT_EDGE_COLORS[baseEdgeType(type)] || hashColor(type);

/** Color of an edge: by its edge type (else its base type); "any" edges are grey. */
export function edgeColor(cfg: BuildingConfig, label: EdgeLabel): string {
  if (label == null) return "transparent";
  const type = edgeTypeOf(label);
  return type ? cfg.edgeColor[type] || cfg.edgeColor[baseEdgeType(type)] || "#888" : ANY_EDGE_COLOR;
}
