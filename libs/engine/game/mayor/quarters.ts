/**
 * The quarters as the mayor sees them. Most single buildings are only pieces of a growing quarter now: to have a
 * kiln is to have a quarter that grows one. This file says how to get a piece (which quarter, which researches,
 * which price) and orders it, like a player at the window of a quarter: the piece itself when the size of the
 * quarter allows it, else a small piece that makes it bigger, else its next level, else another quarter.
 */
import { centerOf } from "../graph.ts";
import type { Ctx } from "../ctx.ts";
import { askOf, growCost, growMissing, growRoom, type GrowWhy, kindOf, unitsOf } from "../growing.ts";
import { stagesDone } from "../monuments.ts";
import { comfortOf, quarterLacks } from "../quarterBonus.ts";
import { comfortUnit, toward } from "../quarterPick.ts";
import { nearSpots, roomContext } from "../quarterRoom.ts";
import type { GrowKind } from "../growTypes.ts";
import { ageOf } from "../research.ts";
import { sizeOf } from "../levels.ts";
import type { BuildDef, Placed, Point, Rules, Stack, UnlockDef } from "../types.ts";
import { growSize } from "../upgrade.ts";
import type { Hands } from "./hands.ts";
import { done, type Steps } from "./steps.ts";

/** A piece of a quarter: the quarter that may grow it, and its kind. */
export interface Way {
  grow: BuildDef;
  kind: GrowKind;
}

/** The next thing to do for a piece: an act with its price (`item`: what a new quarter is for; `order`: only said, the carriers bring its price), researches first, or nothing but time. */
export type Act =
  | { do: "pay"; cost: Stack[]; what: string; item?: string; order?: true; run: () => Steps<boolean> }
  | { do: "study"; gates: UnlockDef[] }
  | { do: "wait"; what: string };

/** Units waiting in the order of one quarter, at most. */
const QUEUE = 3;
/** Quarters of one sort, at most, for a piece no other has room for. */
const SORTS = 6;
/** Before this age new homes stand by the work they are for, no farther from the camp than this. */
const YOUNG = 4, YOUNG_REACH = 60;
/** The same for the quarters of mines: a deposit is dug out, the next one is farther. A quarter with fewer pieces left about it takes no new mine. */
const PITS = 14, LEAN = 150;
/** Seconds before a piece that found no room is tried again in the same quarter. */
const AGAIN = 900;
/** Quarters allowed from which many more pieces are wanted at once. */
const SURGE = 30;
/** As many sorts of homes refused within this time: the quarter has no ground left for homes. */
const SORTS_TRIED = 3, PACKED = 7200;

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
export function chain(p: Hands, id: string, out: UnlockDef[] = []): UnlockDef[] | null {
  const u = p.rules.unlocks.find((x) => x.id === id);
  if (!u || p.s.unlocks.includes(id) || u.auto || out.includes(u)) return out;
  if (studyAge(p.rules, u) > p.s.age) return null;
  for (const n of u.needs ?? []) if (!chain(p, n, out)) return null;
  out.push(u);
  return out;
}

/** The researches that open a build that is placed. */
export function gatesOfBuild(p: Hands, def: BuildDef, out: UnlockDef[] = []): UnlockDef[] | null {
  if (def.age > p.s.age) return null;
  for (const u of p.rules.unlocks) {
    if ((u.effects.builds?.includes(def.id) || (def.extractor && u.effects.ores?.includes(def.extractor.item))) && !chain(p, u.id, out)) return null;
  }
  return out;
}

export function gatesOf(p: Hands, w: Way): UnlockDef[] | null {
  const out = gatesOfBuild(p, w.grow);
  return out && (w.kind.unlock ? chain(p, w.kind.unlock, out) : out);
}

export class Quarters {
  /** Pieces that found no room: "id kind", and when. */
  readonly failed = new Map<string, number>();

  /** The builds of the trades that stand nowhere yet and are wanted (brain.ts, from the bill). */
  wanted = new Set<string>();

  /** The quarter on its way out (rearrange.ts): nothing more is ordered there. */
  leaving?: number;

  constructor(private p: Hands) {}

  /**
   * Does the quarter keep a trade slot for each wanted block that asks for what it holds? Else a helper of another
   * chain takes the last one, and the block (a glassworks beside its sand washer) never has a place.
   */
  private spares(q: Placed, kind: string): boolean {
    const g = this.p.def(q.build).grows!, max = this.room(q).quarter?.trades?.max;
    const trade = (k: GrowKind) => k.role ? undefined : k.gives?.work?.build;
    const mine = g.kinds.filter((k) => k.id === kind || this.count(q, k.id)), has = new Set(mine.flatMap((k) => trade(k) ?? []));
    const added = trade(kindOf(g, kind)!);
    // the wanted block itself, beside what it asks for, is never held back
    if (max === undefined || !added || (this.wanted.has(added) && kindOf(g, kind)!.asks)) return true;
    const kept = g.kinds.filter((k) => this.wanted.has(trade(k) ?? "") && !has.has(trade(k)!) && k.asks?.some((a) => mine.some((m) => m.id === a)) && !this.of(q.build).some((x) => this.count(x, k.id)));
    return has.size + kept.length <= max;
  }

  /** A machine that would stand in the dark: no engine in this quarter, and no place left for one beside it. */
  private dark(q: Placed, kind: GrowKind): boolean {
    const { p } = this, build = kind.gives?.work?.build, needs = build ? p.def(build).power : undefined;
    if (!needs?.needs || needs.grid !== "steam") return false;
    const engine = p.def(q.build).grows!.kinds.find((k) => k.gives?.work && p.def(k.gives.work.build).power?.gives);
    if (!engine || this.count(q, engine.id)) return false;
    if (growSize(p.s, p.rules, q)?.next) return false; // larger, it has more trades
    const trades = this.room(q).quarter?.trades, more = p.s.placed.some((x) => x.part?.of === q.id && x.build === build) ? 1 : 2;
    return this.noRoom(q, engine.id) || (!!trades && trades.used + more > trades.max);
  }

  /** Does it dig? Its deposits decide where it stands, however far. */
  digs = (q: Placed): boolean => !!this.p.def(q.build).grows?.kinds.some((k) => k.near === "ore");

  /** The quarters of this build in the city, and those of mines beyond it (not those of the other outposts). */
  of = (build: string): Placed[] => this.p.all(build).filter((q) => q.id !== this.leaving && (!this.p.land.isOutpost(q) || this.digs(q)));

  units = (q: Placed): number => (q.grow?.done ?? []).reduce((n, u) => n + u.n, 0);

  /** Units of this kind grown or ordered. */
  count = (q: Placed, kind: string): number => [...q.grow!.done, ...q.grow!.order?.units ?? []].reduce((n, u) => n + (u.kind === kind ? u.n : 0), 0);

  private noRoom = (q: Placed, kind: string): boolean => this.p.s.time - (this.failed.get(`${q.id} ${kind}`) ?? -1e9) < AGAIN || this.packed(q, kind);

  /** Would it find its ground there? Asked of the generator before anything is paid; a no counts as a failure seen. */
  private ground(q: Placed, kind: string): boolean {
    const { p } = this, { answer } = p, key = `${q.id} ${kind}`, stamp = `${this.units(q)} ${q.level ?? 1}`;
    // (what is ordered already changes the ground: seen when its turn comes)
    if (!answer || q.grow!.order || this.grounds.get(key) === stamp) return true;
    const alike = { ...q, grow: { ...q.grow!, order: { units: [{ kind, n: 1 }], got: [] } } } as unknown as Placed;
    const a = answer.call(p, p.def(q.build), askOf({ s: p.s, rules: p.rules, view: p.world.view } as unknown as Ctx, alike));
    if (a.ok && a.steps.length) return this.grounds.set(key, stamp), true;
    this.failed.set(key, p.s.time);
    return false;
  }
  private grounds = new Map<string, string>();

  /** Several sorts of homes found no ground in this quarter: none of the others will, the next beds go to another quarter. */
  private packed(q: Placed, kind: string): boolean {
    const g = this.p.def(q.build).grows, beds = (id: string) => !!g && !!kindOf(g, id)?.gives?.beds;
    if (!beds(kind)) return false;
    let n = 0;
    for (const [key, at] of this.failed) {
      const [id, sort] = key.split(" ");
      if (Number(id) === q.id && this.p.s.time - at < PACKED && beds(sort)) n++;
    }
    return n >= SORTS_TRIED;
  }

  /** What the quarter could take after its order. */
  private room(q: Placed) {
    const { p } = this, def = p.def(q.build);
    return growRoom(def.grows!, q.grow!.done, q.grow!.order?.units ?? [], p.s.unlocks, sizeOf(def, q), roomContext(p.s, p.rules, q, p.world.view));
  }

  private why = (q: Placed, kind: string): GrowWhy | undefined => this.room(q).kinds.find((k) => k.id === kind)?.why;

  /**
   * The next block on the way to `kind` in this quarter (itself, a court, what it asks for, a key), or its research,
   * or its next level when it is too small. Null: nothing to do here for now.
   */
  private next(q: Placed, kind: string): Act | null {
    const { p } = this, g = p.def(q.build).grows!, step = toward(g, this.room(q), kind);
    if (step && "study" in step) {
      const gates = chain(p, step.study);
      return gates?.length ? { do: "study", gates } : null;
    }
    if (step) return this.noRoom(q, step.order) || !this.spares(q, step.order) || !this.ground(q, step.order) ? null : this.order(q, step.order);
    return ["full", "places", "trades"].includes(this.why(q, kind)!) ? this.level(q) : null;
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
      if ((only !== undefined && q.id !== only) || q.id === this.leaving || !q.grow?.grown.length || !q.built || q.grow.order || p.land.isOutpost(q)) continue;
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
  private keeps(q: Placed): boolean {
    const g = this.p.def(q.build).grows!;
    if (g.family !== "home") return false;
    const quick = g.kinds.filter((k) => k.role === "bonus" && k.bonus?.some((b) => b.on === "walk"));
    if (!quick.length || quick.some((k) => this.count(q, k.id))) return false;
    return this.units(q) + (q.grow!.order?.units ?? []).reduce((n, u) => n + u.n, 0) >= g.max - 1;
  }

  private order(q: Placed, kind: string): Act {
    const { p } = this, g = p.def(q.build).grows!, units = q.grow!.order?.units ?? [];
    return {
      do: "pay",
      order: true,
      what: `${q.build}.${kind}`,
      cost: growCost(g, [{ kind, n: 1 }], [...q.grow!.done, ...units]),
      run: () => done(p.send({ type: "growOrder", id: q.id, units: [...units.map((u) => ({ ...u })), { kind, n: 1 }] }).some((e) => e.type === "growOrdered")),
    };
  }

  /** The cheapest small piece that makes the quarter bigger: a hall for the hands, a yard, then what costs least. */
  private filler(q: Placed): Act | null {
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
    return { do: "pay", order: true, what: `${q.build} level ${size.next.level}`, cost: size.next.cost, run: () => done(p.send({ type: "levelUp", id: q.id }).every((e) => e.type !== "refused")) };
  }

  /**
   * One more unit among `ways`, the best first. `most`: quarters of one sort, at most. `near`: rather beside this place. Null: no way in this age.
   */
  more(ways: Way[], most = 1, near?: Point): Act | null {
    const { p } = this;
    let wait: Act | null = null, study: Act & { do: "study" } | null = null, dear: Act | null = null;
    const live = ways.filter((w) => gatesOf(p, w)?.length === 0);
    // where there is something to take; when there are quarters enough, wherever the kind has room
    const all = live.flatMap((w) => this.of(w.grow.id).filter((q) => !this.dark(q, w.kind)).map((q) => ({ w, q }))), full = live.every((w) => this.of(w.grow.id).length >= most);
    const stands = all.some(({ w, q }) => this.fed(q, w.kind)) || !full || live.some((w) => w.kind.near === "ore") ? all.filter(({ w, q }) => this.fed(q, w.kind)) : all;
    const ready = stands.filter(({ q }) => q.built && q.grow!.grown.length);
    for (const { w, q } of stands) if (!ready.some((r) => r.q === q)) wait ??= { do: "wait", what: `${w.grow.id} stands` };
    // many more are wanted: one more quarter rather than to wait, unless one has just been founded
    const surge = most >= SURGE, fresh = stands.length > ready.length || ready.some(({ q }) => this.units(q) < 3);
    const busy = ({ q }: { q: Placed }) => (q.grow!.order?.units ?? []).reduce((n, u) => n + u.n, 0) >= QUEUE;
    // the quarters that have the branch of the piece first, then those with none: no second branch at random
    const apart = ({ w, q }: { w: Way; q: Placed }) => {
      const taken = this.room(q).quarter?.branches?.taken;
      return !w.kind.branch || taken?.includes(w.kind.branch) ? 0 : taken?.length ? 2 : 1;
    };
    const off = ({ q }: { q: Placed }) => near ? Math.hypot(q.x - near.x, q.y - near.y) : 0;
    ready.sort((a, b) => apart(a) - apart(b) || off(a) - off(b));
    // the piece itself, then what opens the way to it: a court, what it asks for, a key, a level
    for (const direct of [true, false]) {
      for (const x of ready) {
        if (x.q.rise) {
          wait ??= { do: "wait", what: `${x.w.grow.id} level` };
          continue;
        }
        if (x.w.kind.gives?.beds && this.keeps(x.q)) continue;
        if (this.noRoom(x.q, x.w.kind.id) || direct !== this.room(x.q).next.includes(x.w.kind.id)) continue;
        const act = this.next(x.q, x.w.kind.id);
        if (!act) continue;
        // a research on the way: only when no quarter can grow without it
        if (act.do === "study") {
          if (!study || (!this.ready(study.gates) && this.ready(act.gates))) study = act;
          continue;
        }
        if (act.do === "pay" && busy(x)) wait ??= { do: "wait", what: `${x.w.grow.id} grows` };
        else if (act.do === "pay" && p.lacks(act.cost)) dear ??= act;
        else return act;
      }
      if (wait && !surge) return wait;
    }
    // the first idea waits for its price or for a level that rises, and no other can be paid now
    const later = wait ?? dear;
    // (a camp or a mine costs little: a new one rather than a level nobody can pay)
    const camps = (!wait || (wait.do === "wait" && wait.what.endsWith(" level"))) && ways.every((w) => /^grow_(harvest|mine)/.test(w.grow.id));
    if (later && (camps ? false : !surge || fresh)) return later;
    if (study && this.ready(study.gates) && !later) return study;
    // another quarter, the newest sort first
    for (const w of [...live].sort((a, b) => b.grow.age - a.grow.age)) {
      // those that stand have no way to this piece (their size, their branches, their trades): then one more
      const mine = this.of(w.grow.id), closed = most > 0 && mine.every((q) => q.grow!.grown.length && (!q.rise || camps) && (this.dark(q, w.kind) || this.units(q) > 0 || this.noRoom(q, w.kind.id) || this.why(q, w.kind.id) === "near" || (w.kind.near === "ore" && !this.fed(q, w.kind))));
      // the camps that stand only wait for a level nobody can pay: one more, once the last has grown a little
      const spread = camps && !!later && /^grow_harvest/.test(w.grow.id) && mine.length < 2 * SORTS && mine.every((q) => this.units(q) >= 4);
      if (!spread && mine.length >= (closed ? Math.max(most, w.kind.near === "ore" ? PITS : this.wanted.has(w.kind.gives?.work?.build ?? "") ? 2 * SORTS : SORTS) : most)) continue;
      // homes in a young city: beside those who walk the most
      const beside = near && w.kind.gives?.beds && p.s.age < YOUNG && Math.hypot(near.x - p.land.camp.x, near.y - p.land.camp.y) <= YOUNG_REACH ? near : undefined;
      const act = this.place(w.grow, this.takes(w.kind)?.item, beside);
      return later && act.do === "pay" && p.lacks(act.cost) ? later : act;
    }
    if (later) return later;
    // a research opens another way: the shortest one
    const gated = ways.flatMap((w) => gatesOf(p, w) ?? []).length ? ways.map((w) => gatesOf(p, w)).filter((g): g is UnlockDef[] => !!g?.length) : [];
    const price = (g: UnlockDef[]) => g.reduce((n, u) => n + u.cost.reduce((k, c) => k + c.n, 0), 0);
    gated.sort((a, b) => price(a) - price(b));
    return gated[0] ? { do: "study", gates: gated[0] } : study;
  }

  /** Can these researches be done now? One may wait for a stage of a monument. */
  private ready = (gates: UnlockDef[]): boolean => gates.every((u) => !u.stage || stagesDone(this.p.s, this.p.rules, u.stage.build) >= u.stage.n);

  /** What a kind of post takes on the land. */
  private takes = (k: GrowKind) => k.gives?.work ? this.p.def(k.gives.work.build).extractor : undefined;

  /** A post needs its plants, rocks or game round the quarter: is there enough for one more? */
  private fed(q: Placed, k: GrowKind): boolean {
    const ex = this.takes(k);
    if (!ex || !q.grow!.grown.length || k.id === "reaper") return true;
    // a mine stands on its deposit, wherever it is in reach
    if (k.near === "ore") {
      const { s, rules, world: { view } } = this.p, spots = nearSpots(s, rules, view, q, this.p.def(q.build).grows!.reach, k);
      return !spots || spots.reduce((n, t) => n + Math.max(0, (view.amount?.(t.x, t.y) ?? LEAN) - (s.hits[`${t.x},${t.y}`] ?? 0)), 0) >= LEAN;
    }
    const mid = centerOf(q), n = this.count(q, k.id);
    // the first of them may grow on any side
    return this.p.land.standing(mid, ex.radius + (n ? (k.gives!.work!.radius ?? 0) * n : 2), ex.item) >= ex.need + 3 * n;
  }

  /** Where a new quarter is wanted when nothing else says it. */
  pulls?: (def: BuildDef) => Point | undefined;

  /** A new quarter; `item`: what its first post takes, to stand beside it; `pull`: rather there than near the centre. */
  place(def: BuildDef, item?: string, pull = this.pulls?.(def)): Act {
    const { p } = this;
    const run = function* (): Steps<boolean> {
      p.land.plan.pull = pull;
      try {
        return yield* p.raise(def.id, undefined, false, undefined, item);
      } finally {
        p.land.plan.pull = undefined;
      }
    };
    return { do: "pay", what: def.id, item, cost: p.cost(def), run };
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
    for (const u of units) this.failed.set(`${id} ${u.kind}`, this.p.s.time);
  }
}
