/**
 * Link test: generates the config on a few seeds, then again with each
 * enabled link switched off, and compares. A link whose removal leaves far
 * fewer unresolved cells, without shrinking the building or dropping a
 * layer, is reported as a cause of errors.
 *
 * Pure logic: no DOM access. Async only to let the page breathe between runs.
 */
import type { BuildingConfig } from "../types.ts";
import { layerOf } from "../config/labels.ts";
import { tileLayer } from "../config/model.ts";
import { EMPTY_LAYER } from "../config/layerGraph.ts";
import { type GenerateOptions, generateLayout } from "./generator.ts";

export type Link = [string, string];

/** Sums over the sampled seeds. */
export interface SampleStats {
  /** Seeds that ended with unresolved cells (or failed to start). */
  failedSeeds: number;
  unresolved: number;
  /** Placed tiles outside the empty layer X. */
  building: number;
  /** Placed tiles per layer. */
  layers: Record<string, number>;
}

export type LinkVerdict =
  /** Removing it fixes most unresolved cells and keeps the building. */
  | "cause"
  /** Removing it also fixes errors, but the building shrinks or loses a layer. */
  | "needed"
  /** No clear effect. */
  | "neutral";

export interface LinkTestRow {
  link: Link;
  without: SampleStats;
  verdict: LinkVerdict;
  /** Why it is "needed": the building or the layer that shrinks. */
  note?: string;
}

export interface LinkTestReport {
  seeds: number;
  base: SampleStats;
  /** One row per enabled link, causes first. */
  rows: LinkTestRow[];
}

export interface LinkTestOptions {
  /** Seeds 1..seeds (default 12). */
  seeds?: number;
  /** Generation options, without the seed (default: start at 0,0, nothing blocked). */
  generate?: Omit<GenerateOptions, "seed">;
  /** Called after each config run: done / total runs. */
  onProgress?: (done: number, total: number) => void;
  /** Return true to stop early (the report is then null). */
  cancelled?: () => boolean;
}

/** Removing the link must cut unresolved cells at least by this ratio... */
export const CAUSE_RATIO = 0.5;
/** ...keep this share of the building... */
export const KEEP_BUILDING = 0.75;
/** ...and this share of every layer. */
export const KEEP_LAYER = 0.5;

const DEFAULT_GENERATE: Omit<GenerateOptions, "seed"> = {
  isBlocked: () => false,
  start: { x: 0, y: 0 },
  startTile: null,
};

/** Generates seeds 1..n and sums the results. */
export function sampleConfig(
  cfg: BuildingConfig,
  seeds: number,
  generate: Omit<GenerateOptions, "seed"> = DEFAULT_GENERATE,
): SampleStats {
  const s: SampleStats = { failedSeeds: 0, unresolved: 0, building: 0, layers: {} };
  for (let seed = 1; seed <= seeds; seed++) {
    const r = generateLayout(cfg, { ...generate, seed });
    if (!r.ok) {
      s.failedSeeds++;
      continue;
    }
    if (r.totals.unresolved) s.failedSeeds++;
    s.unresolved += r.totals.unresolved;
    for (const c of r.cells.values()) {
      if (!c.configured || !c.conf?.t || c.cleaned || c.blocked) continue;
      const layer = tileLayer(c.conf.t);
      s.layers[layer] = (s.layers[layer] ?? 0) + 1;
      if (layer !== EMPTY_LAYER) s.building++;
    }
  }
  return s;
}

/** The config with one enabled link moved to the disabled list. */
export function withoutLink(cfg: BuildingConfig, index: number): BuildingConfig {
  const copy: BuildingConfig = structuredClone(cfg);
  const [link] = copy.faceLinks.splice(index, 1);
  copy.disabledFaceLinks = [...(copy.disabledFaceLinks ?? []), link];
  return copy;
}

/** Verdict on a link from the runs with and without it. */
export function judge(base: SampleStats, without: SampleStats): { verdict: LinkVerdict; note?: string } {
  if (base.unresolved === 0 || without.unresolved > base.unresolved * CAUSE_RATIO) return { verdict: "neutral" };
  if (without.building < base.building * KEEP_BUILDING) {
    return { verdict: "needed", note: `building ${base.building} → ${without.building} tiles` };
  }
  for (const [layer, n] of Object.entries(base.layers)) {
    if (layer === EMPTY_LAYER) continue;
    const left = without.layers[layer] ?? 0;
    if (left < n * KEEP_LAYER) return { verdict: "needed", note: `layer ${layer} ${n} → ${left} tiles` };
  }
  return { verdict: "cause" };
}

const ORDER: Record<LinkVerdict, number> = { cause: 0, needed: 1, neutral: 2 };

/**
 * Runs the test: the config as is, then once per enabled link. The config
 * is not modified. Inner links of a layer are tested too.
 */
export async function testLinks(cfg: BuildingConfig, opts: LinkTestOptions = {}): Promise<LinkTestReport | null> {
  const seeds = opts.seeds ?? 12;
  const generate = opts.generate ?? DEFAULT_GENERATE;
  const total = cfg.faceLinks.length + 1;
  const pause = () => new Promise<void>((r) => setTimeout(r, 0));

  const base = sampleConfig(cfg, seeds, generate);
  opts.onProgress?.(1, total);
  const rows: LinkTestRow[] = [];
  for (let i = 0; i < cfg.faceLinks.length; i++) {
    await pause();
    if (opts.cancelled?.()) return null;
    const without = sampleConfig(withoutLink(cfg, i), seeds, generate);
    rows.push({ link: [...cfg.faceLinks[i]] as Link, without, ...judge(base, without) });
    opts.onProgress?.(i + 2, total);
  }
  rows.sort((a, b) => ORDER[a.verdict] - ORDER[b.verdict] || a.without.unresolved - b.without.unresolved);
  return { seeds, base, rows };
}

/** "F_in ↔ 0_all", for messages. */
export const linkName = ([a, b]: Link): string => `${a} ↔ ${b}`;

/** True when the link joins two different layers. */
export const isCrossLayer = ([a, b]: Link): boolean => layerOf(a) !== layerOf(b);
