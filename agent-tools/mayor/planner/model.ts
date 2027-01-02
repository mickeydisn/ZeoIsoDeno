/**
 * The small model of an age: a town without map nor walks (stocks, workshops, people, the mayor's hands), read from a
 * save and the rules, played in a few milliseconds under any order of works. Imported by fit.ts and search.ts; prints nothing.
 * No thing, trade nor age has a rule of its own: all comes from the rules of the game.
 */
import { placesOf } from "../../../libs/engine/game/conf.ts";
import { difficultyOf } from "../../../libs/engine/game/day/difficulty.ts";
import { growCost, stagedGrows } from "../../../libs/engine/game/growing/lookup.ts";
import { type Source, sourceBy } from "../../../libs/engine/game/mayor/know/ideal.ts";
import { makerOf } from "../../../libs/engine/game/mayor/know/plan.ts";
import { chain, gatesOf, tradeOf, type Way, waysTo } from "../../../libs/engine/game/mayor/place/gates.ts";
import { postsFactor } from "../../../libs/engine/game/research/effects.ts";
import { outs } from "../../../libs/engine/game/rules/lookup.ts";
import type { BuildDef, GameState, Rules, Stack, UnlockDef } from "../../../libs/engine/game/types.ts";

/** One thing to do: a research, a block, a stage of the monument. `after`: what must be done before. */
export interface Work {
  id: string;
  sort: "study" | "shop" | "more" | "stage";
  cost: Stack[];
  /** Minutes it takes once paid, beside what the hands take. */
  lasts: number;
  after: string[];
  trade?: string;
  seats?: number;
}
export interface Shop {
  trade: string;
  item: string;
  source: Source;
  seats: number;
}
export interface Problem {
  age: number;
  people: number;
  stock: Map<string, number>;
  /** How each thing is made, one trade for each thing. */
  shops: Map<string, Shop>;
  /** All that the monument asks for, in an order that works. */
  works: Work[];
  /** What a pair of hands can make, or pick: minutes of one piece, and what it takes. */
  byHand: Map<string, { minutes: number; takes: Stack[] }>;
  /** One more workshop of each trade, as many times as wanted. */
  more: Map<string, Work>;
}
/** What the town is like, beside the rules: the same numbers for every town. */
export interface Pace {
  /** Share of the ideal pace of a post; share of the people who make things; minutes of the hands and of the wait for one block; people more in a minute. */
  yield: number;
  makers: number;
  hands: number;
  wait: number;
  grows: number;
}

/** The problem of the age in hand, from a save. */
export function problemOf(rules: Rules, s: GameState): Problem {
  const defs = new Map(rules.builds.map((b) => [b.id, b])), factor = difficultyOf(s, rules).cost, faster = postsFactor(s, rules);
  const stock = new Map<string, number>(), put = (l: Stack[] | undefined) => l?.forEach((c) => stock.set(c.id, (stock.get(c.id) ?? 0) + c.n));
  put(s.inventory.slots.filter((c) => c));
  const seats = new Map<string, number>(), stand = new Set<string>();
  for (const q of s.placed) {
    const def = defs.get(q.build)!;
    if (!q.built) continue;
    put(q.store);
    stand.add(q.build);
    seats.set(tradeOf(def), (seats.get(tradeOf(def)) ?? 0) + placesOf(def, q));
  }
  // (what these readings of the mayor ask of his hands: the rules, the state, what is held)
  const p = { rules, s, def: (id: string) => defs.get(id)!, cost: (b: BuildDef) => times(b.cost), recipe: () => undefined, have: (id: string) => stock.get(id) ?? 0, heaped: () => 0, quarters: { of: (id: string) => stand.has(id) ? [1] : [] }, all: (id: string) => stand.has(id) ? [1] : [] } as never;
  const times = (l: Stack[]) => l.map((c) => ({ id: c.id, n: Math.max(1, Math.round(c.n * factor)) }));
  const shops = new Map<string, Shop>(), works: Work[] = [], more = new Map<string, Work>(), known = new Set<string>(), founded = new Map<string, string>();
  const study = (u: UnlockDef): string => {
    const id = `study ${u.id}`;
    if (known.has(id)) return id;
    known.add(id);
    const before = (u.needs ?? []).flatMap((n) => chain(p, n)?.slice(-1) ?? []).map(study);
    if (u.stage) before.push(`stage ${u.stage.build} ${u.stage.n}`);
    u.cost.forEach((c) => make(c.id));
    works.push({ id, sort: "study", cost: u.cost, lasts: u.cost.reduce((n, c) => n + c.n, 0) * rules.settings.teachSeconds / 60, after: before });
    return id;
  };
  const block = (w: Way, id: string, sort: Work["sort"], cost: Stack[], rest: Partial<Work>): Work => {
    const after = (gatesOf(p, w) ?? []).map(study), first = !stand.has(w.grow.id) && (founded.get(w.grow.id) ?? id) === id;
    if (first) founded.set(w.grow.id, id);
    else if (founded.has(w.grow.id)) after.push(founded.get(w.grow.id)!);
    const all = first ? [...times(w.grow.cost), ...cost] : cost;
    all.forEach((c) => make(c.id));
    return { id, sort, cost: all, lasts: w.kind.seconds / 60, after, ...rest };
  };
  const plant = (def: BuildDef): string => {
    const id = `shop ${def.id}`, way = waysTo(rules, def)[0];
    if (known.has(id)) return id;
    known.add(id);
    const w: Work = way ? block(way, id, "shop", growCost(stagedGrows(rules, way.grow.grows!), [{ kind: way.kind.id, n: 1 }]), {}) : { id, sort: "shop", cost: times(def.cost), lasts: 1, after: [] };
    if (!way) w.cost.forEach((c) => make(c.id));
    return works.push(w), id;
  };
  const make = (item: string): void => {
    if (shops.has(item)) return;
    // (what nobody makes as such falls beside another thing: a workshop that stands, else the first that can)
    const beside = () => rules.builds.filter((b) => !b.tableOf && !b.planet && b.age <= s.age && b.workshop?.out.slice(1).some((o) => o.id === item)).sort((a, b) => Number(seats.has(tradeOf(b))) - Number(seats.has(tradeOf(a))));
    const m = makerOf(p, item), def = m?.def ?? beside()[0];
    if (!def) return;
    const trade = tradeOf(def), source = sourceBy(def, item, faster);
    shops.set(item, { trade, item, source, seats: 0 });
    source.takes.forEach((c) => make(c.id));
    if (more.has(trade)) return;
    const gates = m?.gates ?? [];
    const way = m?.way ?? waysTo(rules, def)[0];
    // a machine waits for what gives its current
    const grid = def.power?.needs ? def.power.grid : undefined, gen = grid && rules.builds.find((g) => g.power?.gives && !g.power.sun && g.power.grid === grid && g.age <= s.age), lit = gen && !stand.has(gen.id) && !seats.has(gen.id) ? plant(gen) : undefined;
    const unit: Work = { id: `shop ${trade}`, sort: "shop", cost: [], lasts: 1, after: [], trade, seats: Math.max(1, def.places ?? 1) };
    more.set(trade, unit);
    const own = way ? block(way, unit.id, "shop", growCost(stagedGrows(rules, way.grow.grows!), [{ kind: way.kind.id, n: 1 }]), { trade, seats: unit.seats }) : { ...unit, cost: times(def.cost), after: gates.map(study) };
    if (lit) own.after.push(lit);
    own.after.push(...gates.map(study).filter((x) => !own.after.includes(x)));
    if (!way) own.cost.forEach((c) => make(c.id));
    more.set(trade, { ...own, sort: "more", cost: way ? growCost(stagedGrows(rules, way.grow.grows!), [{ kind: way.kind.id, n: 1 }]) : own.cost });
    if (!seats.get(trade)) works.push(own);
  };
  for (const b of rules.builds.filter((x) => x.ageUp === s.age + 1)) {
    const way = waysTo(rules, b)[0], gates = way ? (gatesOf(p, way) ?? []).map(study) : [], stages = b.stages?.map((x) => x.cost) ?? [b.cost];
    const paid = s.placed.find((q) => q.build === b.id)?.stage ?? 0;
    stages.forEach((c, i) => {
      if (i < paid) return;
      const cost = times(c), id = `stage ${b.id} ${i + 1}`;
      cost.forEach((x) => make(x.id));
      works.push(!i && way ? block(way, id, "stage", cost, {}) : { id, sort: "stage", cost, lasts: 1, after: [...gates, ...i > paid ? [`stage ${b.id} ${i}`] : []] });
    });
  }
  const all = new Set(works.map((w) => w.id));
  for (const w of works) w.after = [...new Set(w.after)].filter((a) => all.has(a) && a !== w.id);
  for (const [trade, n] of seats) for (const x of shops.values()) if (x.trade === trade) x.seats = n;
  const byHand = new Map([...stock.keys(), ...shops.keys(), ...works.flatMap((w) => w.cost.map((c) => c.id))].map((id) => {
    const x = rules.recipes.find((y) => y.out.id === id && (!y.needs || s.unlocks.includes(y.needs))), made = shops.get(id);
    return [id, x ? { minutes: x.seconds / 60 / x.out.n, takes: x.in.map((c) => ({ id: c.id, n: c.n / x.out.n })) } : made && made.source.takes.length ? undefined : { minutes: PICK, takes: [] }] as const;
  }).filter((x): x is [string, { minutes: number; takes: Stack[] }] => !!x[1]));
  return { byHand, age: s.age, people: s.citizens.length, stock, shops, works, more };
}

export interface Played {
  minutes: number;
  /** When each work was ordered and done. */
  log: { id: string; from: number; to: number }[];
  /** At the end: what is still wanted, the seats of its trade and what is held. */
  lacks: { id: string; want: number; has: number; seats: number }[];
}
/** An order of works: their turn (the lowest first), and how many more workshops of each trade, with their turn. */
export interface Plan {
  turn: Map<string, number>;
  more: { trade: string; turn: number }[];
}

/** Minutes of a pair of hands for a piece picked on the ground. */
const PICK = 0.1;
const STEP = 0.5, LAST = 400;

/** The turn of each work as the town does today: the deepest first, all at once. */
export const plain = (pb: Problem): Plan => ({ turn: new Map(pb.works.map((w, i) => [w.id, i])), more: [] });

/** Plays the age under this plan. `stop`: minutes after which it is not worth going on. */
export function play(pb: Problem, pace: Pace, plan: Plan, stop = LAST): Played {
  const stock = new Map(pb.stock), seats = new Map<string, number>(), done = new Set<string>(), log: Played["log"] = [];
  for (const x of pb.shops.values()) seats.set(x.trade, x.seats);
  const todo = [...pb.works.map((w) => ({ w, turn: plan.turn.get(w.id) ?? 0 })), ...plan.more.map(({ trade, turn }, i) => ({ w: { ...pb.more.get(trade)!, id: `more ${trade} ${i}`, after: [...pb.more.get(trade)!.after, ...pb.works.some((x) => x.id === `shop ${trade}`) ? [`shop ${trade}`] : []] }, turn }))].sort((a, b) => a.turn - b.turn).map((x) => x.w);
  const doing: { w: Work; to: number }[] = [], most = new Set(todo.filter((w) => w.sort !== "more").map((w) => w.id));
  let hands = 0, school = 0, t = 0, want = new Map<string, number>();
  for (; t < stop && most.size; t += STEP) {
    for (let i = doing.length - 1; i >= 0; i--) if (doing[i].to <= t) {
      const { w } = doing[i];
      done.add(w.id), most.delete(w.id), doing.splice(i, 1);
      if (w.trade) seats.set(w.trade, (seats.get(w.trade) ?? 0) + w.seats!);
    }
    // what is in order first takes its goods, and those of what cannot be paid yet are kept for it
    const kept = new Map<string, number>(), free = (id: string) => (stock.get(id) ?? 0) - (kept.get(id) ?? 0);
    for (let i = 0; i < todo.length; i++) {
      const w = todo[i];
      if (!w.after.every((a) => done.has(a))) continue;
      const study = w.sort === "study";
      if (w.cost.every((c) => free(c.id) >= c.n - 1e-3) && (study ? school <= t : hands <= t)) {
        for (const c of w.cost) stock.set(c.id, stock.get(c.id)! - c.n);
        const to = study ? school = t + w.lasts : t + w.lasts + pace.wait;
        if (!study) hands = t + pace.hands;
        doing.push({ w, to }), log.push({ id: w.id, from: t, to }), todo.splice(i--, 1);
      } else for (const c of w.cost) kept.set(c.id, (kept.get(c.id) ?? 0) + Math.min(c.n, Math.max(0, free(c.id))));
    }
    // what is still to make, the first works first; the people go where it is wanted
    const pool = new Map(stock), order: string[] = [];
    want = new Map();
    const takesOf = (id: string) => (seats.get(pb.shops.get(id)?.trade ?? "") ? undefined : pb.byHand.get(id)?.takes) ?? pb.shops.get(id)?.source.takes ?? [];
    const ask = (id: string, n: number, depth: number) => {
      const has = pool.get(id) ?? 0, used = Math.min(has, n);
      pool.set(id, has - used);
      if ((n -= used) <= 1e-6 || depth > 12) return;
      const x = pb.shops.get(id);
      if (!want.has(id)) order.push(id);
      want.set(id, (want.get(id) ?? 0) + n);
      for (const c of takesOf(id)) ask(c.id, c.n * n, depth + 1);
    };
    for (const w of todo) for (const c of w.cost) ask(c.id, c.n, 0);
    let people = (pb.people + pace.grows * t) * pace.makers;
    const left = new Map(seats);
    let busy = STEP;
    for (const id of order) {
      const x = pb.shops.get(id), room = x ? left.get(x.trade) ?? 0 : 0, hand = x && seats.get(x.trade) ? undefined : pb.byHand.get(id);
      if (!hand && !room) continue;
      const minutes = hand?.minutes ?? x!.source.minutes, takes = takesOf(id), pace1 = hand ? 1 : pace.yield;
      let n = Math.min(want.get(id)!, (hand ? busy : Math.min(room, people) * STEP) * pace1 / minutes);
      for (const c of takes) n = Math.min(n, (stock.get(c.id) ?? 0) / c.n);
      if (n <= 0) continue;
      const crew = n * minutes / (STEP * pace1);
      if (hand) busy -= crew * STEP;
      else people -= crew, left.set(x!.trade, room - crew);
      for (const c of takes) stock.set(c.id, stock.get(c.id)! - c.n * n);
      stock.set(id, (stock.get(id) ?? 0) + n);
      const w = x?.source.def?.workshop;
      if (w && !hand) for (const o of w.out) if (o.id !== id) stock.set(o.id, (stock.get(o.id) ?? 0) + n * o.n / w.out.find((y) => y.id === id)!.n);
    }
  }
  return { minutes: most.size ? stop : t, log, lacks: most.size ? [...want].map(([id, n]) => ({ id, want: n, has: stock.get(id) ?? 0, seats: seats.get(pb.shops.get(id)?.trade ?? "") ?? -1 })) : [] };
}
