/**
 * What the mayor can do to have more of a thing, whatever it is: it looks at why it does not come faster (forecast.ts),
 * takes the first answer that can be done, and remembers it. One that brought nothing after a while is left aside and
 * the next one is tried; when none is left it says so, with the cause.
 */
import { placesOf } from "../../conf.ts";
import type { BuildDef } from "../../types.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { spent } from "../know/chain.ts";
import { causeOf, makersOf, ordered } from "../know/forecast.ts";
import { HABITS } from "../know/habits.ts";
import type { Cause, Link } from "../know/outlook.ts";
import { makerOf, wayTo } from "../know/plan.ts";
import { power, warm } from "./power.ts";
import type { Act, Pay } from "../act/option.ts";
import { camp } from "./camps.ts";
import { serve } from "./carriers.ts";
import { homes } from "./homes.ts";
import { nursery, paired, sown } from "./nurseries.ts";
import { farPile, pit, trade } from "./posts.ts";
import { halls, store, storeBy } from "./stores.ts";
import { outs } from "../../rules/lookup.ts";

/** An act; a text: why nothing can be done; null: it is in hand already. */
export type Answer = Act | string | null;

/** Steps up a chain, and quarters of one sort for a machine that stands in the dark. */
const DEEP = 8;

/** What the player reads of each cause. */
export const SAYS: Record<Cause, string> = {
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
  private get tries() {
    return this.b.memory.tries;
  }

  /** `helped`: lets go an act that did not help the need in hand (needs.ts). */
  constructor(private b: Knowledge, private helped: (act: Act | null) => Act | null) {}

  /** What brings more of `item`, as an act; when nothing can be done, why is written down for the council. */
  act(item: string, gap?: number): Act | null {
    const { unsure } = this.b.daily.note, a = this.bring(item, gap);
    if (typeof a !== "string") return delete unsure[`manque ${item}`], a;
    unsure[`manque ${item}`] = `je ne sais pas quoi faire : ${a}`;
    return null;
  }

  /** What brings more of `item`. `gap`: how many times too slow it is, at least. */
  bring(item: string, gap = 1, seen: string[] = []): Answer {
    if (seen.includes(item) || seen.length > DEEP) return `la chaîne tourne en rond : ${[...seen, item].join(", ")}`;
    const { b } = this, { p } = b, why = causeOf(b, item), path = [...seen, item];
    const makers = makersOf(b, item), def = makers[0] ? p.def((makers.find((q) => q.built) ?? makers[0]).build) : makerOf(p, item)?.def;
    if (!def) return p.recipe(item) || p.world.of(item).length ? null : "rien ne le fabrique à cet âge";
    // what is on its way has its chance; far too slow, several come at once
    if (["places", "spent"].includes(why.cause) && ordered(b, def) >= Math.min(HABITS.lever.atOnce, Math.max(1, Math.floor(gap)))) return null;
    let up: Answer | undefined;
    for (const act of this.ways(why.cause, why.by, def, item, path, (x) => up = x)) {
      // a level may take days: the next answer is looked at, and it is only waited for when there is none
      if (act?.do === "wait" && act.level) {
        up ??= null;
        continue;
      }
      if (act && act.do === "wait") return null;
      if (act && this.fresh(item, act)) return this.kept(item, act);
    }
    if (up !== undefined) return typeof up === "string" ? up : null;
    return ["site", "enough", "input", "hands"].includes(why.cause) ? null : `${SAYS[why.cause]}${this.said(item)}`;
  }

  /** All that makes it at this age, what stands first, then what brings the most: a mine and a picker of the same thing. `closed`: those a research has still to open. */
  private others(def: BuildDef, item: string, closed = false): BuildDef[] {
    const { p } = this.b;
    return p.rules.builds.filter((d) => d !== def && !d.tableOf && d.age <= p.s.age && outs(d, item) > 0 && !!wayTo(p, d) && wayTo(p, d)!.gates.length > 0 === closed).sort((a, b) => outs(b, item) - outs(a, item));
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
        yield trade(b, def, wide);
        if (def.extractor) yield* this.land(def, item);
        // (the usual way finds no place, or came to nothing: any other that makes it, its research too)
        for (const d of [...this.others(def, item), ...this.others(def, item, true)]) yield trade(b, d, d.extractor ? 4 : 2);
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
        yield* power(p);
        yield* warm(p, def);
        // no engine finds its place beside them: the machine again, in a quarter that has room for both
        yield trade(b, def, HABITS.lever.sorts);
        return;
      case "carriers":
        yield serve(b, by!, this.helped);
        return;
      case "room":
        yield farPile(b, item);
        yield storeBy(b, item);
        yield store(b, item);
        // the far piles are full of it and the city has none: more of it nearer
        if (!def.extractor || !b.low(item)) return;
        yield* this.land(def, item);
        for (const d of this.others(def, item)) yield trade(b, d, 4);
        return;
      case "hands":
        // the people who are free go first (crews.ts); nobody is: more of them
        if (b.free() <= HABITS.act.free && b.beds() <= b.people()) yield homes(b, b.farthest());
        return;
      case "spent":
        yield paired(b, item);
        yield* this.land(def, item);
        yield trade(b, def, wide);
        for (const d of this.others(def, item)) yield trade(b, d, d.extractor ? 4 : 2);
        return;
      case "places":
        yield farPile(b, item);
        yield paired(b, item);
        if (def.extractor && b.low(item) && p.s.age >= HABITS.lever.farFrom) yield* this.land(def, item);
        yield trade(b, def, Math.max(wide, b.free() >= HABITS.lever.crowd ? HABITS.lever.crowdPlaces : 0));
        if (def.extractor) yield* this.land(def, item);
        for (const d of this.others(def, item)) yield trade(b, d, d.extractor ? 4 : 2);
        // no quarter takes one more: more hands at those there are
        yield halls(b);
    }
  }

  /** What the land gives: where there is still some, however far; else what makes it grow again. */
  private *land(def: BuildDef, item: string): Generator<Act | null> {
    const { b } = this, far = b.p.s.age >= HABITS.lever.farFrom;
    // (a camp that asks for the very thing nobody has any more opens nothing: it is sown first)
    const farther = camp(b, item), closed = farther?.do === "pay" && b.p.lacks(farther.cost) === item;
    if (far && !closed) yield farther;
    yield nursery(b, item, true, HABITS.lever.replant);
    // (nothing is left about any of those who pick it: a field of its own before one more of them)
    if (!far && !closed && makersOf(b, item).every((q) => spent(b.p, q))) yield farther;
    yield trade(b, def, 4);
    yield pit(b, def);
    if (!far && !closed) yield farther;
    yield sown(b, item);
  }

  /** Not one that found no place a moment ago, nor one that brought nothing. */
  private fresh(item: string, act: Act): boolean {
    if (act.do !== "pay") return true;
    const { b } = this, now = b.p.s.time;
    if (b.memory.barred(act)) return false;
    const list = this.tries[item] = (this.tries[item] ?? []).filter((t) => now - t.at < HABITS.lever.proof + HABITS.lever.aside), last = list.filter((t) => t.what === act.what).at(-1);
    if (!last || now - last.at < HABITS.lever.proof) return true;
    // (nothing makes it, stands or is ordered: the last order came to nothing, and nothing can be judged by it)
    if (now - last.at > HABITS.lever.lostAfter && this.adds(act, item) && !makersOf(b, item).length) return true;
    // (all those who make it are at work: one more place is worth trying, whatever came of the last one)
    if (this.adds(act, item) && this.strained(item)) return true;
    return (b.gauge.rate(item) ?? Infinity) > last.rate * HABITS.lever.helped;
  }

  /** Is this act one more place for those who make `item`? */
  private adds(act: Pay, item: string): boolean {
    const { p } = this.b;
    // a quarter founded for it, that others filled since: one more is worth trying too
    if (act.sort === "quarter") return !!p.def(act.build!).grows?.kinds.some((k) => k.gives?.work && outs(p.def(k.gives.work.build), item) > 0);
    const work = act.sort === "piece" ? p.def(act.build!).grows!.kinds.find((k) => k.id === act.kind)?.gives?.work?.build : undefined;
    return !!work && outs(p.def(work), item) > 0;
  }

  /** Are all the places that make it taken, by people who have work there? */
  private strained(item: string): boolean {
    const { b } = this, { p } = b, makers = makersOf(b, item).filter((q) => q.built && !spent(p, q)), ids = new Set(makers.map((q) => q.id));
    const idle = p.s.citizens.filter((z) => z.job !== null && ids.has(z.job) && ["input_empty", "output_full", "enough_stock", "plants_regrow"].includes(z.why?.code ?? "")).length;
    return makers.length > 0 && !idle && makers.every((q) => b.crew(q) >= placesOf(p.def(q.build), q));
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
    // what it takes to have it is counted back from the goal: sooner when it would be late, it can wait when there is time
    const soon = x.slack === undefined ? 1 : 1 - (1 - HABITS.lever.leisure) * Math.min(1, Math.max(0, x.slack) / HABITS.lever.aheadOf);
    if (x.cause === "nobody_makes" || x.cause === "research") return order * soon;
    // what was really made, beside what the graph asks for, says more than the places that stand
    const behind = x.real !== undefined && x.have < x.keep && x.want > 0 ? 1 - x.real / x.want : 0;
    return order * Math.max(0, behind * soon, 1 - best / Math.max(1, x.minutes));
  }
}
