/**
 * The ideal count: for a research, a quest, a monument or any list of things, how many pieces of every resource it
 * takes, how many a minute, by how many people, and how many must lie in the reserves so that nobody waits. Pure sums
 * on the graph of the rules: no walk, no map, no carrier. The mayor compares the town with it (forecast.ts), and
 * agent-tools/simulations/needs.ts prints it for every research.
 */
import { difficultyOf } from "../../difficulty.ts";
import { growCost } from "../../growing.ts";
import type { BuildDef, GameState, ObjectiveDef, Rules, Stack, UnlockDef } from "../../types.ts";
import { type Lot, outs } from "./plan.ts";
import { studyAge, tradeOf, waysTo } from "../place/quarters.ts";

/** Minutes of use the reserves hold ahead: the time a load takes to come from a far post and to be shared out. */
export const COVER = 6;
/** The share of the people who make things, the others carry and build. */
export const MAKERS = 0.6;
/** Minutes one goal is given at least: shorter, every trade would need a crowd for a moment. */
export const LEAST = 5;
/** Steps of a chain at most, and rounds to settle the by-products. */
const DEEP = 24, ROUNDS = 12;

/** How a thing is made: by a building, by hand (`hand`), or only taken on the ground (neither). */
export interface Source {
  def?: BuildDef;
  hand?: true;
  /** It comes beside another thing (sawdust, ash): only what the main work does not leave already asks for more of it. */
  side?: true;
  /** Minutes of one person for one piece, and what one piece takes (the coal of a machine included). */
  minutes: number;
  takes: Stack[];
}

export interface Share {
  item: string;
  /** Pieces to make, pieces a minute, people at work on it, and pieces to keep in the reserves. */
  need: number;
  perMin: number;
  people: number;
  stock: number;
  source: Source;
}

export interface Ideal {
  /** Minutes it takes with these people, all at work and none waiting. */
  minutes: number;
  /** Minutes of one person, all together. */
  work: number;
  shares: Map<string, Share>;
}

export interface Ask {
  /** People of the town (those who make things are a share of them), or the minutes wanted. */
  people?: number;
  minutes?: number;
  /** What is held already, by item. */
  held?: (item: string) => number;
  /** How each thing is made: `sources` of the rules, or the workshops the town really has. */
  source: (item: string) => Source;
}

/** The coal a machine burns in a minute. */
const burns = (def: BuildDef): number => !def.power?.needs ? 0 : def.power.grid === "steam" ? def.power.needs : def.power.grid === "electric" ? def.power.needs * 0.6 : 0;

/** The building that makes `item`, as a source; `faster`: what the researches add to the posts. */
export function sourceBy(def: BuildDef, item: string, faster = 1): Source {
  const w = def.workshop, pace = outs(def, item) * (def.extractor ? faster : 1), coal = burns(def);
  const main = pace > 0, n = main ? w?.out[0].n ?? 1 : w?.out.find((o) => o.id === item)?.n ?? 1, minutes = main ? 1 / pace : (w?.seconds ?? 60) / 60 / n;
  const takes = (w?.in ?? []).map((c) => ({ id: c.id, n: c.n / n }));
  if (coal) takes.push({ id: "coal", n: coal * minutes });
  return { def, minutes, takes, ...(main ? {} : { side: true as const }) };
}

/** The researches a building waits for, those before them included; the easiest way to it. */
function gates(rules: Rules, def: BuildDef): Set<string> {
  const all = new Map(rules.unlocks.map((u) => [u.id, u]));
  const close = (ids: string[], out = new Set<string>()) => {
    for (const id of ids) if (!out.has(id) && !all.get(id)?.auto) close(all.get(id)?.needs ?? [], out.add(id));
    return out;
  };
  const opens = (b: BuildDef) => rules.unlocks.filter((u) => u.effects.builds?.includes(b.id) || (b.extractor && u.effects.ores?.includes(b.extractor.item))).map((u) => u.id);
  if (!def.hidden && !def.tableOf) return close(opens(def));
  const recipe = def.tableOf ? rules.recipes.find((r) => def.id.endsWith(`~${r.id}`))?.needs : undefined;
  const own = [...opens(def), ...recipe ? [recipe] : []];
  return waysTo(rules, def).map((w) => close([...own, ...opens(w.grow), ...w.kind.unlock ? [w.kind.unlock] : []])).sort((a, b) => a.size - b.size)[0] ?? new Set(["?"]);
}

/** The best source of every thing at this age: the least work, all it is made of counted. `without`: a research not done yet, nor what waits for it. */
export function sources(rules: Rules, age: number, without?: string): (item: string) => Source {
  const known = new Map<string, { source: Source; work: number }>(), ages = new Map(rules.unlocks.map((u) => [u.id, studyAge(rules, u)]));
  const open = new Map<BuildDef, boolean>();
  const can = (b: BuildDef) => {
    if (b.age > age || b.planet || (b.hidden && !waysTo(rules, b).some((w) => w.grow.age <= age))) return false;
    let yes = open.get(b);
    if (yes === undefined) open.set(b, yes = ![...gates(rules, b)].some((id) => id === without || (ages.get(id) ?? 99) > age));
    return yes;
  };
  const best = (item: string, path: string[]): { source: Source; work: number } => {
    const was = known.get(item);
    if (was) return was;
    if (path.includes(item) || path.length > DEEP) return { source: { minutes: 0, takes: [] }, work: Infinity };
    const whole = (s: Source) => s.minutes + s.takes.reduce((n, c) => n + c.n * best(c.id, [...path, item]).work, 0);
    let list = rules.builds.filter((b) => outs(b, item) > 0 && can(b)).map((b) => sourceBy(b, item));
    if (!list.length) list = rules.builds.filter((b) => !b.tableOf && b.workshop?.out.slice(1).some((o) => o.id === item) && can(b)).map((b) => sourceBy(b, item));
    const r = rules.recipes.find((x) => x.out.id === item && (!x.needs || (x.needs !== without && (ages.get(x.needs) ?? 99) <= age)));
    if (!list.length && r) list = [{ hand: true, minutes: r.seconds / 60 / r.out.n, takes: r.in.map((c) => ({ id: c.id, n: c.n / r.out.n })) }];
    const out = list.map((source) => ({ source, work: whole(source) })).sort((a, b) => a.work - b.work)[0] ?? { source: { minutes: 0, takes: [] }, work: 0 };
    // (what was cut short by a ring of the graph is not the last word on this thing)
    if (!path.length || out.work < Infinity) known.set(item, out);
    return out;
  };
  return (item) => best(item, []).source;
}

/** Goes down the graph from `wants`. `pool`: what is left of what is held; `tell`: pieces to make, and the minutes they pass in the workshops after this one. */
function walk(wants: (Stack & { early?: number })[], ask: Ask, pool = new Map<string, number>(), tell: (item: string, n: number, down: number) => void = () => {}, stage: (item: string) => number = () => 0) {
  const need = new Map<string, number>(), direct = new Map<string, number>(), done = new Map<string, number>();
  const sourceOf = (item: string) => ask.source(item);
  /** What the by-products still lack is asked for in the next round. */
  const late = new Map<string, { n: number; down: number }>();
  const add = (item: string, n: number, path: string[], down: number) => {
    const has = pool.get(item) ?? ask.held?.(item) ?? 0, used = Math.min(has, n);
    pool.set(item, has - used);
    if ((n -= used) <= 1e-9 || path.includes(item) || path.length > DEEP) return;
    need.set(item, (need.get(item) ?? 0) + n);
    tell(item, n, down);
    const was = late.get(item);
    if (sourceOf(item).side) late.set(item, { n: (was?.n ?? 0) + n, down: Math.max(was?.down ?? 0, down) });
    else make(item, n, path, down);
  };
  const make = (item: string, n: number, path: string[], down: number) => {
    const source = sourceOf(item), w = source.def?.workshop;
    done.set(item, (done.get(item) ?? 0) + n);
    // what falls beside it is held from now on
    const batches = w ? n / (source.side ? w.out.find((o) => o.id === item)!.n : w.out[0].n) : 0;
    for (const o of w?.out ?? []) if (o.id !== item) pool.set(o.id, (pool.get(o.id) ?? ask.held?.(o.id) ?? 0) + batches * o.n);
    for (const c of source.takes) add(c.id, c.n * n, [...path, item], down + stage(item));
  };
  for (const c of wants) {
    direct.set(c.id, (direct.get(c.id) ?? 0) + c.n);
    add(c.id, c.n, [], c.early ?? 0);
  }
  for (let i = 0; i < ROUNDS && late.size; i++) {
    const list = [...late];
    late.clear();
    for (const [item, { n, down }] of list) {
      const has = pool.get(item) ?? 0, used = Math.min(has, n);
      pool.set(item, has - used);
      if (n - used > 1e-9) make(item, n - used, [], down);
    }
  }
  const work = [...done].reduce((sum, [item, n]) => sum + n * sourceOf(item).minutes, 0);
  return { need, direct, done, work };
}

/** What `wants` takes, down to the raw things. */
export function idealOf(wants: Stack[], ask: Ask): Ideal {
  const { need, direct, done, work } = walk(wants, ask);
  const minutes = ask.minutes ?? Math.max(LEAST, work / Math.max(1, (ask.people ?? 1) * MAKERS));
  const shares = new Map([...need].map(([item, n]): [string, Share] => {
    const source = ask.source(item), perMin = n / minutes;
    return [item, { item, need: n, perMin, people: (done.get(item) ?? 0) * source.minutes / minutes, stock: Math.min(n, Math.max(perMin * COVER, Math.min(direct.get(item) ?? 0, 2 * perMin * COVER))), source }];
  }));
  return { minutes, work, shares };
}

/** Minutes between two workshops: a carrier comes, walks and puts down. The least minutes a goal takes, and a pace is counted on. */
const HOP = 2, SHORT = 1, FLOOR = 4;

export interface Ahead {
  item: string;
  source: Source;
  /** Pieces to make for all the goals, what is held taken off. */
  need: number;
  /** Minutes from the first raw piece to this one, all its workshops standing. */
  lead: number;
  /** When it is wanted: minutes from now (what the workshops after it take is taken off), pieces; the soonest first. */
  dues: { at: number; n: number }[];
  /** Pieces a minute so that none of these is late, and the people for it. */
  perMin: number;
  people: number;
  /** Pieces to hold now: all that will be used before a new one could come. */
  keep: number;
}

export interface Sequence {
  /** Minutes from now when each goal is reached, at the pace of the town. */
  ends: number[];
  items: Map<string, Ahead>;
}

/**
 * The goals one after the other, the one in hand first: when each thing is wanted, counted back from the goal through
 * every workshop it passes. Stone cut, carved and then built with is wanted three steps sooner than the stone itself.
 * `speed`: the share of its ideal pace the town really works at; `load`: pieces somebody picks before coming back.
 */
export function sequenceOf(lots: Lot[], ask: Ask & { speed?: number; load?: number }): Sequence {
  const { speed = 1, load = 1 } = ask, leads = new Map<string, number>(), steps = [...new Set(lots.map((c) => c.step))].sort((a, b) => a - b);
  /** One batch, or one load, then the way to the next one. */
  const stage = (item: string): number => {
    const { def, minutes } = ask.source(item);
    return def ? HOP + (def.workshop ? def.workshop.seconds / 60 : load * minutes) : minutes;
  };
  const lead = (item: string, path: string[] = []): number => {
    const was = leads.get(item);
    if (was !== undefined || path.includes(item)) return was ?? 0;
    const n = stage(item) + Math.max(0, ...ask.source(item).takes.map((c) => lead(c.id, [...path, item])));
    leads.set(item, n);
    return n;
  };
  const items = new Map<string, Ahead>(), whole = new Map<string, { at: number; n: number }[]>(), ends: number[] = [], pool = new Map<string, number>();
  const none = { ...ask, held: undefined }, people = Math.max(1, (ask.people ?? 1) * MAKERS * speed);
  let end = 0;
  for (const step of steps) {
    const wants = lots.filter((c) => c.step === step), told: [string, number, number][] = [];
    // (what is held serves the first goals first)
    const { work } = walk(wants, ask, pool, (item, n, down) => told.push([item, n, down]), stage);
    ends.push(end += Math.max(SHORT, work / people));
    for (const [item, n, down] of told) {
      let x = items.get(item);
      if (!x) items.set(item, x = { item, source: ask.source(item), need: 0, lead: lead(item), dues: [], perMin: 0, people: 0, keep: 0 });
      x.need += n;
      x.dues.push({ at: end - down, n });
    }
    // all that is used, held or not: that is what the reserves must cover
    walk(wants, none, undefined, (item, n, down) => (whole.get(item) ?? whole.set(item, []).get(item)!).push({ at: end - down, n }), stage);
  }
  for (const x of items.values()) {
    let sum = 0;
    for (const d of x.dues.sort((a, b) => a.at - b.at)) x.perMin = Math.max(x.perMin, (sum += d.n) / Math.max(FLOOR, d.at));
    x.people = x.perMin * x.source.minutes / speed;
  }
  for (const [item, dues] of whole) {
    const keep = dues.reduce((n, d) => n + (d.at <= lead(item) ? d.n : 0), 0), x = items.get(item);
    if (x) x.keep = keep;
    else items.set(item, { item, source: ask.source(item), need: 0, lead: lead(item), dues: [], perMin: 0, people: 0, keep });
  }
  return { ends, items };
}

/** Minutes left before `x` is late, when `rate` pieces come a minute and the first one after `wait` minutes (under 0: late already). */
export function slackOf(x: Ahead, rate: number, wait = 0): number {
  let sum = 0, out = Infinity;
  for (const d of x.dues) out = Math.min(out, d.at - wait - (sum += d.n) / Math.max(0.01, rate));
  return out;
}

/** What a research asks for, with those before it that are not in `known`. */
export function wantsOfStudy(rules: Rules, id: string, known?: Set<string>): Stack[] {
  const seen = new Set<string>(), out: Stack[] = [];
  const go = (u: UnlockDef | undefined) => {
    if (!u || seen.has(u.id) || (u.id !== id && (u.auto || !known || known.has(u.id)))) return;
    seen.add(u.id);
    for (const n of u.needs ?? []) go(rules.unlocks.find((x) => x.id === n));
    out.push(...u.cost);
  };
  go(rules.unlocks.find((x) => x.id === id));
  return out;
}

/** What a quest asks for, with nothing held. */
export function wantsOfQuest(rules: Rules, { when: w }: ObjectiveDef): Stack[] {
  const build = (id: string) => rules.builds.find((b) => b.id === id);
  if (w.type === "unlocked") return wantsOfStudy(rules, w.unlock);
  if (w.type === "crafted") return (rules.recipes.find((r) => r.id === w.recipe)?.in ?? []).map((c) => ({ id: c.id, n: c.n * w.n }));
  if (w.type === "produced") return [{ id: w.item, n: w.n }];
  if (w.type === "built") return (build(w.build)?.cost ?? []).map((c) => ({ id: c.id, n: c.n * w.n }));
  if (w.type === "grown") {
    const g = build(w.build)?.grows;
    return g && w.kind ? growCost(g, [{ kind: w.kind, n: w.n }]) : [];
  }
  return [];
}

/** What a monument asks for, all its stages. */
export const wantsOfMonument = (def: BuildDef, s?: GameState, rules?: Rules): Stack[] => {
  const f = s && rules ? difficultyOf(s, rules).cost : 1;
  return (def.stages?.flatMap((x) => x.cost) ?? def.cost).map((c) => ({ id: c.id, n: Math.max(1, Math.round(c.n * f)) }));
};

/** The trades an ideal wants, with the people of each. */
export function tradesOf(ideal: Ideal): Map<string, number> {
  const out = new Map<string, number>();
  for (const { source, people } of ideal.shares.values()) if (source.def) out.set(tradeOf(source.def), (out.get(tradeOf(source.def)) ?? 0) + people);
  return out;
}
