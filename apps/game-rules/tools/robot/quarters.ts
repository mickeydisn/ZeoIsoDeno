/**
 * The quarters as the robot sees them. Most single buildings are only pieces of a growing quarter now: to have a
 * kiln is to have a quarter that grows one. This file says how to get a piece (which quarter, which researches,
 * which price) and orders it, like a player at the window of a quarter: the piece itself when the size of the
 * quarter allows it, else a small piece that makes it bigger, else its next level, else another quarter.
 */
import { centerOf } from "../../../../libs/engine/game/graph.ts";
import { growCost, growRoom, kindOf, unitsOf } from "../../../../libs/engine/game/growing.ts";
import type { GrowKind } from "../../../../libs/engine/game/growTypes.ts";
import { ageOf } from "../../../../libs/engine/game/research.ts";
import { sizeOf } from "../../../../libs/engine/game/levels.ts";
import type { BuildDef, Placed, Rules, Stack, UnlockDef } from "../../../../libs/engine/game/types.ts";
import { growSize } from "../../../../libs/engine/game/upgrade.ts";
import type { Player } from "./player.ts";

/** A piece of a quarter: the quarter that may grow it, and its kind. */
export interface Way {
  grow: BuildDef;
  kind: GrowKind;
}

/** The next thing to do for a piece: an act with its price, researches first, or nothing but time. */
export type Act =
  | { do: "pay"; cost: Stack[]; what: string; run: () => boolean }
  | { do: "study"; gates: UnlockDef[] }
  | { do: "wait"; what: string };

/** Units waiting in the order of one quarter, at most. */
const QUEUE = 3;
/** Seconds before a piece that found no room is tried again in the same quarter. */
const AGAIN = 900;

/** "grow_craft1.slab" for the workshops of a table that workers run, else the build itself. */
export const tradeOf = (def: BuildDef): string => def.tableOf ? def.id.slice(0, def.id.indexOf("~")) : def.id;

const waysKept = new WeakMap<Rules, Way[]>();
/** Every piece of every quarter that can be placed. */
export function allWays(rules: Rules): Way[] {
  let list = waysKept.get(rules);
  if (!list) waysKept.set(rules, list = rules.builds.filter((b) => b.grows && !b.hidden).flatMap((grow) => grow.grows!.kinds.map((kind) => ({ grow, kind }))));
  return list;
}

/** The pieces that work as this build (a table run by workers: only its own quarter and kind). */
export const waysTo = (rules: Rules, def: BuildDef): Way[] =>
  allWays(rules).filter(({ grow, kind }) => def.tableOf ? tradeOf(def) === `${grow.id}.${kind.id}` : kind.gives?.work?.build === def.id && !kind.gives.work.worked);

const agesKept = new WeakMap<Rules, Map<string, number>>();
/** The age of a research, as the engine reads it. */
export function studyAge(rules: Rules, u: UnlockDef): number {
  let ages = agesKept.get(rules);
  if (!ages) agesKept.set(rules, ages = new Map(rules.unlocks.map((x) => [x.id, ageOf(rules, x)])));
  return ages.get(u.id) ?? 1;
}

/** The researches still to do before this one, in order, itself included; null when one is of a later age. */
export function chain(p: Player, id: string, out: UnlockDef[] = []): UnlockDef[] | null {
  const u = p.rules.unlocks.find((x) => x.id === id);
  if (!u || p.s.unlocks.includes(id) || u.auto || out.includes(u)) return out;
  if (studyAge(p.rules, u) > p.s.age) return null;
  for (const n of u.needs ?? []) if (!chain(p, n, out)) return null;
  out.push(u);
  return out;
}

/** The researches that open a build that is placed. */
export function gatesOfBuild(p: Player, def: BuildDef, out: UnlockDef[] = []): UnlockDef[] | null {
  if (def.age > p.s.age) return null;
  for (const u of p.rules.unlocks) {
    if ((u.effects.builds?.includes(def.id) || (def.extractor && u.effects.ores?.includes(def.extractor.item))) && !chain(p, u.id, out)) return null;
  }
  return out;
}

export function gatesOf(p: Player, w: Way): UnlockDef[] | null {
  const out = gatesOfBuild(p, w.grow);
  return out && (w.kind.unlock ? chain(p, w.kind.unlock, out) : out);
}

export class Quarters {
  /** Pieces that found no room: "id kind", and when. */
  readonly failed = new Map<string, number>();

  constructor(private p: Player) {}

  /** The quarters of this build in the city (not those of the outposts). */
  of = (build: string): Placed[] => this.p.all(build).filter((q) => !this.p.land.isOutpost(q));

  units = (q: Placed): number => (q.grow?.done ?? []).reduce((n, u) => n + u.n, 0);

  /** Units of this kind grown or ordered. */
  count = (q: Placed, kind: string): number => [...q.grow!.done, ...q.grow!.order?.units ?? []].reduce((n, u) => n + (u.kind === kind ? u.n : 0), 0);

  private noRoom = (q: Placed, kind: string) => this.p.s.time - (this.failed.get(`${q.id} ${kind}`) ?? -1e9) < AGAIN;

  /** What the quarter could take after its order. */
  private room(q: Placed) {
    const def = this.p.def(q.build);
    return growRoom(def.grows!, q.grow!.done, q.grow!.order?.units ?? [], this.p.s.unlocks, sizeOf(def, q));
  }

  /** One of these pieces in this quarter and no other, or null when it has no room for it. */
  within(q: Placed, kinds: string[]): Act | null {
    if (!q.built || !q.grow?.grown.length) return { do: "wait", what: `${q.build} stands` };
    if (q.grow.order?.units.some((u) => kinds.includes(u.kind))) return { do: "wait", what: `${q.build} grows` };
    const next = this.room(q).next, kind = kinds.find((k) => next.includes(k) && !this.noRoom(q, k));
    return kind ? this.order(q, kind) : null;
  }

  /** Can it still take a unit, or rise, in this age? */
  private grows(q: Placed): boolean {
    const room = this.room(q);
    return room.total < room.max || !!this.level(q);
  }

  private order(q: Placed, kind: string): Act {
    const { p } = this, g = p.def(q.build).grows!, units = q.grow!.order?.units ?? [];
    return {
      do: "pay",
      what: `${q.build}.${kind}`,
      cost: growCost(g, [{ kind, n: 1 }], [...q.grow!.done, ...units]),
      run: () => p.send({ type: "growOrder", id: q.id, units: [...units.map((u) => ({ ...u })), { kind, n: 1 }] }).some((e) => e.type === "growOrdered"),
    };
  }

  /** The cheapest small piece that makes the quarter bigger: a hall for the hands, a yard, then what costs least. */
  private filler(q: Placed): Act | null {
    const g = this.p.def(q.build).grows!, room = this.room(q);
    const list = room.next.map((id) => kindOf(g, id)!).filter((k) => !this.noRoom(q, k.id) && !k.gives?.work);
    const price = (k: GrowKind) => k.cost.reduce((n, s) => n + s.n * (this.p.have(s.id) >= s.n ? 1 : 3), 0) - (k.gives?.hands ? 12 : 0) - (k.gives?.beds ? 6 : 0) - (k.gives?.capacity ? 6 : 0);
    list.sort((a, b) => price(a) - price(b));
    // nothing but trades may come: one more of the cheapest
    const any = list[0] ?? room.next.map((id) => kindOf(g, id)!).filter((k) => !this.noRoom(q, k.id)).sort((a, b) => price(a) - price(b))[0];
    return any ? this.order(q, any.id) : null;
  }

  /** The next level of a quarter that is full. */
  private level(q: Placed): Act | null {
    const { p } = this, size = growSize(p.s, p.rules, q);
    if (!size?.next || size.next.why || q.rise) return null;
    return { do: "pay", what: `${q.build} level ${size.next.level}`, cost: size.next.cost, run: () => p.send({ type: "levelUp", id: q.id }).every((e) => e.type !== "refused") };
  }

  /**
   * One more unit among `ways`, the best first. `most`: quarters of one sort, at most. Null: no way in this age.
   */
  more(ways: Way[], most = 1): Act | null {
    const { p } = this;
    let wait: Act | null = null;
    const live = ways.filter((w) => gatesOf(p, w)?.length === 0);
    // where there is something to take; when there are quarters enough, wherever the kind has room
    const all = live.flatMap((w) => this.of(w.grow.id).map((q) => ({ w, q }))), full = live.every((w) => this.of(w.grow.id).length >= most);
    const stands = all.some(({ w, q }) => this.fed(q, w.kind)) || !full ? all.filter(({ w, q }) => this.fed(q, w.kind)) : all;
    const ready = stands.filter(({ q }) => q.built && q.grow!.grown.length);
    for (const { w, q } of stands) if (!ready.some((r) => r.q === q)) wait ??= { do: "wait", what: `${w.grow.id} stands` };
    const busy = ({ q }: { q: Placed }) => (q.grow!.order?.units ?? []).reduce((n, u) => n + u.n, 0) >= QUEUE;
    // the piece itself
    for (const x of ready) {
      if (this.noRoom(x.q, x.w.kind.id) || !this.room(x.q).next.includes(x.w.kind.id)) continue;
      if (!busy(x)) return this.order(x.q, x.w.kind.id);
      wait ??= { do: "wait", what: `${x.w.grow.id} grows` };
    }
    if (wait) return wait;
    // a bigger quarter, first by its pieces and then by its level
    for (const x of ready) {
      const g = x.w.grow.grows!, room = this.room(x.q);
      if (this.noRoom(x.q, x.w.kind.id) || x.q.rise) {
        if (x.q.rise) wait ??= { do: "wait", what: `${x.w.grow.id} level` };
        continue;
      }
      const later = (g.tiers ?? []).some((t) => t.upTo > room.total && (t.most[x.w.kind.id] ?? g.max) > this.count(x.q, x.w.kind.id));
      if (!later) continue;
      if (busy(x)) return { do: "wait", what: `${x.w.grow.id} grows` };
      const act = room.total < room.max ? this.filler(x.q) : this.level(x.q);
      if (act) return act;
    }
    if (wait) return wait;
    // another quarter, the newest sort first
    for (const w of [...live].sort((a, b) => b.grow.age - a.grow.age)) {
      // the first ones may be as big as this age lets them be: then one more
      const mine = this.of(w.grow.id), tight = mine.every((q) => q.grow!.grown.length && !q.rise && !this.grows(q));
      if (mine.length >= (tight ? Math.max(most, 3) : most)) continue;
      return this.place(w.grow, this.takes(w.kind)?.item);
    }
    // a research opens another way: the shortest one
    const gated = ways.flatMap((w) => gatesOf(p, w) ?? []).length ? ways.map((w) => gatesOf(p, w)).filter((g): g is UnlockDef[] => !!g?.length) : [];
    const price = (g: UnlockDef[]) => g.reduce((n, u) => n + u.cost.reduce((k, c) => k + c.n, 0), 0);
    gated.sort((a, b) => price(a) - price(b));
    return gated[0] ? { do: "study", gates: gated[0] } : null;
  }

  /** What a kind of post takes on the land. */
  private takes = (k: GrowKind) => k.gives?.work ? this.p.def(k.gives.work.build).extractor : undefined;

  /** A post needs its plants, rocks or game round the quarter: is there enough for one more? */
  private fed(q: Placed, k: GrowKind): boolean {
    const ex = this.takes(k);
    if (!ex || !q.grow!.grown.length || k.id === "reaper") return true;
    const mid = centerOf(q), n = this.count(q, k.id);
    // the first of them may grow on any side
    return this.p.land.standing(mid, ex.radius + (n ? (k.gives!.work!.radius ?? 0) * n : 2), ex.item) >= ex.need + 3 * n;
  }

  /** A new quarter; `item`: what its first post takes, to stand beside it. */
  place(def: BuildDef, item?: string): Act {
    return { do: "pay", what: def.id, cost: this.p.cost(def), run: () => this.p.raise(def.id, undefined, false, undefined, item) };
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
      return k.unlock && !p.s.unlocks.includes(k.unlock) ? { do: "study", gates: chain(p, k.unlock) ?? [] } : this.more([{ grow: def, kind: k }], this.takes(k) ? 5 : list.length + 1);
    }
    if (unitsOf(q.grow!.order?.units ?? []).length) return { do: "wait", what: `${build} grows` };
    return this.filler(q);
  }

  /** A unit found no room. */
  fail(id: number, units: { kind: string }[]) {
    for (const u of units) this.failed.set(`${id} ${u.kind}`, this.p.s.time);
  }
}
