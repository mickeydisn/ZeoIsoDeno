/**
 * What the mayor can do to have more of a thing, whatever it is: it looks at why it does not come faster (forecast.ts),
 * takes the first answer that can be done, and remembers it. One that brought nothing after a while is left aside and
 * the next one is tried; when none is left it says so, with the cause.
 */
import { placesOf } from "../conf.ts";
import type { BuildDef } from "../types.ts";
import { type Brain } from "./brain.ts";
import { causeOf, makersOf, ordered } from "./forecast.ts";
import { HABITS } from "./habits.ts";
import type { Cause, Link } from "./outlook.ts";
import { makerOf, outs, wayTo } from "./plan.ts";
import { power } from "./power.ts";
import type { Act } from "./quarters.ts";

/** An act; a text: why nothing can be done; null: it is in hand already. */
export type Answer = Act | string | null;

/** What was done for a thing: when, and how much of it came then. */
export interface Try {
  what: string;
  at: number;
  rate: number;
}

/** Seconds before an answer is judged, and those one that brought nothing is left aside. */
const PROOF = 900, ASIDE = 3600;
/** More of it than before by this share: the answer helped. */
const HELPED = 1.1;
/** Steps up a chain, and quarters of one sort for a machine that stands in the dark. */
const DEEP = 8, SORTS = 10;
/** Places ordered at once for one thing, at most. */
const AT_ONCE = 4;

/** What the player reads of each cause. */
const SAYS: Record<Cause, string> = {
  nobody_makes: "rien ne le fabrique et aucun quartier ne peut accueillir son atelier",
  research: "sa recherche ne peut pas se faire",
  site: "son atelier est commandé mais ne sort pas de terre",
  input: "ses ateliers attendent",
  power: "ses machines n'ont pas d'énergie et aucun moteur ne trouve de place",
  carriers: "ses ateliers attendent des porteurs",
  spent: "il n'y a plus rien à prendre autour des postes, ni plus loin",
  hands: "personne n'est libre pour ses postes",
  places: "aucun poste de plus ne trouve de place",
  enough: "ses postes ont assez produit pour l'instant",
  room: "les réserves n'ont plus de place pour lui",
};

export class Means {
  /** What was done for each thing. */
  tries: Record<string, Try[]> = {};

  constructor(private b: Brain) {}

  /** What brings more of `item`. `gap`: how many times too slow it is, at least. */
  bring(item: string, gap = 1, seen: string[] = []): Answer {
    if (seen.includes(item) || seen.length > DEEP) return `la chaîne tourne en rond : ${[...seen, item].join(", ")}`;
    const { b } = this, { p } = b, why = causeOf(b, item), path = [...seen, item];
    const makers = makersOf(b, item), def = makers[0] ? p.def((makers.find((q) => q.built) ?? makers[0]).build) : makerOf(p, item)?.def;
    if (!def) return p.recipe(item) || p.world.of(item).length ? null : "rien ne le fabrique à cet âge";
    // what is on its way has its chance; far too slow, several come at once
    if (["places", "spent"].includes(why.cause) && ordered(b, def) >= Math.min(AT_ONCE, Math.max(1, Math.floor(gap)))) return null;
    let up: Answer | undefined;
    for (const act of this.ways(why.cause, why.by, def, item, path, (x) => up = x)) {
      if (act && act.do === "wait") return null;
      if (act && this.fresh(item, act)) return this.kept(item, act);
    }
    if (up !== undefined) return typeof up === "string" ? up : null;
    return ["site", "enough", "input", "hands"].includes(why.cause) ? null : `${SAYS[why.cause]}${this.said(item)}`;
  }

  /** All that makes it at this age, what stands first, then what brings the most: a mine and a picker of the same thing. */
  private others(def: BuildDef, item: string): BuildDef[] {
    const { p } = this.b;
    return p.rules.builds.filter((d) => d !== def && !d.tableOf && d.age <= p.s.age && outs(d, item) > 0 && wayTo(p, d)?.gates.length === 0).sort((a, b) => outs(b, item) - outs(a, item));
  }

  /** The answers to a cause, the best first. */
  private *ways(cause: Cause, by: string | undefined, def: BuildDef, item: string, path: string[], say: (a: Answer) => void): Generator<Act | null> {
    const { b } = this, { p } = b, wide = def.extractor ? 4 : 2;
    const up = (to: string): Act | null => {
      const act = this.bring(to, 1, path);
      say(act);
      return typeof act === "string" ? null : act;
    };
    switch (cause) {
      case "site":
      case "enough":
        return; // its pieces are links of their own (plan.ts counts what each order waits for)
      case "nobody_makes":
        yield b.trade(def, wide);
        if (def.extractor) yield* this.land(def, item);
        return;
      case "research": {
        const gates = wayTo(p, def)?.gates ?? [], first = gates.find((u) => (u.needs ?? []).every((n) => p.s.unlocks.includes(n))) ?? gates[0];
        // when nothing here gives what it costs, that first
        const no = first?.cost.find((c) => p.have(c.id) < c.n && !p.recipe(c.id) && !p.world.of(c.id).length && !makersOf(b, c.id).some((q) => q.built));
        yield no ? up(no.id) : gates.length ? { do: "study", gates } : null;
        return;
      }
      case "input":
        yield up(by!);
        return;
      case "power":
        yield* power(p, b);
        // no engine finds its place beside them: the machine again, in a quarter that has room for both
        yield b.trade(def, SORTS);
        return;
      case "carriers":
        yield b.serve(by!);
        return;
      case "room":
        yield b.storeBy(item);
        yield b.store(item);
        return;
      case "hands":
        // the people who are free go first (crews.ts); nobody is: more of them
        if (b.free() <= HABITS.free && b.beds() <= b.people()) yield b.homes(b.farthest());
        return;
      case "spent":
        yield b.paired(item);
        yield* this.land(def, item);
        yield b.trade(def, wide);
        for (const d of this.others(def, item)) yield b.trade(d, d.extractor ? 4 : 2);
        return;
      case "places":
        yield b.paired(item);
        if (def.extractor && b.low(item) && p.s.age >= HABITS.farFrom) yield* this.land(def, item);
        yield b.trade(def, Math.max(wide, b.free() >= HABITS.crowd ? HABITS.crowdPlaces : 0));
        if (def.extractor) yield* this.land(def, item);
        for (const d of this.others(def, item)) yield b.trade(d, d.extractor ? 4 : 2);
        // no quarter takes one more: more hands at those there are
        yield b.halls();
    }
  }

  /** What the land gives: where there is still some, however far; else what makes it grow again. */
  private *land(def: BuildDef, item: string): Generator<Act | null> {
    const { b } = this, far = b.p.s.age >= HABITS.farFrom;
    // (a camp that asks for the very thing nobody has any more opens nothing: it is sown first)
    const camp = b.camp(item), closed = camp?.do === "pay" && b.p.lacks(camp.cost) === item;
    if (far && !closed) yield camp;
    yield b.nursery(item, true, HABITS.replant);
    yield b.trade(def, 4);
    yield b.pit(def);
    if (!far && !closed) yield camp;
    yield b.sown(item);
  }

  /** Not one that found no place a moment ago, nor one that brought nothing. */
  private fresh(item: string, act: Act): boolean {
    if (act.do !== "pay") return true;
    const { b } = this, now = b.p.s.time;
    if (b.barred(act)) return false;
    const list = this.tries[item] = (this.tries[item] ?? []).filter((t) => now - t.at < PROOF + ASIDE), last = list.filter((t) => t.what === act.what).at(-1);
    if (!last || now - last.at < PROOF) return true;
    return (b.gauge.rate(item) ?? Infinity) > last.rate * HELPED;
  }

  /** The same act, remembered once it is done. */
  private kept(item: string, act: Act): Act {
    if (act.do !== "pay") return act;
    const { b, tries } = this;
    const run = function* () {
      const done = yield* act.run();
      if (done) (tries[item] ??= []).push({ what: act.what, at: b.p.s.time, rate: b.gauge.rate(item) ?? 0 });
      return done;
    };
    return { ...act, run };
  }

  private said(item: string): string {
    const list = [...new Set((this.tries[item] ?? []).map((t) => t.what))];
    return list.length ? ` ; déjà essayé : ${list.join(", ")}` : "";
  }

  /** Places of this trade that stand. */
  places = (def: BuildDef): number => this.b.p.s.placed.reduce((n, q) => n + (q.build === def.id ? placesOf(def, q) : 0), 0);

  /** How much one more place for this thing is worth, from 0 to 1: the part of its time it is late, sooner for what is asked first. */
  static late(x: Link, best: number, goals: number): number {
    if (x.cause === "enough") return 0;
    const order = 1 - 0.3 * x.rank / Math.max(1, goals);
    if (x.cause === "nobody_makes" || x.cause === "research") return order;
    return order * Math.max(0, 1 - best / Math.max(1, x.minutes));
  }
}
