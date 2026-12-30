/** What is ordered next in a quarter that stands: a block, a garden, a level. */
import { Fit } from "./fit.ts";
import { comfortOf, quarterLacks } from "../../../quarters/bonus.ts";
import { comfortUnit, toward } from "../../../quarters/pick.ts";
import type { GrowKind } from "../../../growing/types.ts";
import type { Placed } from "../../../types.ts";
import { growSize } from "../../../sites/upgrade.ts";
import { HABITS } from "../../know/habits.ts";
import { source } from "../currents.ts";
import type { Act } from "../../act/option.ts";
import { done } from "../../act/steps.ts";
import { growCost, kindOf } from "../../../growing/lookup.ts";
import { chain } from "../gates.ts";

export abstract class Next extends Fit {
  abstract saves(q: Placed): boolean;
  /** Why the orders looked at lately were refused (choose/arbiter.ts reads and empties it). */
  readonly refusals = new Set<string>();

  protected refuse(q: Placed, kind: string, why: string): null {
    this.refusals.add(`${kind} q${q.id} ${why}`);
    return null;
  }

  /**
   * The next block on the way to `kind` in this quarter (itself, a court, what it asks for, a key), or its research,
   * or its next level when it is too small. Null: nothing to do here for now.
   */
  protected next(q: Placed, kind: string, goal = kind): Act | null {
    const { p } = this, g = p.def(q.build).grows!, first = source(p, q, kindOf(g, kind)!);
    if (this.aimed(q, goal)) return this.refuse(q, goal, `kept for ${this.aims.get(q.id)!.kind}`);
    // no engine nor court for a block that its branches never let stand here
    if (kind === goal && this.why(q, kind) !== "branch_key" && !this.widens(q) && !this.suits(q, kind)) return this.refuse(q, goal, "branches do not suit");
    // a machine comes after what makes its power
    if (first) return first === "dark" ? this.refuse(q, goal, "no power") : this.next(q, first.id, goal);
    const step = toward(g, this.room(q), kind);
    if (step && "study" in step) {
      const gates = chain(p, step.study);
      return gates?.length ? { do: "study", gates } : this.refuse(q, goal, `research ${step.study} shut`);
    }
    const small = ["full", "places", "trades"].includes(this.why(q, kind)!);
    // what it asks for is of no use where the block itself could never follow: three refectories, and no cannery
    if (HABITS.lever.whole && step && kind === goal && this.why(q, kind) === "asks" && !this.hosts(q, kind)) return (this.suits(q, kind) ? this.level(q) : null) ?? this.refuse(q, goal, "no trade left for what it asks");
    if (step) {
      if (this.full(q, step.order, goal)) return this.level(q) ?? this.refuse(q, goal, "full, place kept for another");
      if (!this.spares(q, step.order)) return this.refuse(q, goal, "trade slot kept for another");
      if (HABITS.lever.lines && this.crowds(q, step.order, goal)) return this.refuse(q, goal, "a longer line goes first");
      if (!this.noRoom(q, step.order)) {
        // the ground is only known once what is ordered already has grown: the first of its trade waits for that
        if (this.blind(q, step.order)) return { do: "wait", what: `${q.build} grows` };
        if (this.ground(q, step.order)) return this.order(q, step.order);
      }
    }
    // the court that would make room finds no ground: a level gives the places all the same
    return (small ? this.level(q) : null) ?? this.refuse(q, goal, step ? `no ground for ${step.order}` : `${this.why(q, kind) ?? "no step"}`);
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
      if ((only !== undefined && q.id !== only) || q.id === this.leaving || !q.grow?.grown.length || !q.built || q.grow.order || p.land.isOutpost(q) || this.saves(q) || this.keptFor(q)) continue;
      const g = p.def(q.build).grows!, room = this.room(q), unit = comfortUnit(p.s, p.rules, q, g, room);
      // the bonuses are chosen for what the quarter does (bonuses.ts)
      const id = unit && kindOf(g, unit)?.role === "bonus" ? null : unit;
      if (id && !this.noRoom(q, id) && !this.keeps(q)) return this.order(q, id);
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
    return this.units(q) + (q.grow!.order?.units ?? []).reduce((n, u) => n + u.n, 0) >= g.max - 1;
  }

  protected order(q: Placed, kind: string): Act {
    const { p } = this, g = p.def(q.build).grows!, units = q.grow!.order?.units ?? [];
    return {
      do: "pay",
      sort: "piece",
      build: q.build,
      kind,
      order: true,
      what: `${q.build}.${kind}`,
      cost: growCost(g, [{ kind, n: 1 }], [...q.grow!.done, ...units]),
      // (the quarter as it is then: another order of the same round may have changed it, and would be written over)
      run: () => done(p.send({ type: "growOrder", id: q.id, units: this.queued(p.at(q.id) ?? q, kind) }).some((e) => e.type === "growOrdered")),
    };
  }

  /**
   * The order, with one more `kind`. The block of a monument waits for its matter for days: what comes after it is put
   * before, once what is paid already is left in its turn.
   */
  protected queued(q: Placed, kind?: string): { kind: string; n: number }[] {
    const g = this.p.def(q.build).grows!, order = q.grow!.order, all = (order?.units ?? []).flatMap((u) => Array.from({ length: u.n }, () => u.kind));
    const big = (id: string) => kindOf(g, id)?.role === "monument";
    const paid = all.splice(0, order?.paid?.length ?? 0), rest = [...all, ...kind ? [kind] : []];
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

  /** The cheapest small piece that makes the quarter bigger: a hall for the hands, a yard, then what costs least. */
  protected filler(q: Placed): Act | null {
    const g = this.p.def(q.build).grows!, room = this.room(q);
    const list = room.next.map((id) => kindOf(g, id)!).filter((k) => !this.noRoom(q, k.id) && !k.gives?.work && k.role !== "key" && k.role !== "monument");
    const price = (k: GrowKind) => k.cost.reduce((n, s) => n + s.n * (this.p.have(s.id) >= s.n ? 1 : 3), 0) - (k.gives?.hands ? 12 : 0) - (k.gives?.beds ? 6 : 0) - (k.gives?.capacity ? 6 : 0);
    list.sort((a, b) => price(a) - price(b));
    // nothing but trades may come: one more of the cheapest
    const any = list[0] ?? room.next.map((id) => kindOf(g, id)!).filter((k) => !this.noRoom(q, k.id)).sort((a, b) => price(a) - price(b))[0];
    return any ? this.order(q, any.id) : null;
  }

  /** The next level of a quarter that is full. */
  level(q: Placed): Act | null {
    const { p } = this, size = growSize(p.s, p.rules, q);
    if (!size?.next || size.next.why || q.rise) return null;
    return { do: "pay", sort: "level", build: q.build, order: true, what: `${q.build} level ${size.next.level}`, cost: size.next.cost, run: () => done(p.send({ type: "levelUp", id: q.id }).every((e) => e.type !== "refused")) };
  }
}
