/**
 * Building check: places a building on a flat map for many seeds at each of its
 * sizes, as the game does, and says what goes wrong: a seed that does not place,
 * or a grown building with no cell of its main layer, the first grow phase's
 * target (e.g. "H" with no house: the steps went to the yard). The other grown
 * layers missing are counted, not warned.
 *
 * Used by the Building Asset Editor (the Check section) and by the command line:
 *   deno run -A apps/generator-building-asset/check.ts [name...]
 */
import type { BuildingConfig, BuildingSize } from "../types.ts";
import { normalizeConfig } from "../config/normalize.ts";
import { placeBuilding } from "../place.ts";
import { MapStore } from "../../../map/store.ts";
import { FlatSource } from "../../../map/source.ts";
import { noSync } from "../../../map/sync.ts";
import { buildingSizes, tilesOf } from "./model.ts";

export interface SizeHealth {
  name: string;
  grow: number;
  seeds: number;
  /** Seeds that placed. */
  placed: number;
  /** Per target layer of a grow phase: the placed seeds with no cell of it. */
  missing: Record<string, number>;
  /** Cells per placed building. */
  cells: { min: number; median: number; max: number };
  /** The distinct errors of the seeds that did not place. */
  errors: string[];
}

export interface BuildingHealth {
  sizes: SizeHealth[];
  /** One line per problem; empty = healthy. */
  warnings: string[];
}

/** A share of seeds above which a missing layer is a warning (10 %). */
export const MISSING_LIMIT = 0.1;

/** Checks `config` at each of its sizes, seeds 1..`seeds`. */
export function buildingHealth(config: BuildingConfig, seeds = 20): BuildingHealth {
  const cfg = normalizeConfig(structuredClone(config));
  const parts = buildingSizes(cfg).map((size) => sizeHealth(cfg, size, seeds));
  return { sizes: parts.map((p) => p.size), warnings: parts.flatMap((p) => p.warnings) };
}

/**
 * Checks `cfg` (normalized: normalizeConfig) at one size. One size at a time lets a
 * page yield between them (a big building takes a second per size).
 */
export function sizeHealth(cfg: BuildingConfig, size: BuildingSize, seeds = 20): { size: SizeHealth; warnings: string[] } {
  const layerOf = new Map(tilesOf(cfg).map((t) => [t.name, t.layer]));
  const targets = [...new Set(cfg.phases.flatMap((p) => (p.kind === "grow" && p.count > 0 && p.target ? [p.target] : [])))];
  const warnings: string[] = [];
  const missing: Record<string, number> = Object.fromEntries(targets.map((t) => [t, 0]));
  const counts: number[] = [];
  const errors = new Set<string>();
  for (let seed = 1; seed <= seeds; seed++) {
    const map = new MapStore(new FlatSource(), { sync: noSync });
    const r = placeBuilding(cfg, map, 0, 0, { grow: size.grow }, { seed });
    if (!r.ok) {
      errors.add(r.error.replace(/ at -?\d+,\s*-?\d+/g, ""));
      continue;
    }
    counts.push(r.cells.length);
    const layers = new Set(r.cells.map((c) => layerOf.get(c.tile)));
    for (const t of targets) if (!layers.has(t)) missing[t]++;
  }
  counts.sort((a, b) => a - b);
  const placed = counts.length;
  if (placed < seeds) warnings.push(`${size.name}: ${seeds - placed}/${seeds} seeds do not place (${[...errors].join("; ")})`);
  // The first grown layer is the building's main one (its house): missing it is a warning.
  // The other layers (a tunnel, a fence) may be missing at small sizes: counted only.
  for (const t of targets.slice(0, 1)) {
    if (missing[t] > seeds * MISSING_LIMIT) {
      warnings.push(`${size.name}: ${missing[t]}/${seeds} buildings have no ${t} tile. Give it more steps, or lower the weights of the other layers' tiles.`);
    }
  }
  return {
    size: {
      name: size.name,
      grow: size.grow,
      seeds,
      placed,
      missing,
      cells: { min: counts[0] ?? 0, median: counts[placed >> 1] ?? 0, max: counts.at(-1) ?? 0 },
      errors: [...errors],
    },
    warnings,
  };
}
