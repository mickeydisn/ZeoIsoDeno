/**
 * Layouts described by a few choices (axes) instead of modules: the catalogue of named
 * layouts and the matrix (every pair of choices) are both made of axes. `recipeFromAxes`
 * turns them into a full recipe, with the tuning the audits found (PLAN.md step 4), and says
 * what its audit must check (layers present, layers touching).
 */
import type { BuildingSize, GrowBias, Phase } from "../types.ts";
import { STRICT_CLOSE } from "./compile.ts";
import type { AuditOptions } from "./audit.ts";
import type { Module, PartWeights, Recipe } from "./types.ts";

export interface Axes {
  /** Fence rings around the yard (0: the yard on the ground). */
  fences: 0 | 1 | 2 | 3;
  /** Gates: none, in the outer ring, in every ring. */
  gates: "none" | "outer" | "all";
  /**
   * single: one storey; core: a 2-storey part inside the house; wing: a 2-storey house leaning
   * on it; coreWing: both; tower: 2 storeys inside, 3 inside that.
   */
  storeys: "single" | "core" | "wing" | "coreWing" | "tower";
  /** no: no tunnel; else how the tunnels meet the houses (TunnelConnect). */
  tunnel: "no" | "none" | "door" | "dock" | "both";
  /** Corner rule: off, outer corners only, outer and inner. */
  corners: "off" | "outer" | "all";
  /** Door rules: free; apart = not at a corner; strict = not at a corner, not at a door. */
  doors: "free" | "apart" | "strict";
  /** Fence and yard corners never touch (fenceNoCornerCorner). */
  fenceCorners: boolean;
  /** one big house, or many small ones. */
  houses: "one" | "many";
}

export const AXIS_VALUES: { [K in keyof Axes]: Axes[K][] } = {
  fences: [0, 1, 2, 3],
  gates: ["none", "outer", "all"],
  storeys: ["single", "core", "wing", "coreWing", "tower"],
  tunnel: ["no", "none", "door", "dock", "both"],
  corners: ["off", "outer", "all"],
  doors: ["free", "apart", "strict"],
  fenceCorners: [false, true],
  houses: ["one", "many"],
};

/** Choices that cannot go together are changed: no gate without a fence. */
export function normalizeAxes(a: Axes): Axes {
  return { ...a, gates: a.fences === 0 ? "none" : a.gates };
}

/** Hand changes on top of the axes (catalogue entries). */
export interface AxesTweak {
  sizes?: BuildingSize[];
  /** Grow steps by target layer. */
  grow?: Record<string, number>;
  /** Tile weights by layer, then part. */
  weights?: Record<string, PartWeights>;
}

export interface AxesRecipe {
  recipe: Recipe;
  audit: AuditOptions;
}

const grow = (target: string, count: number, bias: GrowBias, targetFirst = true): Phase => ({
  kind: "grow",
  count,
  target,
  bias,
  targetFirst,
});

/** The short text of a set of axes: `f2 g:all core tun:dock c:all d:strict fc many`. */
export function axesText(a: Axes): string {
  return [
    `f${a.fences}`,
    a.gates !== "none" ? `g:${a.gates}` : "",
    a.storeys,
    a.tunnel !== "no" ? `tun:${a.tunnel}` : "",
    a.corners !== "off" ? `c:${a.corners}` : "",
    a.doors !== "free" ? `d:${a.doors}` : "",
    a.fenceCorners ? "fc" : "",
    a.houses === "many" ? "many" : "",
  ].filter(Boolean).join(" ");
}

export function recipeFromAxes(
  id: string,
  name: string,
  input: Axes,
  more: { description?: string; game?: boolean; tweak?: AxesTweak } = {},
): AxesRecipe {
  const a = normalizeAxes(input);
  const tw = more.tweak ?? {};
  const w = (layer: string, base: PartWeights = {}) => ({ ...base, ...(tw.weights?.[layer] ?? {}) });
  const tunnel = a.tunnel !== "no";
  const connected = a.tunnel === "door" || a.tunnel === "dock";

  // Many houses: small ones that close fast (few insides, many corners).
  const houseBase: PartWeights = a.houses === "many" ? { in: 10, corner: 90, wall: 60 } : {};
  if (tunnel) Object.assign(houseBase, { door: 80, dock: 80 });

  const modules: Module[] = [{ kind: "ground" }];
  if (a.fences) {
    modules.push({
      kind: "fences",
      rings: a.fences,
      ...(a.gates === "all" ? { gates: true } : a.gates === "outer" ? { gates: [1] } : {}),
      ...(tw.weights?.F ? { weights: tw.weights.F } : {}),
    });
  }
  modules.push({ kind: "yard", weights: w("FP") }, { kind: "props", weights: w("0") });
  modules.push({ kind: "house", weights: w("H", houseBase) });
  const required = ["H"];
  const touch: [string, string][] = [];
  const touchAny: [string, string[]][] = [];
  /** House layers a tunnel can reach (its container's: not the cores). */
  const houseLayers = () => modules.flatMap((m) => (m.kind === "house" && !m.in ? [m.layer ?? "H"] : []));
  const phases: Phase[] = [grow("H", a.houses === "many" ? 24 : 30, a.houses === "many" ? "radial" : "reach")];
  const core = (layer: string, inside: string, storeys: number, steps: number) => {
    modules.push({ kind: "house", layer, storeys, in: inside, weights: w(layer) });
    phases.push(grow(layer, steps, "reach"));
    required.push(layer);
  };
  const wing = (layer: string) => {
    modules.push({ kind: "house", layer, storeys: 2, touch: ["H"], weights: w(layer) });
    // With no fence the two-storey wing of coreWing has less room: more steps (matrix m09).
    phases.push(grow(layer, layer === "H2" ? 18 : a.fences === 0 ? 30 : 24, "reach"));
    required.push(layer);
    touch.push(["H", layer]);
  };
  if (a.storeys === "core" || a.storeys === "coreWing" || a.storeys === "tower") core("H2", "H", 2, 15);
  if (a.storeys === "tower") core("H3", "H2", 3, 10);
  // A core grows from its middle out: the building starts on the innermost core's inside, and
  // the phases run from the inside out. Grown after the house, a core rarely finds room.
  const coreGrows = phases.splice(1);
  if (coreGrows.length) {
    phases.splice(0, 1, ...coreGrows.reverse(), phases[0]);
  }
  const innermost = a.storeys === "tower" ? "H3" : a.storeys === "core" || a.storeys === "coreWing" ? "H2" : null;
  if (a.storeys === "wing") wing("H2");
  if (a.storeys === "coreWing") wing("HW");
  if (tunnel) {
    modules.push({ kind: "tunnel", connect: a.tunnel as Exclude<Axes["tunnel"], "no">, weights: w("CL", { end: 80, dock: 80 }) });
    phases.push(grow("CL", 25, "focus"));
    if (connected) touchAny.push(["CL", houseLayers()]);
  }
  // The close phase may add `margin` rings of cells around the grown part: a house at its edge
  // still needs the yard, every fence ring and the ground outside it (matrix: 3 rings with
  // margin 2 left cells unresolved). Big layouts need more steps.
  const close = {
    ...STRICT_CLOSE,
    margin: Math.max(STRICT_CLOSE.margin ?? 2, a.fences + 2),
    maxSteps: STRICT_CLOSE.maxSteps + 150 * a.fences + (a.storeys === "tower" ? 200 : 0),
  };
  phases.push(grow("FP", 18, "radial", false), close);
  for (const p of phases) if (p.kind === "grow" && tw.grow?.[p.target] !== undefined) p.count = tw.grow[p.target];

  const rules: string[] = [];
  if (a.corners === "outer") rules.push("noCornerCorner");
  if (a.corners === "all") rules.push("noCornerCornerAll");
  if (a.doors !== "free") rules.push("doorNotAtCorner");
  if (a.doors === "strict") rules.push("doorNotAtDoor");
  if (a.gates !== "none") rules.push("gateNotAtCorner", "gateNotAtGate");
  if (a.fenceCorners) rules.push("fenceNoCornerCorner");

  // Big layouts need more grow steps (PLAN.md step 4: 36 is too small for house + tunnel).
  const big = tunnel || a.storeys === "coreWing" || a.storeys === "tower" || a.houses === "many";
  // Each fence ring beyond the first takes steps from the house: 15 more per ring (10: the
  // house missing in 2 of 12 small buildings with 2-3 rings and a tunnel).
  const extra = 15 * Math.max(0, a.fences - 1);
  const steps = (big ? [50, 80, 120] : [36, 60, 96]).map((n) => n + extra);
  const sizes = tw.sizes ?? steps.map((g, i) => ({ name: ["small", "medium", "large"][i], grow: g }));

  return {
    recipe: {
      id,
      name,
      ...(more.description ? { description: more.description } : {}),
      ...(more.game ? { game: true } : {}),
      ...(innermost ? { start: `House${innermost}In` } : {}),
      modules,
      rules,
      phases,
      // Strict layouts leave a few cells in ~8 % of the seeds (matrix): try 3 more seeds then.
      // A three-storey tower with tunnels both ways is the hardest to close: more seeds.
      retryUnresolved: a.storeys === "tower" && a.tunnel === "both" ? 6 : 3,
      sizes,
    },
    audit: { required, touch, touchAny },
  };
}
