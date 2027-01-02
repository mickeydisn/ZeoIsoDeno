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
import { makerOf } from "../know/plan.ts";
import type { Act, Pay } from "../act/option.ts";
import { outs } from "../../rules/lookup.ts";
import { type Answer, answers, type Want } from "./lever.ts";
import { venture } from "./villages.ts";
import { WAYS } from "./ways.ts";

/** Steps up a chain. */
const DEEP = 8;

/** What the player reads of each cause. */
export const SAYS: Record<Cause, string> = {
  nobody_makes: "rien ne le fabrique et aucun quartier ne peut accueillir son atelier",
  research: "sa recherche ne peut pas se faire",
  site: "son atelier est commandé mais ne sort pas de terre",
  input: "ses ateliers attendent",
  power: "son quartier manque de courant, et aucune génératrice ni ligne ne peut y remédier",
  carriers: "ses ateliers attendent des porteurs",
  spent: "il n'y a plus rien à prendre autour des postes, et aucun autre gisement connu ni atteignable",
  cut: "sa mine est loin de toute rue et aucune voie ne la relie encore",
  hands: "personne n'est libre pour ses postes",
  seats: "des postes restent vides, leur équipe suffit pour l'instant",
  places: "aucun poste de plus ne trouve de place, ni ici ni sur un autre gisement connu",
  enough: "ses postes ont assez produit pour l'instant",
  room: "les réserves n'ont plus de place pour lui",
};

export class Means {
  private get tries() {
    return this.b.memory.tries;
  }

  /** `helped`: lets go an act that did not help the need in hand (needs.ts). */
  constructor(private b: Knowledge, private helped: (act: Act | null) => Act | null) {}

  /** The cause of each thing looked at last. */
  private causes = new Map<string, string>();

  /** What brings more of `item`, as an act; when there is none, why is noted for the wish that asked. */
  act(item: string, gap?: number): Act | null {
    const a = this.bring(item, gap);
    if (a && typeof a !== "string") return a;
    this.b.noted = { code: this.causes.get(item) ?? "loop", detail: a ?? "rien de plus à faire pour l'instant" };
    return null;
  }

  /** What brings more of `item`. `gap`: how many times too slow it is, at least. */
  bring(item: string, gap = 1, seen: string[] = []): Answer {
    if (seen.includes(item) || seen.length > DEEP) return `la chaîne tourne en rond : ${[...seen, item].join(", ")}`;
    // the outposts are one more way to have it, taken when it is the better one
    const own = this.town(item, gap, seen), far = venture(this.b, item, own, (act) => this.fresh(item, act));
    return far === undefined ? own : far && this.kept(item, far);
  }

  /** The same, by the city alone. */
  private town(item: string, gap: number, seen: string[]): Answer {
    const { b } = this, { p } = b, why = causeOf(b, item), path = [...seen, item];
    this.causes.set(item, why.cause);
    const makers = makersOf(b, item), def = makers[0] ? p.def((makers.find((q) => q.built) ?? makers[0]).build) : makerOf(p, item)?.def;
    if (!def) return p.recipe(item) || b.wild(item) ? null : "rien ne le fabrique à cet âge";
    // what is on its way has its chance; far too slow, several come at once
    if (["places", "spent"].includes(why.cause) && ordered(b, def) >= Math.min(HABITS.lever.atOnce, Math.max(1, Math.floor(gap)))) return null;
    let up: Answer | undefined;
    const want: Want = {
      item,
      by: why.by,
      def,
      gap,
      fresh: this.helped,
      up: (to) => {
        const act = up = this.bring(to, 1, path);
        return typeof act === "string" ? null : act;
      },
    };
    for (const act of answers(b, WAYS[why.cause], want)) {
      // a level may take days: the next answer is looked at, and it is only waited for when there is none
      if (act?.do === "wait" && act.level) {
        up ??= null;
        continue;
      }
      if (act && act.do === "wait") return null;
      if (act && this.fresh(item, act)) return this.kept(item, act);
    }
    if (up !== undefined) return typeof up === "string" ? up : null;
    return ["site", "enough", "input", "hands", "seats"].includes(why.cause) ? null : `${SAYS[why.cause]}${this.said(item)}`;
  }

  /** Not one that found no place a moment ago, nor one that brought nothing. */
  private fresh(item: string, act: Act): boolean {
    if (act.do !== "pay") return true;
    const { b } = this, now = b.p.s.time;
    if (b.memory.barred(act)) return false;
    const list = this.tries[item] = (this.tries[item] ?? []).filter((t) => now - t.at < HABITS.lever.proof + HABITS.lever.aside);
    // (what only helps those who make it, power say, is judged for its own quarter)
    const last = list.filter((t) => t.what === act.what && (t.quarter === act.at || this.adds(act, item))).at(-1);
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
      if (done) (tries[item] ??= []).push({ what: act.what, quarter: act.at, at: b.p.s.time, rate: b.gauge.rate(item) ?? 0 });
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
