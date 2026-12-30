/**
 * The mayor gets itself out of a block, as a player would. When what it wants first lacks for minutes and no more of it
 * comes (know/blocked.ts), it goes down the chain from that thing to what it is made of, lists all that the game lets it
 * do there, tries one, and looks whether it helped. If not it is undone and the next one is tried. What helped is tried
 * first the next time. No thing, no building and no cause has a rule of its own here: only the ways a hand can act.
 */
import { placesOf } from "../../conf.ts";
import { takesHands } from "../../work/handHelp.ts";
import { inCapOf } from "../../goods/workshopStock.ts";
import type { BuildConfSet, Placed, Stack } from "../../types.ts";
import { missingInput } from "../../work/workshops.ts";
import { Blocked, byLuck } from "../know/blocked.ts";
import { spent } from "../know/chain.ts";
import { causeOf, makersOf } from "../know/forecast.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { outs } from "../../rules/lookup.ts";
import type { Choice } from "../know/outlook.ts";
import { Hands } from "./hands.ts";
import type { Steps } from "./steps.ts";

/** Steps down a chain at most. */
const DEEP = 4;
/** Seconds the hands help at one place. */
const HELP = 30;

/** One way out: `way` is its sort (what is learnt is learnt of the sort), `what` tells it, `gauge` rises when it helps. */
interface Move {
  way: string;
  what: string;
  run: () => Steps<boolean>;
  gauge: () => number;
}

/** A way out under trial. */
interface Trial {
  item: string;
  move: Move;
  at: number;
  before: number;
}

export class Unstick {
  readonly blocked: Blocked;
  private trial: Trial | null = null;

  /** `goal`: the price of the first wish that lacks something; `tell`: the journal. */
  constructor(private b: Knowledge, private goal: () => Stack[] | undefined, private tell: (c: Choice) => void) {
    this.blocked = new Blocked(() => b.p.s.time);
  }

  /** Looks at what lacks, judges the last try, and tries another. True: the hands did something. */
  *tend(): Steps<boolean> {
    const { b } = this, { p } = b, watched = this.watched(), stuck = watched.filter((x) => this.blocked.look(x.item, x.n, x.have))[0];
    this.judge();
    if (p.saves.length && !this.blocked.lacks(p.saves[0].id)) p.saves = [];
    if (!stuck || this.trial) return false;
    const { item, act } = stuck;
    const { unsure } = b.daily.note, tried = b.memory.at(`blocked ${item}`);
    const list = byLuck(this.moves(item, act), b.memory.ways).filter((m) => !b.memory.rests(`way ${m.what}`, HABITS.act.wayAgain));
    for (const move of list) {
      b.memory.mark(`way ${move.what}`);
      const before = move.gauge();
      if (!(yield* move.run())) continue;
      b.memory.mark(`blocked ${item}`);
      this.trial = { item, move, at: p.s.time, before };
      this.tell({ at: p.s.time, why: `bloqué ${item}`, what: move.what, worth: 1, done: true });
      delete unsure[`bloqué ${item}`];
      return true;
    }
    const cause = p.rules.items.some((x) => x.id === item) ? ` (${causeOf(b, item).cause})` : "";
    unsure[`bloqué ${item}`] = `je ne sais pas quoi faire : rien n'avance depuis ${Math.round(this.blocked.since(item) / 60)} min${cause}${tried > 0 ? ", tout ce qui est permis a été essayé" : ", rien n'est permis"}`;
    this.blocked.moved(item);
    return false;
  }

  /** What must not lack for long: what the first wish waits for, then the end of the chain that holds the age back, of which none is made at all. */
  private watched(): { item: string; act: string; n: number; have: number }[] {
    const { b } = this, { p } = b, lack = b.lacking, known = (id: string) => p.rules.items.some((x) => x.id === id), out = [];
    if (lack?.item) {
      // (what finds no place is no thing: its name says which)
      if (known(lack.item)) out.push({ item: lack.item, act: lack.what, n: this.goal()?.find((c) => c.id === lack.item)?.n ?? 1, have: p.have(lack.item) });
      else out.push({ item: `${lack.item} ${lack.what}`, act: lack.what, n: 1, have: 0 });
    }
    const end = b.outlook?.links.find((l) => l.item === b.outlook!.path.at(-1));
    if (end && !["enough", "research"].includes(end.cause) && (end.slack ?? 0) < 0 && end.item !== lack?.item) out.push({ item: end.item, act: end.by ?? end.item, n: Math.min(20, end.need), have: p.s.stats.produced[end.item] ?? 0 });
    return out;
  }

  /** Did the last try help? What did not is undone; what did is kept for its time, and remembered. */
  private judge(): void {
    const { trial, b } = this;
    if (!trial) return;
    const gone = !this.blocked.lacks(trial.item), helped = gone || trial.move.gauge() > trial.before;
    if (!helped && b.p.s.time - trial.at < HABITS.act.wayProof) return;
    const t = b.memory.ways[trial.move.way] ??= { n: 0, ok: 0 };
    t.n++;
    if (helped) t.ok++, this.blocked.moved(trial.item), b.memory.unmark(`way ${trial.move.what}`);
    else b.holds.clear(), b.p.saves = [];
    this.trial = null;
  }

  // ---------- all that can be tried ----------

  private moves(item: string, act: string): Move[] {
    if (!this.b.p.rules.items.some((x) => x.id === item)) return [this.again(act), this.aside(act)];
    const out: Move[] = [], seen = new Set<string>(), goal = this.goal() ?? [];
    let level = [{ item, n: goal.find((c) => c.id === item)?.n ?? 1 }];
    for (let depth = 0; depth < DEEP && level.length; depth++) {
      const next: Part[] = [];
      for (const c of level) {
        if (seen.has(c.item)) continue;
        seen.add(c.item);
        out.push(...this.about(c.item, c.n));
        // what those who make it lack, or what the first of them would be made of
        const makers = makersOf(this.b, c.item).filter((q) => q.built);
        for (const q of makers) {
          const w = this.b.p.def(q.build).workshop, no = w && missingInput(q, w);
          if (no) next.push({ item: no, n: 2 * (w.in.find((x) => x.id === no)?.n ?? 1) });
        }
      }
      level = next;
    }
    return [...out, this.again(act), this.aside(act)];
  }

  /** What the hands and the orders can do for this thing. */
  private *about(item: string, n: number): Generator<Move> {
    const { b } = this, { p } = b, name = p.rules.items.find((x) => x.id === item)!.name, have = () => p.have(item), made = () => p.s.stats.produced[item] ?? 0;
    const want = Math.max(n, 2), makers = makersOf(b, item).filter((q) => q.built), live = makers.filter((q) => !spent(p, q)), shops = live.filter((q) => p.def(q.build).workshop);
    // it lies somewhere: the hands go and take it, and keep it for what waits
    const lies = p.s.placed.filter((q) => q.built && Hands.in(q.store, item) > 0 && !p.depots().includes(q));
    if (lies.length) {
      yield { way: "fetch", what: `va chercher ${name}`, gauge: () => Math.max(p.held(item), made()), run: () => this.keep(item, want, () => p.take(item, want, lies)) };
    }
    // somebody holds it far away: they are told to bring it
    const pickers = makers.filter((q) => p.def(q.build).extractor && p.crew(q.id).some((z) => z.carry?.id === item));
    if (pickers.length) yield this.hold("call", `rappelle ceux qui portent ${name}`, pickers, () => ({ off: true }), HABITS.act.wayCall, have);
    if (p.world.of(item).length) yield { way: "pick", what: `ramasse ${name}`, gauge: have, run: () => this.keep(item, want, () => p.pick(item, want)) };
    const r = p.recipe(item), times = r ? Math.ceil(want / r.out.n) : 0;
    if (r && !p.lacks(r.in.map((c) => ({ id: c.id, n: c.n * times })))) yield { way: "craft", what: `fabrique ${name}`, gauge: have, run: () => this.keep(item, want, () => p.craft(r.id, times)) };
    // its workshop waits for what the city has
    const dry = shops.flatMap((q) => {
      const no = missingInput(q, p.def(q.build).workshop!);
      return no && p.have(no) > 0 ? [{ q, no }] : [];
    })[0];
    if (dry) yield { way: "feed", what: `nourrit ${p.def(dry.q.build).name}`, gauge: made, run: () => this.feed(dry.q, dry.no) };
    const slow = shops.find((q) => takesHands(p.rules, p.def(q.build), q) && !missingInput(q, p.def(q.build).workshop!));
    if (slow) yield { way: "help", what: `aide ${p.def(slow.build).name}`, gauge: made, run: () => p.help(slow, HELP) };
    // more people where it is made, before all the others
    const thin = live.filter((q) => q.conf?.off || b.crew(q) < placesOf(p.def(q.build), q) || q.enough);
    if (thin.length) yield this.hold("staff", `met du monde pour ${name}`, thin, (q) => ({ off: false, crew: placesOf(p.def(q.build), q), priority: 2, ...(p.def(q.build).workshop || p.def(q.build).extractor ? { stopAt: Math.max(q.conf?.stopAt ?? 0, 2 * have() + want) } : {}) }), HABITS.act.wayProof, made);
    // others eat it
    const rivals = p.s.placed.filter((q) => q.built && !q.conf?.off && p.def(q.build).workshop?.in.some((c) => c.id === item) && !outs(p.def(q.build), item));
    if (rivals.length) yield this.hold("rivals", `arrête ceux qui prennent ${name}`, rivals, () => ({ off: true }), HABITS.act.wayProof, have);
    // it is promised to others
    const promised = p.s.placed.filter((q) => q.grow?.order && !q.grow.order.paid?.length && (q.grow.grown.length > 0) && this.owes(q, item));
    const saved = [...b.memory.savings].filter(([, s]) => s.cost.some((c) => c.id === item) && s.cost !== this.goal());
    if (promised.length || saved.length) {
      yield {
        way: "release",
        what: `annule ce qui réserve ${name}`,
        gauge: have,
        run: () => {
          for (const [key] of saved) b.memory.savings.delete(key);
          for (const q of promised) p.send({ type: "growOrder", id: q.id, units: [] });
          return now(true);
        },
      };
    }
  }

  /** Does the order of this quarter wait for it? */
  private owes(q: Placed, item: string): boolean {
    const kinds = this.b.p.def(q.build).grows!.kinds;
    return !!q.grow!.order!.units.some((u) => kinds.find((k) => k.id === u.kind)?.cost?.some((c) => c.id === item));
  }

  /** The places that were refused are looked at again, all of them. */
  private again = (act: string): Move => ({
    way: "again",
    what: `cherche encore une place : ${act}`,
    gauge: () => 0,
    run: () => {
      this.b.memory.forgive();
      this.b.p.land.bad.clear();
      return now(true);
    },
  });

  /** Another wish first: this one is left for a while. */
  private aside = (act: string): Move => ({ way: "aside", what: `laisse de côté : ${act}`, gauge: () => 0, run: () => (this.b.memory.leave(act.replace(/ \(.*\)$/, "")), now(true)) });

  /** What was found stays in the bag until what waits for it is paid. */
  private *keep(item: string, n: number, work: () => Steps<unknown>): Steps<boolean> {
    const { p } = this.b, before = p.held(item);
    yield* p.empty([{ id: item, n }]);
    yield* work();
    if (p.held(item) <= before) return false;
    p.saves = [{ id: item, n }];
    return true;
  }

  private *feed(q: Placed, item: string): Steps<boolean> {
    const { p } = this.b, n = inCapOf(p.s, p.rules, q, item) - Hands.in(q.input, item);
    yield* p.empty([{ id: item, n }]);
    yield* p.take(item, n);
    if (!p.held(item)) return false;
    yield* p.walkTo(q, 2);
    return p.send({ type: "deposit", id: q.id, item, n: Math.min(n, p.held(item)) }).some((e) => e.type === "deposited");
  }

  /** The settings of these buildings for a while: who shares the people (crews.ts) respects them. */
  private hold(way: string, what: string, list: Placed[], set: (q: Placed) => BuildConfSet, seconds: number, gauge: () => number): Move {
    return {
      way,
      what,
      gauge,
      run: () => {
        const { b } = this, until = b.p.s.time + seconds;
        for (const q of list) b.holds.set(q.id, { set: set(q), until }), b.setting(q.id, {});
        return now(list.length > 0);
      },
    };
  }
}

/** A thing of the chain, and how much of it. */
type Part = { item: string; n: number };

// deno-lint-ignore require-yield
function* now(done: boolean): Steps<boolean> {
  return done;
}
