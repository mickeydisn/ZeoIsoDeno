/** What is ordered next in a quarter that stands: a block, a garden, a level. */
import { Fit } from "./fit.ts";
import { comfortOf, quarterLacks } from "../../../quarters/bonus.ts";
import { comfortUnit } from "../../../quarters/pick.ts";
import type { GrowKind } from "../../../growing/types.ts";
import type { Placed } from "../../../types.ts";
import { growSize } from "../../../sites/upgrade.ts";
import { HABITS } from "../../know/habits.ts";
import { source } from "../currents.ts";
import type { Act } from "../../act/option.ts";
import { done, type Steps } from "../../act/steps.ts";
import { growCost, kindOf } from "../../../growing/lookup.ts";
import { chain } from "../gates.ts";
import { firstOf } from "../../know/firsts.ts";
import { makersOf } from "../../know/forecast.ts";

export abstract class Next extends Fit {
  abstract saves(q: Placed): boolean;
  /** Why the orders looked at lately were refused (choose/arbiter.ts reads and empties it). */
  readonly refusals = new Set<string>();

  protected refuse(q: Placed, kind: string, why: string): null {
    this.refusals.add(`${kind} q${q.id} ${why}`);
    return null;
  }

  /**
   * The order that puts `kind` in this quarter, with the line of blocks it needs (courts, what it asks for, a key, its
   * engine), or a research on the way, or its next level when it is too small. Null: the game takes it not here.
   */
  protected next(q: Placed, kind: string): Act | null {
    const { p } = this, g = p.def(q.build).grows!, first = source(p, q, kindOf(g, kind)!);
    if (first === "dark") return this.refuse(q, kind, "no power");
    const line = this.blocks(q, first ? [first.id, kind] : [kind]);
    if ("study" in line) {
      const gates = chain(p, line.study);
      return gates?.length ? { do: "study", gates } : this.refuse(q, kind, `research ${line.study} shut`);
    }
    const bigger = () => ["full", "places", "trades"].includes(this.why(q, kind)!) ? this.level(q) : null;
    if ("why" in line) return bigger() ?? this.refuse(q, kind, line.why);
    if (this.crowds(q, line.units)) return this.refuse(q, kind, "kept for an awaited trade");
    const [step] = line.units;
    if (!line.units.some((u) => this.noRoom(q, u))) {
      // the ground is only known once what is ordered already has grown: the first of its trade waits for that
      if (this.blind(q, step)) return { do: "wait", what: `${q.build} grows` };
      if (this.ground(q, step)) return this.order(q, line.units);
      // no ground for this court: a smaller one may make the place
      if (step !== kind && kindOf(g, step)!.role === "court" && this.noRoom(q, step)) return this.next(q, kind);
      this.failed.set(`${q.id} ${kind}`, p.s.time);
    }
    // the court that would make room finds no ground: a level gives the places all the same
    return bigger() ?? this.refuse(q, kind, "no room");
  }

  /**
   * A quarter of mines is founded with its mine on order (`item`, else what its ground holds and the city has least
   * of). False: it can have none, it is taken down.
   */
  *commission(id: number, item?: string): Steps<boolean> {
    const { p } = this;
    // (its start comes a moment after the last blow of the hammer)
    yield* p.until(() => !p.at(id)?.built || p.at(id)!.grow!.grown.length > 0, HABITS.act.pieceSeconds);
    const q = p.at(id);
    if (!q?.built || !this.state(q).started || !this.state(q).empty) return true;
    const least = (k: GrowKind) => (this.wanted.has(k.gives!.work!.build) ? 0 : 1e6) + p.have(this.takes(k)!.item);
    const kinds = p.def(q.build).grows!.kinds.filter((k) => k.near === "ore" && (!item || this.takes(k)!.item === item) && !this.noRoom(q, k.id) && this.fed(q, k));
    for (const k of kinds.sort((a, b) => least(a) - least(b))) {
      const line = this.blocks(q, [k.id]);
      if (!("units" in line) || !this.ground(q, line.units[0])) continue;
      if (p.send({ type: "growOrder", id, units: this.queued(q, line.units) }).some((e) => e.type === "growOrdered")) return true;
    }
    return !(yield* this.scrap(q, "no mine can grow there"));
  }

  /** An empty quarter that cannot take what it stands for: taken down, the next one is founded elsewhere. */
  *scrap(q: Placed, why: string): Steps<boolean> {
    const { p } = this;
    // (a quarter is only taken down from beside it, as in `Upkeep.restart`)
    yield* p.walkTo(q, 2);
    p.land.bad.add(`${q.build} ${q.x},${q.y}`);
    p.note?.(`${q.build} q${q.id}: ${why}, taken down`);
    return !p.send({ type: "dismantle", id: q.id }).some((e) => e.type === "refused");
  }

  /** One of these pieces in this quarter and no other, or null when it has no room for it. */
  within(q: Placed, kinds: string[]): Act | null {
    if (!q.built || !q.grow?.grown.length) return { do: "wait", what: `${q.build} stands` };
    if (q.grow.order?.units.some((u) => kinds.includes(u.kind))) return { do: "wait", what: `${q.build} grows` };
    for (const kind of kinds) {
      const act = this.noRoom(q, kind) ? null : this.next(q, kind);
      if (act) return act;
    }
    return null;
  }

  /** Decor and seats where the people lack them, and one bonus in each quarter (their researches first). `only`: in this quarter, made bigger when it is full. */
  comfort(only?: number): Act | null {
    const { p } = this;
    if (!comfortOf(p.s, p.rules)) return null;
    for (const q of p.s.placed) {
      if ((only !== undefined && q.id !== only) || q.id === this.leaving || !q.grow?.grown.length || (only === undefined && this.state(q).empty)) continue;
      if (!q.built || q.grow.order || p.land.isOutpost(q) || this.saves(q)) continue;
      const g = p.def(q.build).grows!, room = this.room(q), unit = comfortUnit(p.s, p.rules, q, g, room);
      // the bonuses are chosen for what the quarter does (bonuses.ts)
      const id = unit && kindOf(g, unit)?.role === "bonus" ? null : unit;
      if (id && !this.noRoom(q, id) && !this.keeps(q) && !this.crowds(q, [id])) return this.order(q, [id]);
      const lacks = quarterLacks(p.s, p.rules, q), role = lacks.decor > 0 ? "decor" : lacks.rest > 0 ? "rest" : null;
      const locked = !id && role ? g.kinds.find((k) => k.role === role && room.kinds.find((x) => x.id === k.id)!.why === "locked") : undefined;
      const gates = locked && chain(p, locked.unlock!);
      if (gates?.length) return { do: "study", gates };
      if (only !== undefined && role && !id) return this.level(q);
    }
    return null;
  }

  /** The last place of a quarter of homes is kept for what makes its people walk faster (bonuses.ts), until it has it. */
  protected keeps(q: Placed): boolean {
    const g = this.p.def(q.build).grows!;
    if (g.family !== "home") return false;
    const quick = g.kinds.filter((k) => k.role === "bonus" && k.bonus?.some((b) => b.on === "walk"));
    if (!quick.length || quick.some((k) => this.count(q, k.id))) return false;
    return this.units(q) + this.ordered(q) >= g.max - 1;
  }

  protected order(q: Placed, kinds: string[]): Act {
    const { p } = this, g = p.def(q.build).grows!, units = q.grow!.order?.units ?? [], [kind] = kinds;
    // a line with a price nobody makes yet is asked for whole: never begun by halves, what it lacks is brought first
    const asked = kinds.some((k) => this.unmade(kindOf(g, k)!)) ? kinds : [kind];
    return {
      do: "pay",
      sort: "piece",
      at: q.id,
      build: q.build,
      kind,
      order: true,
      what: `${q.build}.${kind}`,
      cost: growCost(g, asked.map((k) => ({ kind: k, n: 1 })), [...q.grow!.done, ...units]),
      // (the quarter as it is then: another order of the same round may have changed it, and would be written over)
      run: (flagged) => {
        // (a flag is only for the pieces that bring the current: lever/power.ts)
        if (!flagged && p.at(q.id)?.grow?.flag) p.send({ type: "growFlag", id: q.id, at: null });
        const now = p.at(q.id) ?? q, order = (units: { kind: string; n: number }[]) => p.send({ type: "growOrder", id: q.id, units }).some((e) => e.type === "growOrdered");
        // the first of a trade does not wait behind yards and bonuses (refused when it needs one of them: then in its turn)
        if (now.grow?.order && kinds.some((k) => kindOf(g, k)!.role !== "monument" && firstOf(p, kindOf(g, k)!)) && order(this.queued(now, kinds, true))) return done(true);
        return done(order(this.queued(now, kinds)));
      },
    };
  }

  /**
   * The order, with one more `kind`. The block of a monument waits for its matter for days: what comes after it is put
   * before, once what is paid already is left in its turn.
   */
  protected queued(q: Placed, more: string[] = [], ahead = false): { kind: string; n: number }[] {
    const g = this.p.def(q.build).grows!, order = q.grow!.order, all = (order?.units ?? []).flatMap((u) => Array.from({ length: u.n }, () => u.kind));
    const big = (id: string) => kindOf(g, id)?.role === "monument";
    const paid = all.splice(0, order?.paid?.length ?? 0), rest = ahead ? [...more, ...all] : [...all, ...more];
    const out: { kind: string; n: number }[] = [];
    for (const id of [...paid, ...rest.filter((k) => !big(k)), ...rest.filter(big)]) out.at(-1)?.kind === id ? out.at(-1)!.n++ : out.push({ kind: id, n: 1 });
    return out;
  }

  /** The blocks of monuments that keep others waiting go behind them. */
  unblock(): void {
    const { p } = this;
    for (const q of p.s.placed) {
      const units = q.grow?.order?.units, better = units && units.length > 1 && this.queued(q);
      if (better && JSON.stringify(better) !== JSON.stringify(units.map(({ kind, n }) => ({ kind, n })))) p.send({ type: "growOrder", id: q.id, units: better });
    }
  }

  /** A small piece only to grow, or null. */
  stretch = (q: Placed): Act | null => !q.built || q.grow?.order ? null : this.filler(q);

  /** The cheapest small piece that makes the quarter bigger: a hall for the hands, a yard, then what costs least. */
  protected filler(q: Placed): Act | null {
    const g = this.p.def(q.build).grows!, room = this.room(q);
    const list = room.next.map((id) => kindOf(g, id)!).filter((k) => !this.noRoom(q, k.id) && !k.gives?.work && k.role !== "key" && k.role !== "monument" && !this.crowds(q, [k.id]));
    // what the city neither holds nor makes would be waited for without end: any other piece comes first
    const short = (id: string, n: number) => this.p.have(id) >= n ? 1 : (this.p.s.stats.produced[id] ?? 0) > 0 && makersOf({ p: this.p }, id).some((m) => m.built) ? 3 : 1000;
    const price = (k: GrowKind) => k.cost.reduce((n, s) => n + s.n * short(s.id, s.n), 0) - (k.gives?.hands ? 12 : 0) - (k.gives?.beds ? 6 : 0) - (k.gives?.capacity ? 6 : 0);
    list.sort((a, b) => price(a) - price(b));
    // nothing but trades may come: one more of the cheapest
    const any = list[0] ?? room.next.map((id) => kindOf(g, id)!).filter((k) => !this.noRoom(q, k.id) && !this.crowds(q, [k.id])).sort((a, b) => price(a) - price(b))[0];
    return any ? this.order(q, [any.id]) : null;
  }

  /** The next level of a quarter that is full. */
  level(q: Placed): Act | null {
    const { p } = this, size = growSize(p.s, p.rules, q);
    if (!size?.next || size.next.why || q.rise) return null;
    const act: Act = {
      do: "pay",
      sort: "level",
      at: q.id,
      build: q.build,
      order: true,
      what: `${q.build} level ${size.next.level}`,
      cost: size.next.cost,
      run: () => done(p.send({ type: "levelUp", id: q.id }).every((e) => e.type !== "refused")),
    };
    return this.missed?.(act) ? null : act;
  }
}
