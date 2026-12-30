/**
 * What the mayor foresees: all that the age still asks for, when the city will have each thing at the pace it goes
 * today, and what holds it back. It is one count for everything, from the mines to the last piece of the great work: no
 * thing and no trade has a rule of its own. What is slowest comes first, and what to do for it is in means.ts.
 */
import { carryOf, postsFactor } from "../../research/effects.ts";
import { tableBuilds } from "../../work/tableWork.ts";
import { placesOf, wantedOf } from "../../conf.ts";
import { STORE_STACK } from "../../goods/stacks.ts";
import { currentObjective, holds } from "../../goals/objectives.ts";
import type { BuildDef, GameState, ObjectiveDef, Placed } from "../../types.ts";
import { missingInput } from "../../work/workshops.ts";
import type { Knowledge } from "./knowledge.ts";
import { cut, gone, pace, spent } from "./chain.ts";
import { HABITS } from "./habits.ts";
import { QUARTER } from "./hauls.ts";
import { sequenceOf, slackOf, sourceBy, type Source } from "./ideal.ts";
import { type Cause, type Link, NEVER, type Outlook } from "./outlook.ts";
import { type Lot, type Maker, makerOf, wayTo } from "./plan.ts";
import { growCost } from "../../growing/lookup.ts";
import { cold } from "../place/currents.ts";
import { chain, never, studyAge, tradeOf, waysTo } from "../place/gates.ts";
import { outs } from "../../rules/lookup.ts";

/** Steps of the path at most. */
const DEEP = 8;

/** What the city really made these last minutes. */
export class Gauge {
  private marks: { at: number; made: Record<string, number>; used: Record<string, number> }[] = [];

  look(s: GameState): void {
    const last = this.marks.at(-1);
    if (last && s.time - last.at < HABITS.every.mark) return;
    this.marks.push({ at: s.time, made: { ...s.stats.produced }, used: { ...s.stats.consumed } });
    while (this.marks.length > 2 && s.time - this.marks[0].at > HABITS.know.marksKept) this.marks.shift();
  }

  /** Pieces made in a minute, or used; undefined: not watched long enough. */
  rate(item: string, what: "made" | "used" = "made"): number | undefined {
    const a = this.marks[0], b = this.marks.at(-1);
    return a && b && b.at - a.at >= 3 * HABITS.every.mark ? 60 * ((b[what][item] ?? 0) - (a[what][item] ?? 0)) / (b.at - a.at) : undefined;
  }
}

/** The quests of the age still to do, in their order: they are prepared all together. */
export function goalsOf(brain: Knowledge): ObjectiveDef[] {
  const { p } = brain, out: ObjectiveDef[] = [], next = new Map(p.rules.objectives.map((o) => [o.id, o]));
  for (let o = currentObjective(p.s, p.rules, "minute"); o && !out.includes(o); o = next.get(o.next ?? "") ?? null) {
    if (!ofAge(brain, o)) break;
    // (one that can never be done holds nobody back: the others and the great work go on)
    if (!holds(o.when, p.s, p.rules) && !hopeless(brain, o)) out.push(o);
  }
  return out;
}

/** A block that no quarter can ever take: the rules leave no way to it. */
export const hopeless = ({ p }: Knowledge, { when: w }: ObjectiveDef): boolean => w.type === "grown" && never(p.def(w.build), p.def(w.build).grows?.kinds.find((k) => k.id === w.kind));

/** Can it be done in this age? */
function ofAge({ p }: Knowledge, { when: w }: ObjectiveDef): boolean {
  if (w.type === "unlocked") return p.s.unlocks.includes(w.unlock) || !!chain(p, w.unlock);
  if (w.type === "built" || w.type === "grown") return p.def(w.build).age <= p.s.age;
  if (w.type === "produced") return p.rules.builds.some((b) => b.age <= p.s.age && outs(b, w.item) > 0) || !!p.recipe(w.item) || p.world.of(w.item).length > 0;
  return w.type !== "age";
}

/** The things each goal asks for, down to the raw ones: the first goal that wants each of them. */
function askedBy(brain: Knowledge, goals: ObjectiveDef[]): Map<string, { goal: string; rank: number }> {
  const { p } = brain, out = new Map<string, { goal: string; rank: number }>();
  const go = (item: string, goal: string, rank: number) => {
    if (out.has(item) || !brain.bill.need.has(item)) return;
    out.set(item, { goal, rank });
    const def = makerOf(p, item)?.def;
    for (const c of def?.workshop?.in ?? p.recipe(item)?.in ?? []) go(c.id, goal, rank);
  };
  goals.forEach(({ id, when: w }, rank) => {
    if (w.type === "produced") go(w.item, id, rank);
    if (w.type === "crafted") for (const c of p.rules.recipes.find((r) => r.id === w.recipe)?.in ?? []) go(c.id, id, rank);
    if (w.type === "unlocked") for (const u of chain(p, w.unlock) ?? []) for (const c of u.cost) go(c.id, id, rank);
    if (w.type === "grown") for (const c of p.def(w.build).grows?.kinds.find((k) => k.id === w.kind)?.cost ?? []) go(c.id, id, rank);
  });
  for (const m of brain.bill.monuments) for (const c of m.stages?.flatMap((x) => x.cost) ?? m.cost) go(c.id, m.id, goals.length);
  return out;
}

/** Does it make `item`? A table makes its recipes in turn: any of them counts, whichever is on it now. */
const gives = (p: Knowledge["p"], q: Placed, item: string): boolean => outs(p.def(q.build), item) > 0 || tableBuilds(p.rules, q).some((b) => outs(b, item) > 0);

/** Those who make `item`, in the city or at its mines; a table counts only when nothing else makes it. */
export function makersOf({ p }: Knowledge, item: string): Placed[] {
  const all = p.s.placed.filter((q) => (!p.land.isOutpost(q) || (!!p.def(q.build).extractor && !!q.part)) && gives(p, q, item)), own = all.filter((q) => !p.def(q.build).tableOf);
  return own.length ? own : all;
}

/** Is a unit of this trade ordered in a quarter? How many. */
export function ordered({ p }: Knowledge, def: BuildDef): number {
  let n = 0;
  for (const q of p.s.placed) for (const u of q.grow?.order?.units ?? []) if (p.def(q.build).grows!.kinds.find((k) => k.id === u.kind)?.gives?.work?.build === def.id) n += u.n;
  return n;
}

/** Why `item` does not come faster. */
export function causeOf(brain: Knowledge, item: string, makers = makersOf(brain, item)): { cause: Cause; by?: string } {
  const why = seenOf(brain, item, makers), link = brain.outlook?.links.find((l) => l.item === item);
  // even at their full pace those who make it are far too few: more carriers would change nothing
  return why.cause === "carriers" && link && link.rate < HABITS.know.outpaced * link.want ? { cause: "places", by: why.by } : why;
}

/** The same, from what those who make it say. */
function seenOf(brain: Knowledge, item: string, makers: Placed[]): { cause: Cause; by?: string } {
  const { p } = brain;
  if (!makers.some((q) => q.built)) {
    const def = makers[0] ? p.def(makers[0].build) : makerOf(p, item)?.def;
    if (makers.length || (def && ordered(brain, def))) return { cause: "site", by: def!.id };
    if (!def) return { cause: "nobody_makes" };
    const gate = wayTo(p, def)?.gates[0];
    return gate ? { cause: "research", by: gate.id } : { cause: "nobody_makes", by: def.id };
  }
  const stand = makers.filter((q) => q.built), dug = stand.filter((q) => !spent(p, q) && !gone(p, q)), live = dug.filter((q) => !cut(p, q)), ids = new Set(stand.map((q) => q.id));
  if (!live.length) return dug.length ? { cause: "cut", by: dug[0].build } : { cause: "spent" };
  const crew = p.s.citizens.filter((z) => z.job !== null && ids.has(z.job)), codes = new Map<string, number>();
  for (const z of crew) if (z.why) codes.set(z.why.code, (codes.get(z.why.code) ?? 0) + 1);
  const waits = (...list: string[]) => list.reduce((n, c) => n + (codes.get(c) ?? 0), 0) > HABITS.know.causeShare * crew.length;
  // (what each post says of its own plants: few_rocks, few_flax…)
  const bare = [...codes.keys()].filter((c) => c.startsWith("few_") || c.startsWith("plants_"));
  if (waits("no_power")) {
    // the engine stands without fuel: that is what lacks, not one more engine nor one more workshop
    const fuel = stand.map((q) => cold(p, q)).find((x) => x);
    if (fuel) return p.stored(fuel) + brain.hauls.lying(fuel) > HABITS.know.held ? { cause: "carriers", by: stand[0].build } : { cause: "input", by: fuel };
    return { cause: "power", by: stand[0].build };
  }
  if (live.every((q) => q.enough)) return { cause: "enough" };
  // most of them stand empty and the reserves have none of it: that is what lacks, by night as by day, not one more workshop
  const bareOf = live.flatMap((q) => {
    const w = p.def(q.build).workshop, no = w && missingInput(q, w);
    return no && p.stored(no) + brain.hauls.lying(no) <= HABITS.know.held ? [no] : [];
  });
  if (bareOf.length > live.length / 2) return { cause: "input", by: bareOf[0] };
  if (waits(...bare)) return { cause: "spent" };
  // the reserve they go to has no place for it, whatever room there is elsewhere (at night: what the day has shown)
  const trade = tradeOf(p.def(stand[0].build));
  if (brain.crammed(item) || waits("reserve_full", "store_kind_full", "store_age_full") || brain.daily.note.needs.some((n) => n.kind === "stuffed" && n.trade === trade)) return { cause: "room", by: stand[0].build };
  if (waits("output_full")) return p.roomOf(item) < STORE_STACK ? { cause: "room" } : { cause: "carriers", by: stand[0].build };
  if (waits("input_empty", "reserve_not_linked", "no_relay")) {
    const no = stand.map((q) => p.def(q.build).workshop && missingInput(q, p.def(q.build).workshop!)).find((x) => x);
    if (no) return p.stored(no) + brain.hauls.lying(no) > HABITS.know.held ? { cause: "carriers", by: stand[0].build } : { cause: "input", by: no };
  }
  // half of what they can hold lies there, and an eighth of a day took less away
  const room = live.reduce((n, q) => n + (p.def(q.build).workshop?.outCap ?? 0), 0);
  if (room && p.shelved(item) >= room / 2 && brain.hauls.jam(item) > 0.5 && p.roomOf(item) >= STORE_STACK) return { cause: "carriers", by: stand[0].build };
  // hands lack when fewer came than the mayor asked (crews.ts), not when he left places empty himself
  const places = live.reduce((n, q) => n + placesOf(p.def(q.build), q), 0), wanted = live.reduce((n, q) => n + (q.conf?.off ? 0 : wantedOf(p.def(q.build), q)), 0);
  if (crew.length < wanted * 0.7) return { cause: "hands", by: stand[0].build };
  if (crew.length < places * 0.7) return { cause: "seats", by: stand[0].build };
  return { cause: "places", by: stand[0].build };
}

/** How the town makes each thing: its own workshops, or those it can have. */
function ways({ p }: Knowledge): (item: string) => Source {
  const known = new Map<string, Source>(), faster = postsFactor(p.s, p.rules);
  return (item) => {
    let out = known.get(item);
    if (!out) {
      const def = makerOf(p, item)?.def, r = p.recipe(item);
      const side = def || r ? undefined : p.rules.builds.find((b) => !b.tableOf && b.age <= p.s.age && b.workshop?.out.slice(1).some((o) => o.id === item) && wayTo(p, b)?.gates.length === 0);
      known.set(item, out = def ?? side ? sourceBy((def ?? side)!, item, faster) : r ? { hand: true, minutes: r.seconds / 60 / r.out.n, takes: r.in.map((c) => ({ id: c.id, n: c.n / r.out.n })) } : { minutes: 0, takes: [] });
    }
    return out;
  };
}

/** The share of its ideal pace the town works at: what was made lately, against what all its makers could make. */
function speedOf(brain: Knowledge, source: (item: string) => Source): number {
  let done = 0;
  for (const item of Object.keys(brain.p.s.stats.produced)) {
    const rate = brain.gauge.rate(item);
    if (rate === undefined) return HABITS.know.realPace;
    done += rate * source(item).minutes;
  }
  return Math.min(HABITS.know.fastest, Math.max(HABITS.know.slowest, done / Math.max(1, brain.people() * HABITS.know.makers)));
}

/**
 * The first researches of the next age and the workshops that make what they cost, down to what this age makes already:
 * paper and gears lie ready when the age turns, instead of half an hour later.
 */
function nextAge({ p, bill }: Knowledge): Lot[] {
  const last = bill.asks.reduce((n, c) => Math.max(n, c.step), 0), age = p.s.age + 1, trades = new Set(p.s.placed.map((q) => tradeOf(p.def(q.build))));
  const list = p.rules.unlocks.filter((u) => !u.auto && studyAge(p.rules, u) === age && !u.id.startsWith("piece_") && u.cost.length).slice(0, HABITS.know.nextStudies);
  const known = new Map<string, boolean>(), founded = new Set<string>(), out: Lot[] = [];
  const made = (id: string) => known.get(id) ?? (known.set(id, !!makerOf(p, id, trades)?.stands), known.get(id)!);
  const add = (id: string, n: number, step: number, depth = 0) => {
    if (made(id)) return void out.push({ id, n, step });
    const b = depth < DEEP ? p.rules.builds.find((x) => !x.tableOf && x.age === age && outs(x, id) > 0) : undefined, way = b && waysTo(p.rules, b)[0];
    if (!b) return;
    for (const c of b.workshop?.in ?? []) add(c.id, Math.ceil(c.n * n / b.workshop!.out[0].n), step, depth + 1);
    if (founded.has(b.id)) return;
    founded.add(b.id);
    const quarter = way && !founded.has(way.grow.id) && !p.all(way.grow.id).length ? (founded.add(way.grow.id), p.cost(way.grow)) : [];
    for (const c of [...quarter, ...way ? growCost(way.grow.grows!, [{ kind: way.kind.id, n: 1 }]) : p.cost(b)]) if (made(c.id)) out.push({ ...c, step, early: HABITS.know.setupMinutes });
  };
  list.forEach((u, i) => u.cost.forEach((c) => add(c.id, c.n, last + 1 + i)));
  return out;
}

/** How many of the things still to make wait, through a research, the price of a workshop or an input, for each one that is not there. */
function holding({ p }: Knowledge, links: Link[]): Map<string, number> {
  const by = new Map(links.map((l) => [l.item, l])), makers = new Map<string, Maker | null>(), out = new Map<string, number>();
  const lacks = (cost: { id: string; n: number }[]) => cost.filter((c) => p.have(c.id) < c.n).map((c) => c.id);
  const waits = (l: Link): string[] => {
    if (l.cause === "input") return [l.by!];
    if (!["research", "nobody_makes", "site"].includes(l.cause)) return [];
    if (!makers.has(l.item)) makers.set(l.item, makerOf(p, l.item));
    const m = makers.get(l.item), gate = l.cause === "research" ? m?.gates.find((u) => (u.needs ?? []).every((n) => p.s.unlocks.includes(n))) : undefined;
    return gate ? lacks(gate.cost) : !m || l.cause === "research" ? [] : lacks(m.way ? growCost(m.way.grow.grows!, [{ kind: m.way.kind.id, n: 1 }]) : p.cost(m.def));
  };
  for (const l of links) {
    const seen = new Set([l.item]), go = (x: Link | undefined) => {
      for (const id of x ? waits(x) : []) if (!seen.has(id)) seen.add(id), out.set(id, (out.get(id) ?? 0) + 1), go(by.get(id));
    };
    go(l);
  }
  return out;
}

/** Everything still to make, with its time and its cause. */
export function forecast(brain: Knowledge, goals: ObjectiveDef[]): Outlook {
  const { p, bill } = brain, asked = askedBy(brain, goals), known = new Map<string, Link>();
  const best = Math.max(HABITS.know.ahead, [...bill.minutes.values()].reduce((n, m) => n + m, 0) / Math.max(1, brain.people() * 0.7));
  // what the graph says the town should make and hold, for the goal in hand and all those behind it (ideal.ts)
  const source = ways(brain), speed = speedOf(brain, source);
  const plan = sequenceOf([...bill.asks, ...nextAge(brain)], { people: brain.people(), speed, load: carryOf(p.s, p.rules), source, held: (item) => brain.hauls.ready(item) });
  const hands = new Map<string, number>(), asks = [...plan.items.values()].reduce((n, x) => n + x.people, 0), share = Math.min(1, brain.people() * HABITS.know.makers / Math.max(1, asks));
  for (const { source: { def }, people } of plan.items.values()) if (def && people) hands.set(tradeOf(def), (hands.get(tradeOf(def)) ?? 0) + people * share);
  // (the homes, the meals and the paths use some too, that no goal says: what was really used counts when it is more)
  const keep = new Map([...new Set([...plan.items.keys(), ...Object.keys(p.s.stats.consumed)])].map((item) => [item, Math.max(plan.items.get(item)?.keep ?? 0, HABITS.know.cover * (brain.gauge.rate(item, "used") ?? 0))]));
  // what is ordered or saved for uses matter as well, that no quest says: steel lacked for days beside a hundred idle people
  const sites = new Map<string, number>();
  if (HABITS.know.sites) {
    for (const [id, n] of p.quarters.owed()) if (bill.need.has(id)) sites.set(id, n);
    for (const { cost } of brain.memory.savings.values()) for (const c of cost) if (bill.need.has(c.id)) sites.set(c.id, (sites.get(c.id) ?? 0) + c.n);
    for (const [id, n] of sites) sites.set(id, Math.max(0, n - p.have(id)));
  }
  const link = (item: string, seen: string[]): Link | null => {
    const need = (bill.need.get(item) ?? 0) + (sites.get(item) ?? 0), was = known.get(item);
    if (was || !need || seen.includes(item)) return was ?? null;
    const makers = makersOf(brain, item), stand = makers.filter((q) => q.built), def = stand[0] ? p.def(stand[0].build) : makerOf(p, item)?.def;
    // by hand: what it is made of counts for itself
    if (!def) return null;
    const live = stand.filter((q) => !spent(p, q) && !gone(p, q) && !cut(p, q)), places = live.reduce((n, q) => n + placesOf(p.def(q.build), q), 0);
    const why = causeOf(brain, item, makers), rate = ["power", "spent", "cut"].includes(why.cause) ? Math.max(0, brain.gauge.rate(item) ?? 0) : places * pace(brain, def, item);
    let minutes = rate ? need / rate : HABITS.know.setupMinutes + need / Math.max(0.1, 2 * outs(def, item) * HABITS.know.realPace);
    if (!stand.length) minutes += HABITS.know.studyMinutes * (wayTo(p, def)?.gates.length ?? 0);
    if (!rate && stand.length) minutes = NEVER;
    // a chain goes at the pace of its slowest part
    const first = (def.workshop?.in ?? []).map((c) => link(c.id, [...seen, item])).filter((x) => x).sort((a, b) => b!.minutes - a!.minutes)[0];
    if (first && first.minutes > minutes) minutes = first.minutes;
    const ahead = plan.items.get(item), real = brain.gauge.rate(item), moved = brain.hauls.moved(item);
    const at = asked.get(item) ?? { goal: "", rank: goals.length }, out: Link = { item, need, have: brain.hauls.ready(item), stored: p.stored(item), shops: brain.hauls.lying(item), ...(moved === undefined ? {} : { moved: [moved, brain.hauls.moved(item, QUARTER) ?? moved] as [number, number] }), rate, minutes: Math.min(NEVER, minutes), want: (ahead?.perMin ?? need / best) + (sites.get(item) ?? 0) / HABITS.know.siteMinutes, keep: keep.get(item) ?? 0, real, ...(ahead?.dues.length ? { lead: ahead.lead, slack: Math.max(-NEVER, slackOf(ahead, real || rate || outs(def, item) * speed, stand.length ? 0 : HABITS.know.setupMinutes + HABITS.know.studyMinutes * (wayTo(p, def)?.gates.length ?? 0))) } : {}), ...why, ...at };
    known.set(item, out);
    return out;
  };
  for (const item of bill.need.keys()) link(item, []);
  for (const [item, n] of holding(brain, [...known.values()])) if (known.has(item)) known.get(item)!.holds = n;
  const links = [...known.values()].sort((a, b) => b.minutes - a.minutes || a.rank - b.rank);
  const path: string[] = [];
  for (let x: Link | undefined = links.find((l) => l.cause !== "enough"); x && !path.includes(x.item) && path.length < DEEP;) {
    path.push(x.item);
    const from: Link = x, def = makerOf(p, from.item)?.def;
    // what it waits for, else the part of it that is as slow
    x = (from.cause === "input" ? known.get(from.by!) : undefined) ?? (def?.workshop?.in ?? []).map((c) => known.get(c.id)).filter((y): y is Link => !!y && y.minutes >= from.minutes - 1e-6)[0];
  }
  return { at: p.s.time, goals: [...goals.map((o) => o.id), ...bill.monuments.map((m) => m.id)], best, minutes: links[0]?.minutes ?? 0, links, path, keep, hands, speed };
}
