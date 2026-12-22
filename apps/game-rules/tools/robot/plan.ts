/**
 * What the robot must build and research in one age, worked out from the rules alone: the monument,
 * the researches of the age, then everything they ask, back to the raw resources.
 */
import { launchNeeds } from "../../../../libs/engine/game/ending.ts";
import type { BuildDef, Recipe, Rules, Stack, UnlockDef } from "../../../../libs/engine/game/types.ts";

/** Minutes in which the robot wants the whole bill of an age to be made (it sizes the workshops). */
const MINUTES = 12;
const MOST = 5;

export interface Plan {
  age: number;
  monument: BuildDef;
  /** How many of each building, in the order they should go up. */
  builds: Map<string, number>;
  unlocks: UnlockDef[];
  /** Pieces the whole age asks, by item. */
  demand: Map<string, number>;
}

export const outs = (b: BuildDef, item: string) => b.extractor?.item === item ? b.extractor.perMin : b.workshop?.out.some((o) => o.id === item) ? b.workshop.out.find((o) => o.id === item)!.n * 60 / b.workshop.seconds : 0;

/** The building that makes `item` fastest among those of the ages reached. */
export const makerOf = (rules: Rules, item: string, age: number): BuildDef | undefined =>
  rules.builds.filter((b) => b.age <= age && outs(b, item) > 0).sort((a, b) => outs(b, item) - outs(a, item))[0];

export const recipeFor = (rules: Rules, item: string, age: number): Recipe | undefined =>
  rules.recipes.find((r) => r.out.id === item && (r.at === "hand" || rules.builds.some((b) => b.id === r.at && b.age <= age)));

const gateOf = (rules: Rules, b: BuildDef): UnlockDef | undefined =>
  rules.unlocks.find((u) => u.effects.builds?.includes(b.id)) ?? rules.unlocks.find((u) => !!b.extractor && !!u.effects.ores?.includes(b.extractor.item));

/** The thing a nursery gives back when its wild plant never does (trees), else undefined. */
export function plantsWhat(rules: Rules, b: BuildDef): string | undefined {
  const rule = b.planter && rules.harvest.find((h) => h.sheet === b.planter!.sheet && h.wild === null && h.gives);
  return rule ? rule.gives!.id : undefined;
}

/** The first age at which a research can be paid and started. */
export function unlockAge(rules: Rules, u: UnlockDef, seen = new Set<string>()): number {
  if (seen.has(u.id)) return u.age ?? 1;
  seen.add(u.id);
  const item = (id: string, depth: number): number => {
    if (depth > 8) return 9;
    if (rules.harvest.some((h) => h.gives?.id === id && !rules.unlocks.some((x) => x.effects.ores?.includes(id)))) return 1;
    const ages = [
      ...rules.builds.filter((b) => outs(b, id) > 0).map((b) => Math.max(b.age, ...(b.workshop?.in.map((s) => item(s.id, depth + 1)) ?? []))),
      ...rules.recipes.filter((r) => r.out.id === id).map((r) => Math.max(rules.builds.find((b) => b.id === r.at)?.age ?? 1, ...r.in.map((s) => item(s.id, depth + 1)))),
    ];
    return ages.length ? Math.min(...ages) : 1;
  };
  return Math.max(u.age ?? 1, ...u.cost.map((s) => item(s.id, 0)), ...(u.needs ?? []).map((n) => unlockAge(rules, rules.unlocks.find((x) => x.id === n)!, seen)));
}

export function planFor(rules: Rules, age: number, done: string[]): Plan {
  const monument = rules.builds.find((b) => b.ageUp === age + 1) ?? rules.builds.find((b) => b.role === "launchpad")!;
  const demand = new Map<string, number>(), wanted: BuildDef[] = [], unlocks: UnlockDef[] = [];
  const add = (id: string, n: number, depth = 0) => {
    demand.set(id, (demand.get(id) ?? 0) + n);
    if (depth > 8) return;
    const b = makerOf(rules, id, age);
    if (b) {
      build(b);
      const made = b.workshop?.out.find((o) => o.id === id)?.n ?? 1;
      for (const s of b.workshop?.in ?? []) add(s.id, s.n * n / made, depth + 1);
      if (b.power?.fuel) add(b.power.fuel.item, n / 4, depth + 1);
      return;
    }
    const r = recipeFor(rules, id, age);
    if (!r) return;
    const at = rules.builds.find((x) => x.id === r.at);
    if (at) build(at);
    for (const s of r.in) add(s.id, s.n * n / r.out.n, depth + 1);
  };
  const need = (u: UnlockDef) => {
    if (unlocks.includes(u) || done.includes(u.id) || u.auto) return;
    for (const n of u.needs ?? []) need(rules.unlocks.find((x) => x.id === n)!);
    unlocks.push(u);
    for (const s of u.cost) add(s.id, s.n);
  };
  const seen = new Set<string>();
  const build = (b: BuildDef) => {
    if (seen.has(b.id)) return;
    seen.add(b.id);
    const gate = gateOf(rules, b);
    if (gate) need(gate);
    for (const s of b.cost) add(s.id, s.n);
    if (b.power?.needs) {
      const gen = rules.builds.filter((g) => g.age <= age && g.power?.gives && g.power.grid === b.power!.grid && !g.power.sun)[0];
      if (gen) build(gen);
      const pole = rules.builds.find((p) => p.pole && p.age <= age);
      if (b.power.grid === "electric" && pole) build(pole);
    }
    wanted.push(b);
  };
  build(monument);
  // of the others, only those that make the people faster (a good player leaves the rest)
  for (const u of rules.unlocks) if (unlockAge(rules, u) <= age && (u.effects.carry || u.effects.posts || u.effects.walk || u.effects.bag)) need(u);
  // trees cut wild hardly come back: a good player plants some
  for (const n of rules.builds) if (n.age <= age && plantsWhat(rules, n) && wanted.some((w) => w.extractor?.item === plantsWhat(rules, n))) build(n);
  if (monument.role === "launchpad") for (const s of launchNeeds(rules)) add(s.id, s.n);
  // the camp itself: fire, beds, reserves, carriers, a table, a school
  for (const role of ["fire", "table"]) for (const b of rules.builds.filter((x) => x.role === role && x.age <= age)) build(b);
  const best = (role: string) => rules.builds.filter((b) => b.role === role && b.age <= age && (!gateOf(rules, b) || done.includes(gateOf(rules, b)!.id))).at(-1);
  const count = new Map<string, number>();
  let workshops = 0, jobs = 0;
  for (const b of wanted) {
    if (b === monument) continue;
    let n = 1;
    const made = b.extractor?.item ?? b.workshop?.out[0].id;
    if (made) n = Math.max(1, Math.min(MOST, Math.ceil((demand.get(made) ?? 0) / MINUTES / outs(b, made))));
    count.set(b.id, b.planter ? 2 : n);
    if (b.workshop) workshops += n;
    if (b.workshop || b.extractor) jobs += n;
  }
  const relay = best("relay"), school = best("school"), depot = best("depot")!, house = best("home") ?? best("house")!;
  const builds = new Map<string, number>();
  const camp = (b: BuildDef | undefined, n: number) => {
    if (!b) return;
    for (const s of b.cost) add(s.id, s.n * n);
    builds.set(b.id, n);
  };
  camp(depot, Math.max(1, Math.ceil(demand.size * 60 / (depot.capacity ?? 60))));
  if (relay && workshops) {
    const n = Math.min(8, Math.ceil(workshops / 3));
    jobs += n * (relay.places ?? relay.porters ?? 1);
    camp(relay, n);
  }
  if (school && unlocks.length) {
    camp(school, 1);
    jobs++;
  }
  camp(house, Math.ceil((jobs + 3) / Math.max(1, house.houses ?? 2)));
  // the producers, the raw ones first
  for (const b of wanted) if (b !== monument && !builds.has(b.id)) builds.set(b.id, count.get(b.id)!);
  return { age, monument, builds, unlocks, demand };
}

/** The cost of one `def`, only its first stage for a monument, times the difficulty. */
export const firstCost = (def: BuildDef, factor: number): Stack[] =>
  (def.stages?.length ? def.stages[0].cost : def.cost).map((s) => ({ id: s.id, n: Math.ceil(s.n * factor) }));
