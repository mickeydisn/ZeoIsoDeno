/**
 * What the mayor foresees: all that the age still asks for, when the city will have each thing at the pace it goes
 * today, and what holds it back. It is one count for everything, from the mines to the last piece of the great work: no
 * thing and no trade has a rule of its own. What is slowest comes first, and what to do for it is in means.ts.
 */
import { tableBuilds } from "../tableWork.ts";
import { placesOf } from "../conf.ts";
import { STORE_STACK } from "../stacks.ts";
import { currentObjective, holds } from "../objectives.ts";
import type { BuildDef, GameState, ObjectiveDef, Placed } from "../types.ts";
import { missingInput } from "../workshops.ts";
import type { Brain } from "./brain.ts";
import { pace, spent } from "./chain.ts";
import { HABITS } from "./habits.ts";
import { type Cause, type Link, NEVER, type Outlook } from "./outlook.ts";
import { makerOf, outs, wayTo } from "./plan.ts";
import { chain, tradeOf } from "./quarters.ts";

/** Minutes a new workshop takes before its first piece, and each research before it. */
const SETUP = 6, STUDY = 5;
/** The people of a trade that wait for one reason, from this share of them on: that is the cause. */
const MOST = 0.5;
/** Pieces in the reserves with which a workshop that lacks them waits for carriers. */
const HELD = 20;
/** Steps of the path at most. */
const DEEP = 8;

/** Seconds between two marks of what was made, and how long they are kept. */
const MARK = 60, WINDOW = 600;

/** What the city really made these last minutes. */
export class Gauge {
  private marks: { at: number; made: Record<string, number> }[] = [];

  look(s: GameState): void {
    const last = this.marks.at(-1);
    if (last && s.time - last.at < MARK) return;
    this.marks.push({ at: s.time, made: { ...s.stats.produced } });
    while (this.marks.length > 2 && s.time - this.marks[0].at > WINDOW) this.marks.shift();
  }

  /** Pieces in a minute; undefined: not watched long enough. */
  rate(item: string): number | undefined {
    const a = this.marks[0], b = this.marks.at(-1);
    return a && b && b.at - a.at >= 3 * MARK ? 60 * ((b.made[item] ?? 0) - (a.made[item] ?? 0)) / (b.at - a.at) : undefined;
  }
}

/** The quests of the age still to do, in their order: they are prepared all together. */
export function goalsOf(brain: Brain): ObjectiveDef[] {
  const { p } = brain, out: ObjectiveDef[] = [], next = new Map(p.rules.objectives.map((o) => [o.id, o]));
  for (let o = currentObjective(p.s, p.rules, "minute"); o && !out.includes(o); o = next.get(o.next ?? "") ?? null) {
    if (!ofAge(brain, o)) break;
    if (!holds(o.when, p.s, p.rules)) out.push(o);
  }
  return out;
}

/** Can it be done in this age? */
function ofAge({ p }: Brain, { when: w }: ObjectiveDef): boolean {
  if (w.type === "unlocked") return p.s.unlocks.includes(w.unlock) || !!chain(p, w.unlock);
  if (w.type === "built" || w.type === "grown") return p.def(w.build).age <= p.s.age;
  if (w.type === "produced") return p.rules.builds.some((b) => b.age <= p.s.age && outs(b, w.item) > 0) || !!p.recipe(w.item) || p.world.of(w.item).length > 0;
  return w.type !== "age";
}

/** The things each goal asks for, down to the raw ones: the first goal that wants each of them. */
function askedBy(brain: Brain, goals: ObjectiveDef[]): Map<string, { goal: string; rank: number }> {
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
const gives = (p: Brain["p"], q: Placed, item: string): boolean => outs(p.def(q.build), item) > 0 || tableBuilds(p.rules, q).some((b) => outs(b, item) > 0);

/** Those who make `item`, in the city or at its mines; a table counts only when nothing else makes it. */
export function makersOf({ p }: Brain, item: string): Placed[] {
  const all = p.s.placed.filter((q) => (!p.land.isOutpost(q) || (!!p.def(q.build).extractor && !!q.part)) && gives(p, q, item)), own = all.filter((q) => !p.def(q.build).tableOf);
  return own.length ? own : all;
}

/** Is a unit of this trade ordered in a quarter? How many. */
export function ordered({ p }: Brain, def: BuildDef): number {
  let n = 0;
  for (const q of p.s.placed) for (const u of q.grow?.order?.units ?? []) if (p.def(q.build).grows!.kinds.find((k) => k.id === u.kind)?.gives?.work?.build === def.id) n += u.n;
  return n;
}

/** Why `item` does not come faster. */
export function causeOf(brain: Brain, item: string, makers = makersOf(brain, item)): { cause: Cause; by?: string } {
  const { p } = brain;
  if (!makers.some((q) => q.built)) {
    const def = makers[0] ? p.def(makers[0].build) : makerOf(p, item)?.def;
    if (makers.length || (def && ordered(brain, def))) return { cause: "site", by: def!.id };
    if (!def) return { cause: "nobody_makes" };
    const gate = wayTo(p, def)?.gates[0];
    return gate ? { cause: "research", by: gate.id } : { cause: "nobody_makes", by: def.id };
  }
  const stand = makers.filter((q) => q.built), live = stand.filter((q) => !spent(p, q) && q.empty !== "plants_gone"), ids = new Set(stand.map((q) => q.id));
  if (!live.length) return { cause: "spent" };
  const crew = p.s.citizens.filter((z) => z.job !== null && ids.has(z.job)), codes = new Map<string, number>();
  for (const z of crew) if (z.why) codes.set(z.why.code, (codes.get(z.why.code) ?? 0) + 1);
  const waits = (...list: string[]) => list.reduce((n, c) => n + (codes.get(c) ?? 0), 0) > MOST * crew.length;
  // (what each post says of its own plants: few_rocks, few_flax…)
  const bare = [...codes.keys()].filter((c) => c.startsWith("few_") || c.startsWith("plants_"));
  if (waits("no_power")) return { cause: "power", by: stand[0].build };
  if (live.every((q) => q.enough)) return { cause: "enough" };
  // most of them stand empty and the reserves have none of it: that is what lacks, by night as by day, not one more workshop
  const bareOf = live.flatMap((q) => {
    const w = p.def(q.build).workshop, no = w && missingInput(q, w);
    return no && p.stored(no) <= HELD ? [no] : [];
  });
  if (bareOf.length > live.length / 2) return { cause: "input", by: bareOf[0] };
  if (waits(...bare)) return { cause: "spent" };
  // the reserve they go to has no place for it, whatever room there is elsewhere (at night: what the day has shown)
  const trade = tradeOf(p.def(stand[0].build));
  if (brain.crammed(item) || waits("reserve_full", "store_kind_full", "store_age_full") || brain.daily.note.needs.some((n) => n.kind === "stuffed" && n.trade === trade)) return { cause: "room", by: stand[0].build };
  if (waits("output_full")) return p.roomOf(item) < STORE_STACK ? { cause: "room" } : { cause: "carriers", by: stand[0].build };
  if (waits("input_empty", "reserve_not_linked", "no_relay")) {
    const no = stand.map((q) => p.def(q.build).workshop && missingInput(q, p.def(q.build).workshop!)).find((x) => x);
    if (no) return p.stored(no) > HELD ? { cause: "carriers", by: stand[0].build } : { cause: "input", by: no };
  }
  const places = live.reduce((n, q) => n + placesOf(p.def(q.build), q), 0);
  if (crew.length < places * 0.7) return { cause: "hands", by: stand[0].build };
  return { cause: "places", by: stand[0].build };
}

/** Everything still to make, with its time and its cause. */
export function forecast(brain: Brain, goals: ObjectiveDef[]): Outlook {
  const { p, bill } = brain, asked = askedBy(brain, goals), known = new Map<string, Link>();
  const link = (item: string, seen: string[]): Link | null => {
    const need = bill.need.get(item) ?? 0, was = known.get(item);
    if (was || !need || seen.includes(item)) return was ?? null;
    const makers = makersOf(brain, item), stand = makers.filter((q) => q.built), def = stand[0] ? p.def(stand[0].build) : makerOf(p, item)?.def;
    // by hand: what it is made of counts for itself
    if (!def) return null;
    const live = stand.filter((q) => !spent(p, q) && q.empty !== "plants_gone"), places = live.reduce((n, q) => n + placesOf(p.def(q.build), q), 0);
    const why = causeOf(brain, item, makers), rate = ["power", "spent"].includes(why.cause) ? Math.max(0, brain.gauge.rate(item) ?? 0) : places * pace(brain, def, item);
    let minutes = rate ? need / rate : SETUP + need / Math.max(0.1, 2 * outs(def, item) * HABITS.realPace);
    if (!stand.length) minutes += STUDY * (wayTo(p, def)?.gates.length ?? 0);
    if (!rate && stand.length) minutes = NEVER;
    // a chain goes at the pace of its slowest part
    const first = (def.workshop?.in ?? []).map((c) => link(c.id, [...seen, item])).filter((x) => x).sort((a, b) => b!.minutes - a!.minutes)[0];
    if (first && first.minutes > minutes) minutes = first.minutes;
    const at = asked.get(item) ?? { goal: "", rank: goals.length }, out: Link = { item, need, have: p.have(item), rate, minutes: Math.min(NEVER, minutes), ...why, ...at };
    known.set(item, out);
    return out;
  };
  for (const item of bill.need.keys()) link(item, []);
  // the people the great work waits for, its last stage included, come one by one
  const people = brain.lastPeople() - brain.people();
  if (people > 0) {
    const every = p.rules.settings.arrivalEvery / 60, beds = brain.beds() > brain.people();
    known.set("people", { item: "people", need: people, have: brain.people(), rate: beds ? 1 / every : 0, minutes: Math.min(NEVER, people * every), cause: beds ? "hands" : "places", by: brain.daily.larder().share ? "food" : "beds", goal: bill.monuments[0]?.id ?? "", rank: goals.length });
  }
  const links = [...known.values()].sort((a, b) => b.minutes - a.minutes || a.rank - b.rank);
  const best = Math.max(HABITS.ahead, [...bill.minutes.values()].reduce((n, m) => n + m, 0) / Math.max(1, brain.people() * 0.7));
  const path: string[] = [];
  for (let x: Link | undefined = links.find((l) => l.item !== "people" && l.cause !== "enough"); x && !path.includes(x.item) && path.length < DEEP;) {
    path.push(x.item);
    const from: Link = x, def = makerOf(p, from.item)?.def;
    // what it waits for, else the part of it that is as slow
    x = (from.cause === "input" ? known.get(from.by!) : undefined) ?? (def?.workshop?.in ?? []).map((c) => known.get(c.id)).filter((y): y is Link => !!y && y.minutes >= from.minutes - 1e-6)[0];
  }
  return { at: p.s.time, goals: [...goals.map((o) => o.id), ...bill.monuments.map((m) => m.id)], best, minutes: links[0]?.minutes ?? 0, links, path };
}
