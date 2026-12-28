/**
 * A village as the game would run it: the beds and the job places, the people, what each item makes and eats per
 * minute, the carriers it needs, and whether it holds. Pure: the rules and the village given as numbers.
 *
 * Rules used (from the engine, same formulas):
 *  - beds: homes.ts homeBeds (houses + growth units + house researches), every home counted `count` times;
 *  - population: all beds are full (population = beds);
 *  - jobs: a workshop or a post wants one person (usualOf = min(1, places)); a relay's carriers are not jobs;
 *  - a workshop batch is `seconds / k` long, with k = fed bonus x grade x home bonus x share of jobs filled
 *    (conf.ts crewFactor(1) = 1: one person); a post makes `perMin` x posts researches x the same factors;
 *  - fuel: `power.fuel.perMin` for each machine (x share of jobs filled); seeds: `planter.perMin` for each nursery;
 *  - food: a fed village eats `mealSize` pieces every `settings.mealSeconds`, mealSize = ceil(pop x hunger x cold)
 *    (needs.ts mealSize; cold = max(1, winterFood x winter) in winter); the food is the research's `effects.fed.item`;
 *  - carriers: carrierRate (chain.ts) with the carry and the speed of the researches bought.
 *
 *  - growing buildings (harvest hall, farm): each kind that works is one part (workCounts), hidden posts, nurseries
 *    and pens included;
 *  - nurseries: `planter.perMin` seeds a minute are used, and the plant gives its harvest (`harvestRuleFor`) once cut;
 *  - seeds: a cut tree leaves `bonus.n` seeds per `gives.n` pieces cut, once its research is bought (`bonus.needs`).
 *
 * Not modelled (the real game does, the model does not): the hand crafts and the hand harvest (the player and the
 * citizens who have no job), the number of plants a nursery has in the ground and whether the posts can cut them
 * (the posts are taken as never short), the seed stock cap (`bonus.most`), the seasons for the plants, the
 * water-wheel and monument bonuses, the tools of the posts (gearFactor), the night, the needs (sleep, warmth) and
 * the weather. The model is a steady-state estimate, not a simulation.
 */
import { carrierRate, rawCost } from "../../../../libs/engine/game/chain.ts";
import { placesOf } from "../../../../libs/engine/game/conf.ts";
import { harvestRuleFor } from "../../../../libs/engine/game/rules.ts";
import { partBuild } from "../../../../libs/engine/game/tableWork.ts";
import { GRADE_SPEED } from "../../../../libs/engine/game/skills.ts";
import type { BuildDef, Rules, Stack } from "../../../../libs/engine/game/types.ts";
import { type GrowUnits, homeBeds } from "./homes.ts";
import { scienceAges } from "./science.ts";

/**
 * The buildings a village has, growing buildings included: a growing building (a harvest hall, a farm) works through
 * its parts. The first unit of a kind that does `gives.work` opens one part of that build; further units add to the same
 * part (growTypes.ts), so each kind with units is one building, times the count of the growing building.
 * A craft table part (slab, hearth) is the workshop its worked table makes by default (tableWork.ts partBuild): the
 * recipe that asks no research, the one a new part makes. The other recipes are not counted (the player ticks them).
 */
export function workCounts(rules: Rules, counts: Record<string, number>, growth: Record<string, GrowUnits[]>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(counts)) {
    if (n <= 0) continue;
    out[id] = (out[id] ?? 0) + n;
    const def = rules.builds.find((b) => b.id === id);
    const kinds = new Set((growth[id] ?? []).filter((u) => u.n > 0).map((u) => u.kind));
    for (const k of kinds) {
      const work = def?.grows?.kinds.find((x) => x.id === k)?.gives?.work;
      if (!work) continue;
      const part = partBuild(rules, id, k, work.build);
      out[part] = (out[part] ?? 0) + n;
    }
  }
  return out;
}

export interface VillageParams {
  /** An id of rules.difficulties: its hunger and winter factors. */
  difficulty: string;
  winter: boolean;
  /** Tiles between a post or a workshop and its reserve (the carriers' way). */
  distance: number;
  /** The researches bought (their ids). */
  unlocks: string[];
  /** The grade of the people at work: 0 apprenti, 1 compagnon, 2 maître (skills.ts GRADE_SPEED). */
  grade: 0 | 1 | 2;
  /** The village eats its meals (needs a research with `effects.fed`). */
  fed: boolean;
  /** The mean extra speed the homes give the people at work (0 = none; at most 0.15 in the game). */
  homeBonus: number;
}

export const DEFAULT_PARAMS: VillageParams = { difficulty: "normal", winter: false, distance: 20, unlocks: [], grade: 0, fed: false, homeBonus: 0 };

/** The village: `counts` (build id -> how many), and the growth units of each growing building. */
export interface VillageInput {
  age: number;
  counts: Record<string, number>;
  growth?: Record<string, GrowUnits[]>;
  params?: Partial<VillageParams>;
  /** Other continuous uses, pieces a minute (the vials a school eats, when the vial chain is kept running). */
  extraPerMin?: Record<string, number>;
}

export interface ItemFlow {
  id: string;
  name: string;
  /** Pieces a minute made by the village. */
  produced: number;
  /** Pieces a minute eaten or used by it. */
  consumed: number;
  net: number;
}

export interface VillageIssue {
  code: "missing_workers" | "surplus_beds" | "item_short" | "no_fed_research" | "no_homes";
  text: string;
}

export interface VillageReport {
  age: number;
  beds: number;
  population: number;
  /** Job places of the workshops and posts (all of them). */
  places: number;
  /** People wanted at the jobs (one each). */
  wanted: number;
  /** Jobs without a person: wanted - population (0 when the beds are enough). */
  missingWorkers: number;
  /** Beds without a job: population - wanted (0 when there are more jobs than beds). */
  surplusBeds: number;
  /** Share of the jobs with a person, 0..1: it scales the workshops and the posts. */
  filled: number;
  food: { item: string | null; perMin: number; mealSize: number };
  flows: ItemFlow[];
  carriers: number;
  carriedPerMin: number;
  /** True when no item is eaten faster than it is made and every job has a person. */
  stable: boolean;
  issues: VillageIssue[];
}

const outsOf = (b: { workshop?: { out: unknown } }): Stack[] => {
  const out = b.workshop?.out;
  return Array.isArray(out) ? (out as Stack[]) : out ? [out as Stack] : [];
};

/** The research with the best `effects.fed` among those bought. */
export function fedUnlock(rules: Rules, unlocks: string[]) {
  let best: { item: string; bonus: number; slow?: number } | null = null;
  for (const id of unlocks) {
    const f = rules.unlocks.find((u) => u.id === id)?.effects.fed;
    if (f && (!best || f.bonus > best.bonus)) best = f;
  }
  return best;
}

/** Runs the village: beds, jobs, flows per minute, carriers, stable. */
export function village(rules: Rules, input: VillageInput): VillageReport {
  const p: VillageParams = { ...DEFAULT_PARAMS, ...input.params };
  const diff = rules.difficulties?.find((d) => d.id === p.difficulty) ?? { hunger: 1, winter: 1 };
  const effects = p.unlocks.map((id) => rules.unlocks.find((u) => u.id === id)?.effects).filter((e) => !!e);
  const sum = (f: (e: NonNullable<(typeof effects)[number]>) => number | undefined) => effects.reduce((t, e) => t + (f(e) ?? 0), 0);
  const issues: VillageIssue[] = [];

  // beds: every home, its growth units and the house researches
  let beds = 0;
  for (const [id, count] of Object.entries(input.counts)) {
    if (count > 0) beds += homeBeds(rules, id, input.growth?.[id] ?? [], p.unlocks) * count;
  }
  const population = beds;

  // jobs: the production buildings, one person each (usualOf = min(1, places))
  const built = Object.entries(workCounts(rules, input.counts, input.growth ?? {})).filter(([, n]) => n > 0).map(([id, n]) => ({ def: rules.builds.find((b) => b.id === id), n })).filter((x) => !!x.def);
  const work = built.filter((x) => !!x.def!.workshop || !!x.def!.extractor);
  const places = work.reduce((t, x) => t + placesOf(x.def!) * x.n, 0);
  const wanted = work.reduce((t, x) => t + Math.min(1, placesOf(x.def!)) * x.n, 0);
  const missingWorkers = Math.max(0, wanted - population);
  const surplusBeds = Math.max(0, population - wanted);
  const filled = wanted ? Math.min(1, population / wanted) : 1;
  if (missingWorkers > 0) issues.push({ code: "missing_workers", text: `${round(missingWorkers)} jobs have no person: not enough beds.` });
  if (surplusBeds > 0) issues.push({ code: "surplus_beds", text: `${round(surplusBeds)} beds have no job.` });
  if (!population) issues.push({ code: "no_homes", text: "No bed: nobody lives here." });

  // food of a fed village
  const fed = p.fed ? fedUnlock(rules, p.unlocks) : null;
  const cold = p.winter ? Math.max(1, (rules.settings.winterFood ?? 1.5) * diff.winter) : 1;
  const mealSize = p.fed && fed ? Math.ceil(population * diff.hunger * cold) : 0;
  const food = { item: fed && p.fed ? fed.item : null, perMin: mealSize * 60 / rules.settings.mealSeconds, mealSize };
  if (p.fed && !fed) issues.push({ code: "no_fed_research", text: "The village is fed, but no research feeds it: no food is counted." });

  // flows per minute
  const fedMult = p.fed && fed ? 1 + fed.bonus : 1;
  const gradeMult = GRADE_SPEED[p.grade] * (1 + p.homeBonus);
  const postsMult = 1 + sum((e) => e.posts);
  const prod = new Map<string, number>(), cons = new Map<string, number>();
  const add = (m: Map<string, number>, id: string, v: number) => m.set(id, (m.get(id) ?? 0) + v);
  const cut = new Map<string, number>(); // pieces a minute cut by the posts, wild or planted before
  const planters: { def: BuildDef; n: number }[] = [];
  for (const { def, n } of built) {
    if (!def) continue;
    const k = fedMult * gradeMult * filled;
    if (def.workshop) {
      const per = (x: Stack) => x.n * 60 * k / def.workshop!.seconds * n;
      for (const o of outsOf(def)) add(prod, o.id, per(o));
      for (const s of def.workshop.in ?? []) add(cons, s.id, per(s));
    }
    if (def.extractor) {
      add(prod, def.extractor.item, def.extractor.perMin * postsMult * k * n);
      add(cut, def.extractor.item, def.extractor.perMin * postsMult * k * n);
    }
    // a nursery works while the village has people (no job): it plants `perMin` seeds a minute, whatever the workers
    if (def.planter) planters.push({ def, n });
    if (def.power?.fuel) add(cons, def.power.fuel.item, def.power.fuel.perMin * n * filled);
  }
  // nurseries: the seed goes in the ground, the plant grows and a post cuts it (its yield is what the harvest gives)
  for (const { def, n } of planters) add(cons, def.planter!.item, def.planter!.perMin * n);
  // seeds from cut trees: a cut that leaves a seed (`bonus`, once its research is bought), one per tree cut
  for (const h of rules.harvest) {
    if (!h.gives || !h.bonus || !p.unlocks.includes(h.bonus.needs)) continue;
    const pieces = cut.get(h.gives.id) ?? 0;
    add(prod, h.bonus.id, (pieces / h.gives.n) * h.bonus.n);
  }
  // a nursery plants only what seeds it gets: the plants it yields are scaled by the seeds made / the seeds used
  for (const { def, n } of planters) {
    const pl = def.planter!;
    const have = prod.get(pl.item) ?? 0, need = cons.get(pl.item) ?? 0;
    const share = need > 0 ? Math.min(1, have / need) : 1;
    const rule = harvestRuleFor(rules, pl.sheet, pl.label);
    if (rule?.gives) add(prod, rule.gives.id, pl.perMin * rule.gives.n * n * share);
  }
  if (food.item) add(cons, food.item, food.perMin);
  for (const [id, v] of Object.entries(input.extraPerMin ?? {})) add(cons, id, v);

  const ids = new Set([...prod.keys(), ...cons.keys()]);
  const flows: ItemFlow[] = [...ids].sort().map((id) => {
    const produced = prod.get(id) ?? 0, consumed = cons.get(id) ?? 0;
    return { id, name: rules.items.find((i) => i.id === id)?.name ?? id, produced: round(produced), consumed: round(consumed), net: round(produced - consumed) };
  });
  for (const f of flows) if (f.consumed > 0 && f.net < 0) issues.push({ code: "item_short", text: `${f.name}: ${f.consumed} a minute used, ${f.produced} made.` });

  // carriers: every piece made and used moves once, at the distance of the reserve
  const carry = Math.max(rules.settings.carry, sum((e) => e.carry));
  const speed = rules.settings.citizenSpeed * (1 + sum((e) => e.walk));
  const carriedPerMin = [...prod.values()].reduce((t, v) => t + v, 0) + [...cons.values()].reduce((t, v) => t + v, 0);
  const perCarrier = carrierRate(carry, speed, rules.settings.dropSeconds, p.distance);
  const carriers = carriedPerMin > 0 ? Math.ceil(carriedPerMin / perCarrier) : 0;

  const stable = missingWorkers === 0 && flows.every((f) => f.consumed === 0 || f.net >= -1e-9);
  return { age: input.age, beds, population, places, wanted, missingWorkers, surplusBeds, filled, food, flows, carriers, carriedPerMin: round(carriedPerMin), stable, issues };
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * A village of one of each production building available by `age` (workshop, post, nursery; not the table parts),
 * with the homes that give the jobs their beds: the cheapest per house (raw pieces per house), added until the beds
 * reach the places.
 */
export function defaultVillage(rules: Rules, age: number): { counts: Record<string, number>; growth: Record<string, GrowUnits[]> } {
  const counts: Record<string, number> = {};
  const growth: Record<string, GrowUnits[]> = {};
  for (const b of rules.builds) {
    if (b.tableOf || b.hidden || b.age > age) continue;
    if (b.workshop || b.extractor || b.planter) counts[b.id] = 1;
    // a growing building that works (a harvest hall, a farm): one unit of each kind that does work (its parts: workCounts)
    const works = b.grows?.kinds.filter((k) => k.gives?.work) ?? [];
    if (works.length) {
      counts[b.id] = 1;
      growth[b.id] = works.map((k) => ({ kind: k.id, n: 1 }));
    }
  }
  // the places of the workplaces it has (the same count as village(): workshops and posts, parts included)
  let places = 0;
  for (const [id, n] of Object.entries(workCounts(rules, counts, growth))) {
    const d = rules.builds.find((b) => b.id === id);
    if (d && (d.workshop || d.extractor)) places += placesOf(d) * n;
  }
  const homes = rules.builds
    .filter((b) => !b.tableOf && !b.hidden && (b.houses ?? 0) > 0 && b.age <= age)
    .map((b) => ({ id: b.id, houses: b.houses!, perHouse: rawCost(rules, b.cost).reduce((t, s) => t + s.n, 0) / b.houses! }))
    .sort((a, b) => a.perHouse - b.perHouse);
  let beds = 0;
  while (beds < places && homes.length) {
    const h = homes[0];
    counts[h.id] = (counts[h.id] ?? 0) + 1;
    beds += h.houses;
  }
  return { counts, growth };
}

/** A craft table part counts only when it is the default recipe of its part (tableWork.ts): the others are ticked by the player. */
export const isCountedBuild = (rules: Rules, b: BuildDef): boolean => {
  if (!b.tableOf) return true;
  const head = b.id.slice(0, b.id.indexOf("~") + 1);
  return rules.builds.find((x) => x.tableOf === b.tableOf && x.id.startsWith(head)) === b;
};

/** The buildings that make `item` at this age, best rate first (a post or a workshop, one building at base). */
export function producersOf(rules: Rules, item: string, age: number): { id: string; name: string; rate: number }[] {
  const out: { id: string; name: string; rate: number }[] = [];
  for (const b of rules.builds) {
    if (b.age > age || !isCountedBuild(rules, b)) continue;
    if (b.extractor?.item === item) out.push({ id: b.id, name: b.name, rate: b.extractor.perMin });
    const o = b.workshop ? outsOf(b).find((x) => x.id === item) : undefined;
    if (b.workshop && o && b.workshop.seconds > 0) out.push({ id: b.id, name: b.name, rate: (o.n * 60) / b.workshop.seconds });
  }
  return out.sort((a, b) => b.rate - a.rate);
}

/** The vials a minute each colour takes when the age's research is taught at the pace of one school (science.ts). */
export function vialRates(rules: Rules, age: number): Record<string, number> {
  const s = scienceAges(rules).find((x) => x.age === age);
  const out: Record<string, number> = {};
  if (!s || !s.teachMin) return out;
  for (const v of s.vials) out[v.id] = v.needed / s.teachMin;
  return out;
}

export interface BalancePlan {
  age: number;
  counts: Record<string, number>;
  growth: Record<string, GrowUnits[]>;
  /** Vials a minute the age's colour chain keeps making, for the teaching pace. */
  vialsPerMin: Record<string, number>;
  /** The buildings added on top of one of each, by item they make. */
  added: { build: string; name: string; item: string; count: number }[];
  /** Items still short with no building that makes them at this age. */
  unresolved: { item: string; name: string; deficit: number; byHand: boolean }[];
  /** Jobs wanted (one person each), people (beds), homes added. */
  workers: number;
  beds: number;
  homesAdded: number;
  missingWorkers: number;
  surplusBeds: number;
  converged: boolean;
  report: VillageReport;
}

/**
 * How many of each producer covers all the continuous consumption of the age: one of each production building (the
 * defaultVillage), then the age's vial chain kept running, then one more building at a time for the item most short,
 * then the cheapest home for each job still without a person. Stops when every item is made and every job has a person,
 * or when an item has no maker (unresolved). Steady-state, same formulas as village().
 */
export function balanceVillage(rules: Rules, age: number, params: Partial<VillageParams> = {}): BalancePlan {
  const base = defaultVillage(rules, age);
  const counts = { ...base.counts }, growth = { ...base.growth };
  const vialsPerMin = vialRates(rules, age);
  const added = new Map<string, { build: string; name: string; item: string; count: number }>();
  const unresolved = new Map<string, { item: string; name: string; deficit: number; byHand: boolean }>();
  const run = () => village(rules, { age, counts, growth, params, extraPerMin: vialsPerMin });
  const homes = rules.builds
    .filter((b) => !b.tableOf && !b.hidden && (b.houses ?? 0) > 0 && b.age <= age)
    .map((b) => ({ id: b.id, name: b.name, houses: b.houses!, perHouse: rawCost(rules, b.cost).reduce((t, s) => t + s.n, 0) / b.houses! }))
    .sort((a, b) => a.perHouse - b.perHouse);
  let report = run();
  let homesAdded = 0;
  for (let round = 0; round < 2000; round++) {
    const short = report.flows.filter((f) => f.consumed > 0 && f.net < -1e-9 && !unresolved.has(f.id)).sort((a, b) => a.net - b.net);
    if (short.length) {
      const f = short[0];
      const best = producersOf(rules, f.id, age)[0];
      if (!best) {
        const byHand = rules.recipes.some((r) => r.out?.id === f.id && r.at === "hand");
        unresolved.set(f.id, { item: f.id, name: f.name, deficit: round1(-f.net), byHand });
        continue;
      }
      counts[best.id] = (counts[best.id] ?? 0) + 1;
      const row = added.get(best.id) ?? { build: best.id, name: best.name, item: f.id, count: 0 };
      row.count++;
      added.set(best.id, row);
    } else if (report.missingWorkers > 0 && homes.length) {
      const h = homes[0];
      counts[h.id] = (counts[h.id] ?? 0) + 1;
      homesAdded++;
    } else break;
    report = run();
  }
  const converged = !report.flows.some((f) => f.consumed > 0 && f.net < -1e-9) && report.missingWorkers === 0;
  return {
    age,
    counts,
    growth,
    vialsPerMin,
    added: [...added.values()],
    unresolved: [...unresolved.values()],
    workers: report.wanted,
    beds: report.beds,
    homesAdded,
    missingWorkers: report.missingWorkers,
    surplusBeds: report.surplusBeds,
    converged,
    report,
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;
