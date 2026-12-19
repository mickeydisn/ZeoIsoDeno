import type {
  BuildingConfig,
  ClosePhase,
  GrowBias,
  GrowPhase,
  LegacyGrowLoop,
  Phase,
  TileDef,
} from "../types.ts";
import { DEFAULT_LAYER_COLORS, defaultEdgeColor, hashColor, layerColor } from "./colors.ts";
import { baseEdgeType } from "./labels.ts";
import { edgeTypes, inferTileLayer, orderedLayers } from "./model.ts";
import { engineEdgeWeights } from "./edgeWeights.ts";

/**
 * 2: phases replace growLoops / endLoopMax / closeMode.
 * 3: tile weights x100; edgeFactor (manual) replaces faceLinkWeight, which
 *    becomes derived.
 */
export const CONFIG_VERSION = 3;
export const DEFAULT_NULL_BOOST = 512;
export const DEFAULT_CLOSE_MARGIN = 2;
export const DEFAULT_CLOSE_REPAIRS = 50;

/**
 * Fills in derived and missing fields, in place: phases (converted from the
 * legacy loop fields), engine totals, layer/edge colors, tile layer and color.
 */
export function normalizeConfig(cfg: BuildingConfig): BuildingConfig {
  cfg.faceLinkWeight ??= {};
  cfg.faceLinks ??= [];
  cfg.listFaceKey ??= [];
  cfg.startTileOptions ??= [];

  if ((cfg.version ?? 1) < 3) migrateToV3(cfg);
  cfg.edgeFactor ??= {};

  normalizePhases(cfg);
  // The game engine reads faceLinkWeight: export computed weights.
  cfg.faceLinkWeight = engineEdgeWeights(cfg);

  cfg.layerColor = cfg.layerColor || {};
  cfg.edgeColor = cfg.edgeColor || {};
  orderedLayers(cfg).forEach((l) => {
    if (!cfg.layerColor[l]) cfg.layerColor[l] = DEFAULT_LAYER_COLORS[l] || hashColor(l);
  });
  edgeTypes(cfg).forEach((t) => {
    if (!cfg.edgeColor[t]) cfg.edgeColor[t] = cfg.edgeColor[baseEdgeType(t)] || defaultEdgeColor(t);
  });

  cfg.listFaceKey.forEach((t) => {
    if (!t.layer) t.layer = inferTileLayer(t);
    t.color = layerColor(cfg, t.layer);
  });
  nameTiles(cfg);
  normalizeLooks(cfg);
  [...cfg.startTileOptions, ...cfg.listFaceKey].forEach((t) => {
    if (!Array.isArray(t.variants)) t.variants = [];
    if (t.pick !== "building") delete t.pick;
  });
  return cfg;
}

/** Drops the sizes and layer colours that cannot be read (the fields go when empty). */
function normalizeLooks(cfg: BuildingConfig): void {
  if (cfg.sizes !== undefined) {
    const sizes = (Array.isArray(cfg.sizes) ? cfg.sizes : [])
      .filter((s) => s && typeof s === "object" && Number.isFinite(+s.grow) && +s.grow > 0)
      .map((s, i) => ({ name: String(s.name ?? "").trim() || `size ${i + 1}`, grow: Math.round(+s.grow) }));
    if (sizes.length) cfg.sizes = sizes;
    else delete cfg.sizes;
  }
  if (cfg.layerTint !== undefined) {
    const tint: Record<string, string> = {};
    if (cfg.layerTint && typeof cfg.layerTint === "object") {
      for (const [layer, text] of Object.entries(cfg.layerTint)) if (typeof text === "string" && text.trim()) tint[layer] = text.trim();
    }
    if (Object.keys(tint).length) cfg.layerTint = tint;
    else delete cfg.layerTint;
  }
}

/**
 * Gives a name to every tile that has none, or whose name an earlier tile already took:
 * `T<n>` in listFaceKey, `S<n>` in startTileOptions (the first free n). Names are the tile
 * types the Building Asset Editor links to: a named tile is never renamed here.
 */
export function nameTiles(cfg: Pick<BuildingConfig, "listFaceKey" | "startTileOptions">): void {
  const taken = new Set<string>();
  const fresh = (prefix: string) => {
    let n = 1;
    while (taken.has(prefix + n)) n++;
    return prefix + n;
  };
  const lists: [TileDef[], string][] = [[cfg.listFaceKey ?? [], "T"], [cfg.startTileOptions ?? [], "S"]];
  // Keep every first use of a name, then name the others.
  const keep = new Set<TileDef>();
  for (const [list] of lists) {
    for (const t of list) {
      if (t.name && !taken.has(t.name)) {
        taken.add(t.name);
        keep.add(t);
      }
    }
  }
  for (const [list, prefix] of lists) {
    for (const t of list) {
      if (keep.has(t)) continue;
      t.name = fresh(prefix);
      taken.add(t.name);
    }
  }
}

/**
 * Format 3: tile weights x100 (0 -> 1, the generator's 0.01 floor, so picks
 * do not change), old edge weights become the manual edge factors.
 */
function migrateToV3(cfg: BuildingConfig): void {
  const scale = (t: TileDef) => (t.weight = (+t.weight || 0.01) * 100);
  cfg.listFaceKey.forEach(scale);
  cfg.startTileOptions.forEach(scale);
  cfg.edgeFactor ??= { ...cfg.faceLinkWeight };
}


function normalizePhases(cfg: BuildingConfig): void {
  if (!Array.isArray(cfg.phases)) cfg.phases = phasesFromLegacy(cfg);
  delete cfg.growLoops;
  delete cfg.closeMode;
  cfg.phases = cfg.phases.map(normalizePhase);
  cfg.version = CONFIG_VERSION;

  // Totals read by the game engine (BuildingActions).
  cfg.growLoopCount = cfg.phases.reduce((a, p) => a + (p.kind === "grow" ? p.count : 0), 0);
  cfg.endLoopMax = cfg.phases.reduce((a, p) => a + (p.kind === "close" ? p.maxSteps : 0), 0);
}

function normalizePhase(p: Phase): Phase {
  if (p.kind === "close") {
    const close: ClosePhase = {
      kind: "close",
      maxSteps: Math.max(0, +p.maxSteps || 0),
      select: p.select === "edgeDistance" ? "edgeDistance" : "nearestToNull",
      margin: Math.max(0, Math.floor(+(p.margin ?? DEFAULT_CLOSE_MARGIN) || 0)),
      repairs: Math.max(0, Math.floor(+(p.repairs ?? DEFAULT_CLOSE_REPAIRS) || 0)),
    };
    if (close.select === "edgeDistance") close.nullBoost = +(p.nullBoost ?? 0) || DEFAULT_NULL_BOOST;
    if (p.repairRadius !== undefined) close.repairRadius = Math.min(8, Math.max(1, Math.floor(+p.repairRadius || 1)));
    return close;
  }
  const biases: GrowBias[] = ["radial", "reach", "contain", "focus"];
  return {
    kind: "grow",
    count: Math.max(0, +p.count || 0),
    target: p.target ?? "",
    bias: biases.includes(p.bias) ? p.bias : "radial",
    targetFirst: !!p.targetFirst,
  };
}

/** Converts growLoops / growLoopCount + endLoopMax / closeMode (format 1). */
export function phasesFromLegacy(cfg: BuildingConfig): Phase[] {
  const loops: LegacyGrowLoop[] = Array.isArray(cfg.growLoops)
    ? cfg.growLoops
    : [{ count: cfg.growLoopCount ?? 20, layer: "" }];

  const phases: Phase[] = loops.map((g): GrowPhase => ({
    kind: "grow",
    count: +g.count || 0,
    target: g.layer || "",
    bias: g.grow && g.close ? "focus" : g.grow ? "reach" : g.close ? "contain" : "radial",
    targetFirst: !!(g.grow && g.close && g.layer),
  }));

  if ((cfg.endLoopMax ?? 0) > 0) {
    phases.push({
      kind: "close",
      maxSteps: cfg.endLoopMax,
      select: cfg.closeMode === "weight" ? "edgeDistance" : "nearestToNull",
    });
  }
  return phases;
}
