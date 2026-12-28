/**
 * The homes: how many beds each building gives (its `houses`, the beds of the growth units, the house researches),
 * what it costs per bed, and the beds of one of each home against the job places of one of each workplace, per age.
 * Pure: only the rules. Reuses growing.ts (growCost), conf.ts (placesOf), rawCost.
 *
 * Max growth: the units are added one by one, the kind with the most beds the game still allows (growing.ts growRoom:
 * tiers, ratios, yards), with every research done (an upper bound for the village that has them all).
 */
import { placesOf } from "../../../../libs/engine/game/conf.ts";
import { growCost, growRoom } from "../../../../libs/engine/game/growing.ts";
import { rawCost } from "../../../../libs/engine/game/chain.ts";
import type { GrowsDef } from "../../../../libs/engine/game/growTypes.ts";
import type { BuildDef, Rules, Stack } from "../../../../libs/engine/game/types.ts";

export interface GrowUnits {
  kind: string;
  n: number;
}

/**
 * The units of a growing building at its max: one unit at a time, the kind with the most beds that growRoom
 * (growing.ts: the tiers, the ratios, the yards, the researches in `unlocks`) still allows; a kind without beds when none
 * with beds is allowed (it opens the next tier). Stops at `g.max` units, or when nothing is allowed. A greedy order: the
 * game lets the player choose any order, so this is one reachable maximum, not the best one.
 */
export function maxUnits(rules: Rules, g: GrowsDef, unlocks: string[] = rules.unlocks.map((u) => u.id)): GrowUnits[] {
  const units: GrowUnits[] = [];
  let total = 0;
  while (total < g.max) {
    const beds = (kind: string) => g.kinds.find((k) => k.id === kind)?.gives?.beds ?? 0;
    const allowed = growRoom(g, [], units, unlocks).next;
    if (!allowed.length) break;
    // the best kind of beds; without one allowed, a unit of another kind opens the next tier (the sizes need them)
    const pick = allowed.filter((k) => beds(k) > 0).sort((x, y) => beds(y) - beds(x))[0] ?? allowed[0];
    const last = units.at(-1);
    if (last?.kind === pick) last.n++;
    else units.push({ kind: pick, n: 1 });
    total++;
  }
  return units;
}

const housesOf = (def: BuildDef | undefined) => (def?.tableOf ? 0 : def?.houses ?? 0);

/**
 * Beds of one home with its growth units (`units`, default none) and the researches bought (`unlocks`).
 * The same rule as walking.ts bedsOf, without the state: houses + growth beds + every `houses` research.
 */
export function homeBeds(rules: Rules, build: string, units: GrowUnits[] = [], unlocks: string[] = []): number {
  const def = rules.builds.find((b) => b.id === build);
  const houses = housesOf(def);
  if (!houses) return 0;
  const g = def?.grows;
  const grown = g ? units.reduce((t, u) => t + (g.kinds.find((k) => k.id === u.kind)?.gives?.beds ?? 0) * u.n, 0) : 0;
  const more = unlocks.reduce((t, id) => t + (rules.unlocks.find((u) => u.id === id)?.effects.houses ?? 0), 0);
  return houses + grown + more;
}

export interface HomeRow {
  id: string;
  name: string;
  age: number;
  /** Base beds (`houses`). */
  houses: number;
  /** Units of the growth at max, and the beds they give. */
  growUnits: GrowUnits[];
  bedsAtMax: number;
  /** The raw resources of the building and of its growth at max. */
  raw: Stack[];
  rawTotal: number;
  /** Raw pieces per bed at max. */
  costPerBed: number;
  /** A piece of a growing home (hidden in the menu): it is part of the home that grows it. */
  piece: boolean;
  /** "cheap" / "dear" when the cost per bed is under half, or over twice, the median of the homes of the same age. */
  outlier: "cheap" | "dear" | null;
}

export function homeRows(rules: Rules): HomeRow[] {
  const homes = rules.builds.filter((b) => housesOf(b) > 0);
  const rows: HomeRow[] = homes.map((b) => {
    const growUnits = b.grows ? maxUnits(rules, b.grows) : [];
    const growCosts = b.grows ? growCost(b.grows, growUnits) : [];
    const raw = rawCost(rules, [...b.cost, ...growCosts]);
    const bedsAtMax = homeBeds(rules, b.id, growUnits);
    const rawTotal = raw.reduce((t, s) => t + s.n, 0);
    return { id: b.id, name: b.name, age: b.age, houses: housesOf(b), growUnits, bedsAtMax, raw, rawTotal, costPerBed: bedsAtMax ? rawTotal / bedsAtMax : 0, piece: !!b.hidden, outlier: null };
  });
  for (const row of rows) {
    const same = rows.filter((r) => r.age === row.age && r.costPerBed > 0).map((r) => r.costPerBed).sort((a, b) => a - b);
    if (!same.length || row.costPerBed === 0) continue;
    const median = same[Math.floor(same.length / 2)];
    if (row.costPerBed > 2 * median) row.outlier = "dear";
    else if (row.costPerBed < median / 2) row.outlier = "cheap";
  }
  return rows;
}

export interface AgeBeds {
  age: number;
  /** Homes and workplaces available at this age (one of each). */
  homes: number;
  beds: number;
  workplaces: number;
  places: number;
  /** beds - places: beds without a job (negative: jobs without beds). */
  excess: number;
}

/** Per age: beds of one of each home (at max) against the job places of one of each workplace (workshop, post). */
export function bedsByAge(rules: Rules): AgeBeds[] {
  // the pieces of a growing home are not one more home: the one-of-each counts the homes of the menu
  const rows = homeRows(rules).filter((r) => !r.piece);
  const works = rules.builds.filter((b) => !b.tableOf && !b.hidden && (b.workshop || b.extractor));
  return rules.ages.map((a) => {
    const hs = rows.filter((r) => r.age <= a.id);
    const ws = works.filter((b) => b.age <= a.id);
    const beds = hs.reduce((t, r) => t + r.bedsAtMax, 0);
    const places = ws.reduce((t, b) => t + placesOf(b), 0);
    return { age: a.id, homes: hs.length, beds, workplaces: ws.length, places, excess: beds - places };
  });
}
