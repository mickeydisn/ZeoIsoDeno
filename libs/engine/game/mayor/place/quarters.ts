/**
 * The quarters as the mayor sees them. Most single buildings are only pieces of a growing quarter now: to have a
 * kiln is to have a quarter that grows one. This file says how to get a piece (which quarter, which researches,
 * which price) and orders it, like a player at the window of a quarter: the piece itself when the size of the
 * quarter allows it, else a small piece that makes it bigger, else its next level, else another quarter.
 */
import { Ahead } from "./quarters/ahead.ts";
import { circular } from "./quarters/circle.ts";
import type { GrowKind } from "../../growing/types.ts";
import type { BuildDef, Placed, Point, Stack, UnlockDef } from "../../types.ts";
import { HABITS } from "../know/habits.ts";
import { beastless, served } from "../know/chain.ts";
import type { Hands } from "../act/hands.ts";
import { nets, powerOf, source } from "./currents.ts";
import type { Act, Study } from "../act/option.ts";
import { type Steps } from "../act/steps.ts";
import { growCost, kindOf, unitsOf } from "../../growing/lookup.ts";
import { addStacks } from "../act/stacks.ts";
import { type Way, chain, gatesOfBuild, gatesOf } from "./gates.ts";
import { growMissing } from "../../growing/pay.ts";
import { bedsNear, homesWanted, homesWithoutWork, walkSpan } from "../know/lodging.ts";

/** Blocks given back that are remembered. */
const LOST = 50;

export class Quarters extends Ahead {
  /**
   * One more unit among `ways`, the best first. `most`: quarters of one sort, at most. `near`: rather near this quarter, by the paths. Null: no way in this age.
   */
  more(ways: Way[], most = 1, near?: Placed): Act | null {
    const { p } = this;
    // a pen still waiting for its first beasts is not made bigger, nor doubled
    const idle = ways.find((w) => p.s.placed.some((q) => q.build === w.kind.gives?.work?.build && q.built && beastless(p.def(q.build), q)));
    if (idle) return { do: "wait", what: `${idle.grow.id} beasts` };
    const before = this.ahead(ways, near);
    if (before) return before;
    let wait: Act | null = null, study: Study | null = null, dear: Act | null = null, rise: Act | null = null, unsure: Act | null = null;
    const live = ways.filter((w) => gatesOf(p, w)?.length === 0);
    // where there is something to take; when there are quarters enough, wherever the kind has room
    const all = live.flatMap((w) => this.of(w.grow.id).filter((q) => !p.land.beyond(q) && !this.dark(q, w.kind)).map((q) => ({ w, q })));
    const full = live.every((w) => this.of(w.grow.id).length >= most);
    const fed = ({ w, q }: { w: Way; q: Placed }) => this.fed(q, w.kind);
    const stands = all.some(fed) || !full || live.some((w) => w.kind.near === "ore") ? all.filter(fed) : all.filter(({ w, q }) => !this.bare(q, w.kind));
    const ready = stands.filter(({ q }) => q.built && q.grow!.grown.length);
    for (const { w, q } of stands) if (!ready.some((r) => r.q === q)) wait ??= { do: "wait", what: `${w.grow.id} stands` };
    // many more are wanted: one more quarter rather than to wait, unless one has just been founded
    const surge = most >= HABITS.lever.surge, fresh = stands.length > ready.length || ready.some(({ q }) => this.units(q) < 3);
    const busy = ({ q }: { q: Placed }) => this.ordered(q) >= HABITS.lever.queue;
    // the quarters that have the branch of the piece first, then those with none: no second branch at random
    const apart = ({ w, q }: { w: Way; q: Placed }) => {
      const taken = this.room(q).quarter?.branches?.taken;
      return !w.kind.branch || taken?.includes(w.kind.branch) ? 0 : taken?.length ? 2 : 1;
    };
    // work and home go together: homes where workers lack them, work where beds are free (know/lodging.ts)
    const lodged = new Map(ready.length > 1 ? ready.map(({ w, q }) => [q, w.kind.gives?.beds ? -homesWanted(p, q) : w.kind.gives?.work && !bedsNear(p, q) ? 1 : 0]) : []);
    const off = ({ q }: { q: Placed }) => near ? walkSpan(p, q, near) : 0;
    // a workshop goes by the quarter nearest to its chain, in steps: within one, the quarters fill up
    const chains = new Map(ready.length > 1 ? live.map((w) => [w.kind.id, this.chain?.(w.kind)]) : []);
    const link = ({ w, q }: { w: Way; q: Placed }) => Math.floor((chains.get(w.kind.id)?.(q) ?? 0) / HABITS.lever.chainStep);
    // then the one with the least trades to spare
    const spare = new Map(ready.map(({ q }) => {
      const trades = this.room(q).quarter?.trades;
      return [q, trades ? trades.max - trades.used : 0];
    }));
    ready.sort((a, b) => apart(a) - apart(b) || lodged.get(a.q)! - lodged.get(b.q)! || off(a) - off(b) || link(a) - link(b) || spare.get(a.q)! - spare.get(b.q)!);
    // the piece itself, then what opens the way to it: a court, what it asks for, a key, a level
    for (const direct of [true, false]) {
      for (const x of ready) {
        if (x.q.rise) {
          wait ??= { do: "wait", what: `${x.w.grow.id} level`, level: true };
          continue;
        }
        if (x.w.kind.gives?.beds && this.keeps(x.q)) continue;
        if (this.noRoom(x.q, x.w.kind.id)) this.refuse(x.q, x.w.kind.id, "no room");
        if (this.noRoom(x.q, x.w.kind.id) || direct !== this.room(x.q).next.includes(x.w.kind.id)) continue;
        const act = this.next(x.q, x.w.kind.id);
        if (!act) continue;
        // behind its order, its ground is not known: a quarter that holds it now, or a new one, before waiting there
        if (act.do === "wait") unsure ??= act;
        // a research on the way: only when no quarter can grow without it
        else if (act.do === "study") {
          if (!study || (!this.ready(study.gates) && this.ready(act.gates))) study = act;
        }
        else if (act.do === "pay" && busy(x)) wait ??= { do: "wait", what: `${x.w.grow.id} grows` };
        // a way whose price waits for this very thing is none
        else if (act.do === "pay" && p.lacks(act.cost)) {
          if (!circular(p, act.cost, x.w.kind.gives?.work?.build ?? x.q.build)) dear ??= act;
        }
        // a level only when no other quarter takes it as it is
        else if (act.do === "pay" && act.sort === "level") rise ??= act;
        else return act;
      }
      if (wait && !surge) return wait;
    }
    if (rise) return rise;
    // the first idea waits for its price or for a level that rises, and no other can be paid now
    const later = wait ?? dear ?? (fresh ? unsure : null);
    // (a camp or a mine costs little: a new one rather than a level nobody can pay)
    const camps = (!wait || (wait.do === "wait" && wait.level)) && ways.every((w) => ["harvest", "mine"].includes(w.grow.grows!.family ?? ""));
    if (later && (camps ? false : !surge || fresh)) return later;
    // (a research whose price nobody makes yet may wait for what this very piece starts: one more quarter before it)
    if (study && this.ready(study.gates) && !later && this.priced(study.gates)) return study;
    // another quarter, the newest sort first
    for (const w of [...live].sort((a, b) => b.grow.age - a.grow.age)) {
      // those that stand have no way to this piece (their size, their branches, their trades): then one more
      const mine = this.of(w.grow.id);
      // a hamlet digs it far away: it grows by the trips of the mayor (act/hamlets.ts), one is enough
      if (mine.some((q) => p.land.beyond(q) && this.enough(q, w.kind.id))) continue;
      // its quarter makes no power: the current is brought to those that stand (lever/power.ts), one more would stand in the dark too
      if (mine.length && mine.every((q) => source(p, q, w.kind) === "dark")) continue;
      const useless = (q: Placed) => this.dark(q, w.kind) || this.units(q) > 0 || this.noRoom(q, w.kind.id) || this.why(q, w.kind.id) === "near" || (w.kind.near === "ore" && !this.fed(q, w.kind));
      const closed = most > 0 && mine.every((q) => q.grow!.grown.length && (!q.rise || camps) && useless(q));
      // the camps that stand only wait for a level nobody can pay: one more, once the last has grown a little
      const spread = camps && !!later && w.grow.grows!.family === "harvest" && mine.length < 2 * HABITS.lever.quarterSorts && mine.every((q) => this.units(q) >= 4);
      // the cap never closes the last way to an awaited trade
      const last = closed && this.wanted.has(w.kind.gives?.work?.build ?? "") && !mine.some((q) => this.accepts(q, w.kind.id));
      const awaited = this.wanted.has(w.kind.gives?.work?.build ?? ""), sorts = HABITS.lever.quarterSorts;
      const cap = closed ? Math.max(most, w.kind.near === "ore" ? HABITS.lever.mineQuarters : awaited ? 2 * sorts : sorts) : most;
      if (!spread && !last && mine.length >= cap) continue;
      // no place for one a moment ago: what those that stand can do, a level that waits for its price, is worth more
      if (later && this.missed?.({ what: w.grow.id, item: this.takes(w.kind)?.item })) continue;
      // homes: beside the posts where most live too far
      const beside = w.kind.gives?.beds ? near : undefined;
      // a machine whose quarter makes no current: by a pole, never in the dark (lever/power.ts)
      if (this.lights && powerOf(p, w.kind)?.needs && powerOf(p, w.kind)!.grid === "electric" && !w.grow.grows!.kinds.some((k) => powerOf(p, k)?.gives)) return later ?? this.lights(w.grow.id);
      const act = this.place(w.grow, this.takes(w.kind)?.item, beside ?? this.feeds?.(w.kind) ?? this.pulls?.(w.grow) ?? (w.kind.gives?.work ? homesWithoutWork(p) : undefined));
      return later && act.do === "pay" && p.lacks(act.cost) ? later : act;
    }
    if (later ?? unsure) return later ?? unsure;
    // a research opens another way: the shortest one
    const gated = ways.flatMap((w) => gatesOf(p, w) ?? []).length ? ways.map((w) => gatesOf(p, w)).filter((g): g is UnlockDef[] => !!g?.length) : [];
    const price = (g: UnlockDef[]) => g.reduce((n, u) => n + u.cost.reduce((k, c) => k + c.n, 0), 0);
    gated.sort((a, b) => price(a) - price(b));
    return gated[0] ? { do: "study", gates: gated[0] } : study;
  }

  /** Is all the price of these researches held, or made in the city already? */
  private priced(gates: UnlockDef[]): boolean {
    const { p } = this;
    return gates.every((u) => u.cost.every((c) => p.have(c.id) >= c.n || (p.s.stats.produced[c.id] ?? 0) > 0));
  }

  /** Where a new quarter is wanted when nothing else says it. */
  pulls?: (def: BuildDef) => Point | undefined;

  /** The poles by which a quarter of this build found no room ("build x,y"): not looked at again. */
  readonly unlit = new Set<string>();

  /** Is its ground kept for a machine that can stand by few poles only (a laboratory), and that it does not have yet? */
  saves(q: Placed): boolean {
    const { p } = this, kinds = p.def(q.build).grows!.kinds, needy = kinds.filter((k) => powerOf(p, k)?.needs && powerOf(p, k)!.grid === "electric");
    return needy.length > 0 && !kinds.some((k) => powerOf(p, k)?.gives) && nets(p).some((n) => n.hosts.has(q.id)) && needy.some((k) => !this.of(q.build).some((x) => this.count(x, k.id)));
  }

  /** Current for the machines of a build whose quarters make none. */
  lights?: (build: string) => Act | null;

  /** Where a new quarter stands nearest to what its first block works with (lever/stores.ts). */
  feeds?: (kind: GrowKind) => Point | undefined;
  /** How far a place is from the chain of a workshop (lever/stores.ts). */
  chain?: (kind: GrowKind) => ((at: Placed) => number) | undefined;

  /** A mine too far for any street (act/hamlets.ts). */
  afar?: { price: (def: BuildDef, item: string) => Stack[]; found: (def: BuildDef, item: string) => Steps<boolean> };

  /**
   * Does this quarter dig it well enough that no other is wanted? Only what it digs or has on order. A far one that is
   * full and whose train runs is not: another deposit.
   */
  enough(q: Placed, kind: string): boolean {
    const n = this.count(q, kind);
    return n > 0 && (!this.p.land.beyond(q) || n < HABITS.lever.hamletPosts || !served(this.p.s).has(q.id));
  }

  /**
   * A new quarter. `item`: what its first post takes, to stand beside it; `pull`: rather there than near the centre;
   * `lit`: in reach of one of these poles, or nowhere.
   */
  place(def: BuildDef, item?: string, pull = this.pulls?.(def), lit?: Hands["land"]["lit"]): Act {
    const { p } = this, cost = p.cost(def);
    // a quarter of mines comes with its mine: one price, one order
    const ore = this.mine(def) ? item ?? "stone" : undefined, kind = ore ? this.digger(def, ore) : undefined;
    if (kind) {
      const gates = gatesOf(p, { grow: def, kind });
      if (gates?.length) return { do: "study", gates };
      addStacks(cost, growCost(def.grows!, [{ kind: kind.id, n: 1 }]));
      // its deposit is still in the fog: first go and see it (a far one is seen on the way of its hamlet)
      const dark = p.land.hidden(def, ore);
      if (dark && !p.land.beyond(dark)) {
        const look = function* (): Steps<boolean> {
          yield* p.as("trip", () => p.walkTo(dark, 12));
          return true;
        };
        return { do: "pay", sort: "quarter", build: def.id, what: `voir ${def.id}`, item, cost: [], run: look };
      }
    }
    const run = function* (): Steps<boolean> {
      // nothing left of it round the city: far away, with its homes and all it needs
      const seat = ore ? p.land.source(ore, true) : null;
      if (seat && p.land.beyond(seat) && p.quarters.afar) return yield* p.quarters.afar.found(def, ore!);
      p.land.plan.pull = pull;
      p.land.lit = lit;
      try {
        const ok = yield* p.raise(def.id, undefined, false, undefined, ore ?? item);
        if (lit && !ok && !p.gone) for (const at of lit.poles) p.quarters.unlit.add(`${def.id} ${at.x},${at.y}`);
        return ok;
      } finally {
        p.land.plan.pull = undefined;
        p.land.lit = undefined;
      }
    };
    return { do: "pay", sort: "quarter", build: def.id, what: def.id, item, cost, run };
  }

  /** The quarter `build` with `n` units of `kind` (any kind when none is said) in one quarter: what the quests ask. */
  grown(build: string, n: number, kind?: string): Act | null {
    const { p } = this, def = p.def(build), gates = gatesOfBuild(p, def);
    if (!gates) return null;
    if (gates.length) return { do: "study", gates };
    const list = this.of(build);
    if (!list.length) return this.place(def);
    const q = list.sort((a, b) => (kind ? this.count(b, kind) - this.count(a, kind) : 0) || this.units(b) - this.units(a))[0];
    if (!q.built || !q.grow!.grown.length) return { do: "wait", what: `${build} stands` };
    if (kind) {
      if (this.count(q, kind) >= n) return { do: "wait", what: `${build}.${kind}` };
      const k = kindOf(def.grows!, kind)!;
      if (k.unlock && !p.s.unlocks.includes(k.unlock)) return { do: "study", gates: chain(p, k.unlock) ?? [] };
      // a piece that asks for another only stands beside it: its place is made there, no quarter is founded for it
      const host = k.asks?.length ? list.find((x) => k.asks!.some((id) => this.count(x, id))) : undefined, beside = host && this.within(host, [kind]);
      if (beside) return beside;
      const item = this.takes(k)?.item, act = this.more([{ grow: def, kind: k }], item ? 5 : list.length + 1);
      if (!item || act?.do !== "pay" || act.sort !== "quarter" || !this.missed?.({ what: def.id, item })) return act;
      // nothing of it grows in reach of the city: the quest only asks for the block, wherever it has room
      for (const x of list) {
        const here = this.within(x, [kind]);
        if (here && here.do !== "wait") return here;
      }
      // (one still empty takes it first)
      return list.some((x) => this.state(x).empty) ? { do: "wait", what: `${build} stands` } : this.place(def);
    }
    if (unitsOf(q.grow!.order?.units ?? []).length) return { do: "wait", what: `${build} grows` };
    return this.filler(q);
  }

  /** What the orders of the quarters will give once grown. */
  coming(gives: (k: GrowKind) => number): number {
    let n = 0;
    for (const q of this.p.s.placed) for (const u of q.grow?.order?.units ?? []) n += u.n * gives(kindOf(this.p.def(q.build).grows!, u.kind)!);
    return n;
  }

  /** What the orders and the sites still wait for: it is spent already. */
  owed(): Map<string, number> {
    const { p } = this, out = new Map<string, number>(), add = (list: Stack[]) => list.forEach((c) => out.set(c.id, (out.get(c.id) ?? 0) + c.n));
    for (const q of p.s.placed) {
      if (q.grow?.order) add(growMissing(p.rules, q, q.input));
      add(q.rise?.due ?? []);
      if (!q.built) add(q.due ?? []);
    }
    return out;
  }

  /** A unit found no room. */
  fail(id: number, units: { kind: string }[]) {
    for (const u of units) {
      this.failed.set(`${id} ${u.kind}`, this.p.s.time);
      const q = this.p.at(id);
      if (q?.grow) this.grounds.set(`${id} ${u.kind}`, `no ${this.shape(q)}`);
      this.lost.push({ at: this.p.s.time, what: `${this.p.at(id)?.build}.${u.kind}` });
    }
    this.lost.splice(0, this.lost.length - LOST);
  }
}
