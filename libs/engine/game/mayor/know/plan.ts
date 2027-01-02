/**
 * What the mayor still has to make in this age, worked out from the rules and from what the city
 * holds: the researches, the monuments, the workshops that lack, back to the raw resources; and how
 * many minutes of work that is for each trade (a trade is a piece of a quarter, or a single building).
 */
import { difficultyOf } from "../../day/difficulty.ts";
import { launchMissing } from "../../goals/ending.ts";
import { growMissing } from "../../growing/pay.ts";
import type { BuildDef, ObjectiveDef, Stack, UnlockDef } from "../../types.ts";
import { postsFactor } from "../../research/effects.ts";
import type { Hands } from "../act/hands.ts";
import { chain, gatesOf, gatesOfBuild, studyAge, tradeOf, type Way, waysTo } from "../place/gates.ts";
import { outs } from "../../rules/lookup.ts";
import { growCost, kindOf } from "../../growing/lookup.ts";
import { HABITS, byAge } from "./habits.ts";
import { bedsByAge } from "./ageBeds.ts";
import { ageWorkOf, kindAge, mayWork } from "../../rules/ageBands.ts";
import { familyOf } from "../../rules/family.ts";
import { dwellerOf } from "../../people/dwellers.ts";
import { costOf } from "./ways.ts";

/** What the hold of the rocket takes to another planet: two homes of huts, the quarry, the oven, the flag, food for the first people. */
export const KIT: Stack[] = [["wood", 80], ["stone", 30], ["fiber", 24], ["brick", 20], ["iron_ingot", 20], ["hull", 5], ["ration", 20]].map(([id, n]) => ({ id: String(id), n: Number(n) }));

/** The great works of this age that do not stand; in the last age, the launchpad. */
export function greatWorks(p: Hands): BuildDef[] {
  const all = p.rules.builds.filter((b) => b.ageUp === p.s.age + 1);
  return (all.length ? all : p.rules.builds.filter((b) => b.role === "launchpad")).filter((b) => !p.all(b.id).some((q) => q.built));
}

export interface Bill {
  /** The great works of this age that do not stand, in the order they open. */
  monuments: BuildDef[];
  /** Pieces still to make or to pick, by item (what the city holds is taken off). */
  need: Map<string, number>;
  /** Minutes of one person at each trade. */
  minutes: Map<string, number>;
  /** The recipes wanted from the tables that workers run, by trade: recipe id, pieces. */
  recipes: Map<string, Map<string, number>>;
  /** Trades wanted that do not stand yet, a build of each. */
  missing: Map<string, BuildDef>;
  /** The researches wanted, in an order that works. */
  unlocks: UnlockDef[];
  /** What is asked for as such, before what it is made of: the prices of the researches, the sites, the quests. */
  asks: Lot[];
  /** Cheaper ways that do not stand, worth putting up for what they save. */
  cheaper: BuildDef[];
}

/** One price of the bill: `step`, its turn among what the city goes through; `early`: minutes sooner it is wanted (a workshop stands before it works). */
export interface Lot extends Stack {
  step: number;
  early?: number;
}

export const WILD = ["meat", "hide"]; // on the hunting ground, not on the map

export interface Maker {
  def: BuildDef;
  /** It stands (one at least), or a quarter grows it now. */
  stands: boolean;
  /** The researches still to do before it. */
  gates: UnlockDef[];
  /** The piece of a quarter that is it. */
  way?: Way;
}

const vials = (list: UnlockDef[]) => list.reduce((n, u) => n + u.cost.reduce((k, c) => k + c.n, 0), 0);

/** How a trade can be had in this age, or null. */
export function wayTo(p: Hands, def: BuildDef): { gates: UnlockDef[]; way?: Way } | null {
  if (!def.hidden && !def.tableOf) {
    const gates = gatesOfBuild(p, def);
    return gates && { gates };
  }
  // the ore of a trade may be locked too
  const own = p.rules.unlocks.filter((u) => def.extractor && u.effects.ores?.includes(def.extractor.item));
  // so may the recipe of a table that workers run
  const recipe = def.tableOf && p.rules.recipes.find((r) => def.id.endsWith(`~${r.id}`));
  if (recipe && recipe.needs) own.push(p.rules.unlocks.find((u) => u.id === recipe.needs)!);
  const list = waysTo(p.rules, def).flatMap((way) => {
    const gates = gatesOf(p, way);
    if (!gates || own.some((u) => !chain(p, u.id, gates))) return [];
    return [{ gates, way, has: p.quarters.of(way.grow.id).length > 0 }];
  });
  list.sort((a, b) => vials(a.gates) - vials(b.gates) || Number(b.has) - Number(a.has) || b.way.grow.age - a.way.grow.age);
  return list[0] ?? null;
}

/** The building or the piece that makes `item`: one that stands, else the one the fewest researches open. */
export function makerOf(p: Hands, item: string, trades = new Set(p.s.placed.map((q) => tradeOf(p.def(q.build))))): Maker | null {
  const list: (Maker & { score: number })[] = [];
  for (const b of p.rules.builds) {
    const pace = outs(b, item);
    if (!pace || (b.planet && b.planet !== p.s.planet) || b.age > p.s.age) continue;
    const stands = trades.has(tradeOf(b));
    if (!stands && b.tableOf && list.some((x) => x.def.tableOf)) continue; // the same table in another quarter
    const way = wayTo(p, b);
    if (!way) continue;
    list.push({ def: b, stands, ...way, score: (stands ? 1000 : 0) - 3 * vials(way.gates) - (b.needWater ? 80 : 0) + Math.min(40, pace) - HABITS.know.dear * costOf(p.rules, b, item) });
  }
  return list.sort((a, b) => b.score - a.score)[0] ?? null;
}

/** `extra`: what is wanted now (stacks, beyond what is held); `studies`: researches wanted now; `goals`: the quests of the age. */
export function billOf(p: Hands, extra: Stack[], studies: UnlockDef[] = [], goals: ObjectiveDef[] = []): Bill {
  const { rules, s } = p, factor = difficultyOf(s, rules).cost, trades = new Set(s.placed.map((q) => tradeOf(p.def(q.build))));
  const monuments = greatWorks(p);
  const need = new Map<string, number>(), minutes = new Map<string, number>(), pool = new Map<string, number>(), makers = new Map<string, Maker | null>();
  const missing = new Map<string, BuildDef>(), unlocks: UnlockDef[] = [], recipes = new Map<string, Map<string, number>>();
  const times = (list: Stack[], f = factor) => list.map((x) => ({ id: x.id, n: Math.max(1, Math.round(x.n * f)) }));

  const worked = (def: BuildDef, n: number, pace: number) => {
    const trade = tradeOf(def);
    minutes.set(trade, (minutes.get(trade) ?? 0) + n / pace);
    if (!def.tableOf) return;
    const list = recipes.get(trade) ?? recipes.set(trade, new Map()).get(trade)!, id = def.id.slice(trade.length + 1);
    list.set(id, (list.get(id) ?? 0) + n);
  };
  const asks: Lot[] = [];
  let step = 0;
  const add = (id: string, n: number, depth = 0) => {
    if (!depth && n > 0) asks.push({ id, n, step });
    const has = pool.get(id) ?? p.have(id) + p.heaped(id), used = Math.min(has, n);
    pool.set(id, has - used);
    n -= used;
    if (n <= 0 || depth > 12) return;
    need.set(id, (need.get(id) ?? 0) + n);
    const recipe = p.recipe(id);
    if (!makers.has(id)) makers.set(id, makerOf(p, id, trades));
    let maker: Maker | null = makers.get(id) ?? null;
    // a few of them: by hand
    if (maker && recipe && !maker.stands && (maker.def.tableOf || maker.gates.length || need.get(id)! < HABITS.know.byHand)) maker = null;
    if (maker) {
      const { def, gates, way } = maker, w = def.workshop;
      for (const u of gates) study(u);
      lodge(way, depth);
      worked(def, n, outs(def, id) * (def.extractor ? postsFactor(s, rules) : 1));
      const wild = def.extractor && !gates.length && !WILD.includes(id) && p.land.source(id);
      if (!maker.stands && !missing.has(tradeOf(def)) && !(wild && p.land.isOutpost(wild) && n < 60)) {
        missing.set(tradeOf(def), def);
        for (const c of way ? growCost(way.grow.grows!, [{ kind: way.kind.id, n: 1 }]) : times(def.cost)) {
          asks.push({ ...c, step, early: HABITS.know.setupMinutes });
          add(c.id, c.n, depth + 1);
        }
      }
      for (const c of w?.in ?? []) add(c.id, Math.ceil(c.n * n / w!.out[0].n), depth + 1);
      return;
    }
    if (recipe) {
      for (const c of recipe.in) add(c.id, Math.ceil(n / recipe.out.n) * c.n, depth + 1);
      return;
    }
    // a by-product (sawdust, ash): the workshop that leaves it must work, even when its main piece is not needed
    const side = rules.builds.find((b) => b.workshop?.out.slice(1).some((o) => o.id === id) && !b.tableOf && b.age <= s.age && wayTo(p, b)?.gates.length === 0);
    if (side) {
      const w = side.workshop!, batches = n / w.out.find((o) => o.id === id)!.n;
      worked(side, batches, 60 / w.seconds);
      if (!trades.has(side.id)) missing.set(side.id, side);
      for (const c of w.in) add(c.id, Math.ceil(batches * c.n), depth + 1);
    }
  };
  // by age: the ages that have a bed, here or on its way
  const lodged = ageWorkOf(rules) ? new Set([...bedsByAge(s, rules)].filter(([, n]) => n > 0).map(([age]) => age)) : null;
  /** A trade that nobody who lives here may hold waits for a home first: its researches and its price, sooner than the trade itself. */
  const lodge = (way: Way | undefined, depth: number) => {
    if (!lodged || !way) return;
    const age = kindAge(rules, way.grow, way.kind), research = familyOf(way.grow, rules.builds) === "research", may = (home: number) => mayWork(rules, home, age, research);
    if ([...lodged].some(may)) return;
    const from = (b: BuildDef) => Math.abs(dwellerOf(b)!.age - age);
    const home = rules.builds.filter((b) => b.grows && b.houses && !b.planet && b.age <= s.age && may(dwellerOf(b)!.age) && gatesOfBuild(p, b)).sort((a, b) => from(a) - from(b))[0];
    if (!home) return;
    lodged.add(dwellerOf(home)!.age);
    for (const u of gatesOfBuild(p, home)!) study(u);
    for (const c of times(home.cost)) {
      asks.push({ ...c, step, early: HABITS.know.setupMinutes });
      add(c.id, c.n, depth + 1);
    }
  };
  /** A build that must stand: its researches and its price. */
  const stand = (def: BuildDef) => {
    if (missing.has(tradeOf(def))) return;
    const way = wayTo(p, def);
    if (!way) return;
    missing.set(tradeOf(def), def);
    for (const u of way.gates) study(u);
    for (const c of way.way ? growCost(way.way.grow.grows!, [{ kind: way.way.kind.id, n: 1 }]) : times(def.cost)) add(c.id, c.n);
  };
  const study = (u: UnlockDef) => {
    if (u.auto || s.unlocks.includes(u.id) || unlocks.includes(u)) return;
    for (const id of u.needs ?? []) study(rules.unlocks.find((x) => x.id === id)!);
    if (unlocks.includes(u)) return;
    unlocks.push(u);
    step++;
    const fed = s.research?.unlock === u.id ? s.research.fed : s.kept?.[u.id] ?? {};
    for (const c of u.cost) add(c.id, c.n - (fed[c.id] ?? 0));
  };

  for (const c of extra) add(c.id, c.n);
  // what a planned site still waits for must be made too, or it never stands; what a level waits for; what a quarter ordered
  for (const q of s.placed) {
    if (!q.built && !monuments.includes(p.def(q.build)) && !p.def(q.build).salvage) for (const c of q.due ?? []) add(c.id, c.n);
    for (const c of q.rise?.due ?? []) add(c.id, c.n);
    for (const c of growMissing(rules, q, q.input)) add(c.id, c.n);
  }
  // the generators that stand are fed a while ahead
  // the generators that stand or are ordered are fed a while ahead
  const fed = (def: BuildDef, n: number) => {
    const fuel = def.power?.fuel;
    if (fuel) add(fuel.item, Math.ceil(n * fuel.perMin * HABITS.know.setupMinutes));
  };
  for (const q of s.placed) {
    if (q.built && !q.conf?.off) fed(p.def(q.build), 1);
    for (const u of q.grow?.order?.units ?? []) {
      const work = kindOf(p.def(q.build).grows!, u.kind)?.gives?.work?.build;
      if (work) fed(p.def(work), u.n);
    }
  }
  for (const u of studies) study(u);
  // the quests: their researches, their quarters and their blocks (what they want made is in `extra`)
  for (const { when: w } of goals) {
    step++;
    if (w.type === "unlocked") for (const u of chain(p, w.unlock) ?? []) study(u);
    if (w.type === "crafted") for (const c of rules.recipes.find((r) => r.id === w.recipe)?.in ?? []) add(c.id, c.n * w.n);
    if ((w.type !== "built" && w.type !== "grown") || p.def(w.build).ageUp !== undefined) continue;
    const def = p.def(w.build), kind = w.type === "grown" ? def.grows?.kinds.find((k) => k.id === w.kind) : undefined, work = kind?.gives?.work && p.def(kind.gives.work.build);
    if (work?.ageUp !== undefined) continue; // the great work, below
    if (work && !work.stages && !trades.has(tradeOf(work))) stand(work);
    else if (kind) {
      for (const u of gatesOf(p, { grow: def, kind }) ?? []) study(u);
      for (const c of growCost(def.grows!, [{ kind: kind.id, n: 1 }])) add(c.id, c.n);
    }
    if (def.grows && !p.all(def.id).length) for (const c of times(def.cost)) add(c.id, c.n);
  }
  for (const m of monuments) {
    for (const u of wayTo(p, m)?.gates ?? []) study(u);
    const site = p.all(m.id)[0], stages = m.stages?.map((x) => x.cost) ?? [m.cost];
    // (a monument block already ordered counts its first stage with the order of its quarter)
    const ordered = !site && s.placed.some((q) => q.grow?.order?.units.some((u) => rules.builds.find((b) => b.id === q.build)!.grows!.kinds.find((k) => k.id === u.kind)?.gives?.work?.build === m.id));
    for (const cost of site ? [site.due ?? [], ...stages.slice(site.stage ?? 1)] : stages.slice(ordered ? 1 : 0)) {
      step++;
      for (const c of site?.due === cost ? cost : times(cost)) add(c.id, c.n);
    }
  }
  // what makes everybody faster is worth its price; the rest is left for later
  for (const u of rules.unlocks) {
    const e = u.effects, n = u.cost.reduce((k, c) => k + c.n, 0);
    if (!(e.carry || e.posts || e.bag || e.walk || e.houses || e.bridge) || studyAge(rules, u) > s.age || n > byAge(HABITS.stock.study, s.age)) continue;
    if ((u.needs ?? []).every((id) => s.unlocks.includes(id) || unlocks.some((x) => x.id === id)) && u.cost.every((c) => need.has(c.id) || p.have(c.id) > 0 || p.recipe(c.id))) study(u);
  }
  if (s.ended) for (const c of [...KIT, { id: rules.travel!.item, n: rules.travel!.fuel }]) add(c.id, c.n);
  if (monuments.some((m) => m.role === "launchpad") && !s.ended) for (const c of launchMissing(s, rules)) add(c.id, c.n);
  for (const part of rules.parts ?? []) if (!s.ended && part.age <= s.age && s.found?.[part.id] !== undefined) add(part.fixed, 1);
  // a cheaper way behind a research or a building: proposed when what it saves is among the most used. It saves on what
  // is still to make, or on as much as the town has made since the start: the next ages take as much again
  const made = s.stats.produced, spentSoFar = s.stats.consumed, use = new Map(need);
  for (const [id, n] of Object.entries(spentSoFar)) use.set(id, Math.max(n, use.get(id) ?? 0));
  const most = new Set([...use].sort((a, b) => b[1] - a[1]).slice(0, HABITS.know.savedTop).map(([id]) => id)), cheaper: BuildDef[] = [];
  for (const item of new Set([...need.keys(), ...Object.keys(made)])) {
    const maker = makers.has(item) ? makers.get(item) : makerOf(p, item, trades), used = maker?.def;
    if (!used?.workshop || (!need.has(item) && !maker?.stands)) continue;
    const n = Math.max(need.get(item) ?? 0, made[item] ?? 0);
    const still = (id: string) => need.get(id) ?? 0, cost = costOf(rules, used, item, still), saves = (b: BuildDef) => (cost - costOf(rules, b, item, still)) * n;
    const best = rules.builds.filter((b) => !b.tableOf && !b.planet && b.age <= s.age && outs(b, item) > 0 && saves(b) >= HABITS.know.savedLeast).sort((a, b) => saves(b) - saves(a))[0];
    if (!best || trades.has(tradeOf(best)) || !wayTo(p, best) || !used.workshop.in.some((c) => most.has(c.id))) continue;
    cheaper.push(best);
    stand(best);
  }
  return { monuments, need, minutes, recipes, missing, unlocks, asks, cheaper };
}
