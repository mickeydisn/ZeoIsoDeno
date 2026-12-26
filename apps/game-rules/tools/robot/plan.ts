/**
 * What the robot still has to make in this age, worked out from the rules and from what the camp
 * holds: the researches, the monument, the workshops that lack, back to the raw resources; and how
 * many minutes of work that is for each kind of building.
 */
import { rankGoods, rankStudies } from "./city.ts";
import { difficultyOf } from "../../../../libs/engine/game/difficulty.ts";
import { growMissing } from "../../../../libs/engine/game/growing.ts";
import { launchMissing } from "../../../../libs/engine/game/ending.ts";
import { availableBuilds } from "../../../../libs/engine/game/state.ts";
import { postsFactor } from "../../../../libs/engine/game/walking.ts";
import type { BuildDef, Stack, UnlockDef } from "../../../../libs/engine/game/types.ts";
import { KIT } from "./colony.ts";
import type { Player } from "./player.ts";

export interface Bill {
  monument: BuildDef;
  /** Pieces still to make or to pick, by item (what the camp holds is taken off). */
  need: Map<string, number>;
  /** Minutes of one person at each kind of building. */
  minutes: Map<string, number>;
  /** Makers that do not stand yet. */
  missing: string[];
  /** The researches wanted, in an order that works. */
  unlocks: UnlockDef[];
}

/** Pieces per minute of `item` with one person (only what a building is made for, not its by-products). */
export const outs = (b: BuildDef, item: string) => b.extractor?.item === item ? b.extractor.perMin : b.workshop?.out[0].id === item ? b.workshop.out[0].n * 60 / b.workshop.seconds : 0;

export const WILD = ["meat", "hide"]; // on the hunting ground, not on the map

/** The building that makes `item`: one that may be placed now (a plain one before one with power), else one a research of this age opens. */
export function makerOf(p: Player, item: string, open = new Set(availableBuilds(p.s, p.rules).map((b) => b.id))): { def: BuildDef; gate?: UnlockDef } | null {
  const all = p.rules.builds.filter((b) => outs(b, item) > 0 && (!b.planet || b.planet === p.s.planet));
  const gateOf = (b: BuildDef) => p.rules.unlocks.find((u) => !p.s.unlocks.includes(u.id) && (u.effects.builds?.includes(b.id) || (b.extractor && u.effects.ores?.includes(b.extractor.item))));
  const score = (b: BuildDef) => (p.all(b.id).some((q) => q.built) ? 100 : 0) + (b.power ? -50 : 0) + Math.min(40, outs(b, item));
  const now = all.filter((b) => open.has(b.id) && !gateOf(b)).sort((a, b) => score(b) - score(a))[0];
  if (now) return { def: now };
  for (const b of all.sort((a, b) => a.age - b.age)) {
    const gate = gateOf(b);
    if (gate && b.age <= p.s.age && (gate.age ?? 1) <= p.s.age) return { def: b, gate };
  }
  return null;
}

export function billOf(p: Player, extra: Stack[]): Bill {
  const { rules, s } = p, factor = difficultyOf(s, rules).cost, open = new Set(availableBuilds(s, rules).map((b) => b.id));
  const monument = rules.builds.find((b) => b.ageUp === s.age + 1) ?? rules.builds.find((b) => b.role === "launchpad")!;
  const need = new Map<string, number>(), minutes = new Map<string, number>(), pool = new Map<string, number>();
  const missing: string[] = [], unlocks: UnlockDef[] = [];
  const times = (list: Stack[], f = factor) => list.map((x) => ({ id: x.id, n: Math.max(1, Math.round(x.n * f)) }));

  const add = (id: string, n: number, depth = 0) => {
    const has = pool.get(id) ?? p.have(id) + p.heaped(id), used = Math.min(has, n);
    pool.set(id, has - used);
    n -= used;
    if (n <= 0 || depth > 12) return;
    need.set(id, (need.get(id) ?? 0) + n);
    const recipe = p.recipe(id), maker = makerOf(p, id, open);
    if (maker) {
      const { def, gate } = maker, w = def.workshop;
      if (gate) study(gate);
      const boost = def.extractor ? postsFactor(s, rules) : 1;
      minutes.set(def.id, (minutes.get(def.id) ?? 0) + n / outs(def, id) / boost);
      const wild = def.extractor && !gate && p.land.source(id);
      if (!p.all(def.id).length && !missing.includes(def.id) && !(wild && Math.hypot(wild.x, wild.y) > 30 && n < 60)) {
        missing.push(def.id);
        if (def.power) power(def);
        for (const c of times(def.cost)) add(c.id, c.n, depth + 1);
      }
      for (const c of w?.in ?? []) add(c.id, Math.ceil(c.n * n / w!.out[0].n), depth + 1);
      if (def.power?.needs && def.power.grid === "steam") add("coal", Math.ceil(n / outs(def, id) * def.power.needs), depth + 1);
      if (def.power?.needs && def.power.grid === "electric") add("coal", Math.ceil(n / outs(def, id) * def.power.needs * 0.6), depth + 1);
      return;
    }
    // a by-product (sawdust, ash): the workshop that leaves it must work, even when its main piece is not needed
    const side = !recipe && rules.builds.find((b) => b.workshop?.out.slice(1).some((o) => o.id === id) && open.has(b.id));
    if (side) {
      const w = side.workshop!, batches = n / w.out.find((o) => o.id === id)!.n;
      minutes.set(side.id, (minutes.get(side.id) ?? 0) + batches * w.seconds / 60);
      for (const c of w.in) add(c.id, Math.ceil(batches * c.n), depth + 1);
    }
    if (recipe) for (const c of recipe.in) add(c.id, Math.ceil(n / recipe.out.n) * c.n, depth + 1);
  };
  const power = (def: BuildDef) => {
    const gen = rules.builds.find((g) => g.power?.gives && !g.power.sun && g.power.grid === def.power!.grid);
    if (!gen || p.all(gen.id).length || missing.includes(gen.id)) return;
    missing.unshift(gen.id);
    const gate = rules.unlocks.find((u) => u.effects.builds?.includes(gen.id) && !s.unlocks.includes(u.id));
    if (gate) study(gate);
    for (const c of times(gen.cost)) add(c.id, c.n);
  };
  const study = (u: UnlockDef) => {
    if (u.auto || s.unlocks.includes(u.id) || unlocks.includes(u)) return;
    for (const id of u.needs ?? []) study(rules.unlocks.find((x) => x.id === id)!);
    unlocks.push(u);
    const fed = s.research?.unlock === u.id ? s.research.fed : s.kept?.[u.id] ?? {};
    for (const c of u.cost) add(c.id, c.n - (fed[c.id] ?? 0));
  };

  for (const c of extra) add(c.id, c.n);
  // what a planned site still waits for must be made too, or it never stands
  for (const q of s.placed) if (!q.built && q.build !== monument.id && !p.def(q.build).salvage) for (const c of q.due ?? []) add(c.id, c.n);
  // and what a growing building has ordered
  for (const q of s.placed) for (const c of growMissing(rules, q, q.input)) add(c.id, c.n);
  const gate = rules.unlocks.find((u) => u.effects.builds?.includes(monument.id));
  if (gate) study(gate);
  const site = p.all(monument.id)[0], stages = monument.stages?.map((x) => x.cost) ?? [monument.cost];
  if (!site?.built) for (const cost of site ? [site.due ?? [], ...stages.slice(site.stage ?? 1)] : stages) for (const c of site?.due === cost ? cost : times(cost)) add(c.id, c.n);
  // what makes everybody faster is worth its price; the rest is left for later
  for (const u of rules.unlocks) {
    const e = u.effects, vials = u.cost.reduce((n, c) => n + c.n, 0);
    if (!(e.carry || e.posts || e.bag || e.walk || e.houses || e.bridge) || (u.age ?? 1) > s.age || vials > 30 + 25 * s.age) continue;
    if (u.cost.every((c) => p.recipe(c.id) || makerOf(p, c.id, open)) && (u.needs ?? []).every((n) => s.unlocks.includes(n) || unlocks.some((x) => x.id === n))) study(u);
  }
  // wild trees do not come back: the nurseries keep the wood coming
  for (const id of [...(s.age >= 2 ? ["graines"] : []), ...(need.has("grain") ? ["moisson"] : [])]) study(rules.unlocks.find((u) => u.id === id)!);
  if (s.ended) for (const c of [...KIT, { id: rules.travel!.item, n: rules.travel!.fuel }]) add(c.id, c.n);
  if (monument.role === "launchpad" && !s.ended) for (const c of launchMissing(s, rules)) add(c.id, c.n);
  for (const part of rules.parts ?? []) if (!s.ended && part.age <= s.age && s.found?.[part.id] !== undefined) add(part.fixed, 1);
  for (const u of rankStudies(s, rules)) study(u);
  for (const c of rankGoods(s, rules)) add(c.id, c.n);
  if (s.unlocks.includes("graines") && !p.have("seed_tree")) need.set("seed_tree", 1);
  return { monument, need, minutes, missing, unlocks };
}
