/**
 * Composing configs: rename a layer, and import layers of another config (a
 * "preset": any file of iso-config/generator-building-graph/) into the current one.
 *
 * Only X is a fixed layer: it is shared, never renamed, and merged (tiles and
 * links already present are skipped). Every other imported layer gets the
 * prefix in front of its name (F -> SF, so F_out -> SF_out). A link from an
 * imported layer to X is an attach point: it stays on X or is re-attached to
 * one of the current config's edges (X <-> F_out becomes H_in <-> SF_out).
 */
import type { BuildingConfig, Face, GrowPhase, TileDef } from "../types.ts";
import { allLabels, layerOf } from "./labels.ts";
import { orderedLayers, tileLayer } from "./model.ts";
import { addLink, findLink, type Link } from "./mutations.ts";

/** The one layer shared by every config. */
export const FIXED_LAYER = "X";

/** Layer names: no `_` (it separates layer and edge type), no spaces. */
const LAYER_NAME = /^[A-Za-z0-9-]+$/;
const PREFIX = /^[A-Za-z0-9-]*$/;

/** Why `name` cannot be a new layer of `cfg`, or null. */
export function layerNameError(cfg: BuildingConfig, name: string): string | null {
  if (!LAYER_NAME.test(name)) return `"${name}": use letters, digits and - only`;
  if (name === FIXED_LAYER) return `${FIXED_LAYER} is the fixed layer`;
  if (orderedLayers(cfg).includes(name)) return `layer ${name} already exists`;
  return null;
}

/** Label renamer: `F_out` -> `SF_out` when names has F -> SF. */
const renamer = (names: Map<string, string>) => (l: string): string => {
  const layer = layerOf(l);
  const to = names.get(layer);
  return to === undefined ? l : to + l.slice(layer.length);
};

/** Relabels every edge label, tile layer, layer color and phase target, in place. */
function relabel(cfg: BuildingConfig, names: Map<string, string>): void {
  const rl = renamer(names);
  const face = (t: TileDef) => {
    t.face = t.face.map((l) => (l === null ? null : rl(l))) as Face;
    if (t.layer && names.has(t.layer)) t.layer = names.get(t.layer);
  };
  const keys = (m: Record<string, number> | undefined) =>
    m && Object.fromEntries(Object.entries(m).map(([k, v]) => [rl(k), v]));

  cfg.edgeFactor = keys(cfg.edgeFactor)!;
  cfg.faceLinkWeight = keys(cfg.faceLinkWeight)!;
  cfg.faceLinks = cfg.faceLinks.map(([a, b]) => [rl(a), rl(b)]);
  if (cfg.disabledFaceLinks) cfg.disabledFaceLinks = cfg.disabledFaceLinks.map(([a, b]) => [rl(a), rl(b)]);
  cfg.listFaceKey.forEach(face);
  cfg.startTileOptions?.forEach(face);
  cfg.layerColor = Object.fromEntries(
    Object.entries(cfg.layerColor ?? {}).map(([k, v]) => [names.get(k) ?? k, v]),
  );
  cfg.phases?.forEach((p) => {
    if (p.kind === "grow" && names.has(p.target)) p.target = names.get(p.target)!;
  });
}

/** Renames a layer everywhere. Returns an error message, or null. */
export function renameLayer(cfg: BuildingConfig, from: string, to: string): string | null {
  to = to.trim();
  if (from === to) return null;
  if (from === FIXED_LAYER) return `${FIXED_LAYER} is the fixed layer: it cannot be renamed`;
  if (!orderedLayers(cfg).includes(from)) return `no layer ${from}`;
  const error = layerNameError(cfg, to);
  if (error) return error;
  relabel(cfg, new Map([[from, to]]));
  return null;
}

// ---- import ----

export interface ImportOptions {
  /** Layers of the source to import (X is always shared). */
  layers: string[];
  /** Put in front of each imported layer name ("" keeps the names). */
  prefix: string;
  /** Source label linked to X -> label of the target to link it to instead (X keeps it). */
  attach: Record<string, string>;
  /** Also add the source's grow phases that target an imported layer. */
  phases: boolean;
}

export interface ImportPlan {
  /** Source layer -> new name. */
  names: [string, string][];
  /** New names that already exist in the target. */
  clashes: string[];
  /** Blocking problem (bad prefix, clash, nothing selected...), or null. */
  error: string | null;
  /** Source labels of the imported layers linked to X: where the import attaches. */
  attachPoints: string[];
  /** New links between the imported layers (and X), renamed and attached; `off` = disabled. */
  links: { link: Link; off: boolean }[];
  /** Source links to a layer that is not imported: left out. */
  dropped: Link[];
  /** Tiles of the imported layers, renamed. */
  tiles: TileDef[];
  /** Tiles left out: they use an edge of a layer that is not imported. */
  skippedTiles: string[];
  /** X tiles of the source the target does not have. */
  xTiles: TileDef[];
  /** Grow phases added before the target's first close phase. */
  phases: GrowPhase[];
}

/** Layers of a config that can be imported (all but X), by depth. */
export const importableLayers = (cfg: BuildingConfig): string[] =>
  orderedLayers(cfg).filter((l) => l !== FIXED_LAYER);

const faceKey = (t: TileDef) => JSON.stringify(t.face);
const tileName = (t: TileDef, i: number) => t.name || `tile ${i + 1} (${t.face.map((l) => l ?? "·").join(" ")})`;

/** Prefix to suggest: "" when every name is free, else the first free letter. */
export function suggestPrefix(target: BuildingConfig, layers: string[], hint = ""): string {
  const taken = new Set(orderedLayers(target));
  const free = (p: string) => layers.every((l) => !taken.has(p + l) && p + l !== FIXED_LAYER);
  const letters = [...new Set((hint.toUpperCase().replace(/[^A-Z]/g, "") + "ABCDEFGHIJKLMNOPQRSTUVWYZ").split(""))];
  return ["", ...letters].find(free) ?? "";
}

/** What importing `source` with `opts` would do. Pure: changes neither config. */
export function planImport(target: BuildingConfig, source: BuildingConfig, opts: ImportOptions): ImportPlan {
  const selected = new Set(opts.layers.filter((l) => l !== FIXED_LAYER));
  const names = new Map([...selected].map((l) => [l, opts.prefix + l]));
  const rl = renamer(names);
  const taken = new Set(orderedLayers(target));
  const clashes = [...names.values()].filter((n) => taken.has(n) || n === FIXED_LAYER);
  const kept = (l: string) => l === FIXED_LAYER || layerOf(l) === FIXED_LAYER || selected.has(layerOf(l));
  const isX = (l: string) => layerOf(l) === FIXED_LAYER;

  const plan: ImportPlan = {
    names: [...names],
    clashes,
    error: null,
    attachPoints: [],
    links: [],
    dropped: [],
    tiles: [],
    skippedTiles: [],
    xTiles: [],
    phases: [],
  };

  const sourceLinks = [
    ...source.faceLinks.map((link) => ({ link, off: false })),
    ...(source.disabledFaceLinks ?? []).map((link) => ({ link, off: true })),
  ];
  const targetLabels = new Set(allLabels(target));
  for (const { link: [a, b], off } of sourceLinks) {
    const touches = selected.has(layerOf(a)) || selected.has(layerOf(b));
    if (!kept(a) || !kept(b)) {
      if (touches) plan.dropped.push([a, b]);
      continue;
    }
    if (isX(a) && isX(b)) {
      plan.links.push({ link: [a, b], off });
      continue;
    }
    if (isX(a) || isX(b)) {
      const [x, own] = isX(a) ? [a, b] : [b, a];
      if (!plan.attachPoints.includes(own)) plan.attachPoints.push(own);
      const to = opts.attach[own];
      const partner = to && to !== FIXED_LAYER && targetLabels.has(to) ? to : x;
      plan.links.push({ link: [partner, rl(own)], off });
      continue;
    }
    plan.links.push({ link: [rl(a), rl(b)], off });
  }
  // Links the target already has (X <-> X, an attach used twice) are not added.
  plan.links = plan.links.filter(({ link: [a, b] }, i, all) =>
    !findLink(target, a, b) &&
    all.findIndex(({ link: [c, d] }) => (a === c && b === d) || (a === d && b === c)) === i
  );

  const targetFaces = new Set(target.listFaceKey.filter((t) => tileLayer(t) === FIXED_LAYER).map(faceKey));
  source.listFaceKey.forEach((t, i) => {
    const layer = tileLayer(t);
    if (layer === FIXED_LAYER) {
      if (!targetFaces.has(faceKey(t))) plan.xTiles.push(structuredClone(t));
      return;
    }
    if (!selected.has(layer)) return;
    if (!t.face.every((l) => l === null || kept(l))) return plan.skippedTiles.push(tileName(t, i));
    const tile = structuredClone(t);
    tile.face = tile.face.map((l) => (l === null ? null : rl(l))) as Face;
    tile.layer = names.get(layer);
    plan.tiles.push(tile);
  });

  if (opts.phases) {
    plan.phases = (source.phases ?? []).flatMap((p) =>
      p.kind === "grow" && selected.has(p.target) ? [{ ...p, target: names.get(p.target)! }] : []
    );
  }

  plan.error = !selected.size
    ? "Pick at least one layer"
    : !PREFIX.test(opts.prefix)
    ? "Prefix: letters, digits and - only (no _)"
    : clashes.length
    ? `Already in the current config: ${clashes.join(", ")}. Change the prefix.`
    : null;
  return plan;
}

export interface ImportReport {
  layers: string[];
  tiles: number;
  links: number;
  xTiles: number;
  phases: number;
}

/** Imports into `target`, in place. Returns the plan's error, or a report. */
export function applyImport(
  target: BuildingConfig,
  source: BuildingConfig,
  opts: ImportOptions,
): { error: string } | ImportReport {
  const plan = planImport(target, source, opts);
  if (plan.error) return { error: plan.error };
  const names = new Map(plan.names);
  const rl = renamer(names);

  // Edge factors and colors of the imported layers; X keeps the target's.
  Object.entries(source.edgeFactor ?? {}).forEach(([l, v]) => {
    if (names.has(layerOf(l))) target.edgeFactor[rl(l)] = v;
    else if (layerOf(l) === FIXED_LAYER) target.edgeFactor[l] ??= v;
  });
  target.layerColor ??= {};
  target.edgeColor ??= {};
  plan.names.forEach(([from, to]) => {
    if (source.layerColor?.[from]) target.layerColor[to] = source.layerColor[from];
  });
  Object.entries(source.edgeColor ?? {}).forEach(([type, c]) => (target.edgeColor[type] ??= c));

  let links = 0;
  for (const { link: [a, b], off } of plan.links) {
    const before = target.faceLinks.length + (target.disabledFaceLinks?.length ?? 0);
    const ref = addLink(target, a, b);
    const added = target.faceLinks.length + (target.disabledFaceLinks?.length ?? 0) > before;
    if (added && off) {
      const [link] = target.faceLinks.splice(ref.index, 1);
      (target.disabledFaceLinks ??= []).push(link);
    }
    if (added) links++;
  }

  target.listFaceKey.push(...plan.xTiles, ...plan.tiles);

  if (plan.phases.length) {
    const close = target.phases.findIndex((p) => p.kind === "close");
    target.phases.splice(close < 0 ? target.phases.length : close, 0, ...plan.phases);
  }

  return {
    layers: plan.names.map(([, to]) => to),
    tiles: plan.tiles.length,
    links,
    xTiles: plan.xTiles.length,
    phases: plan.phases.length,
  };
}
