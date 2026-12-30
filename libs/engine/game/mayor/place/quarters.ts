/**
 * The quarters as the mayor sees them. Most single buildings are only pieces of a growing quarter now: to have a
 * kiln is to have a quarter that grows one. This file says how to get a piece (which quarter, which researches,
 * which price) and orders it, like a player at the window of a quarter: the piece itself when the size of the
 * quarter allows it, else a small piece that makes it bigger, else its next level, else another quarter.
 */
import { harvestRuleFor } from "../../rules.ts";
import { centerOf } from "../../graph.ts";
import type { Ctx } from "../../ctx.ts";
import { askOf, growCost, growMissing, growRoom, type GrowWhy, kindOf, unitsOf } from "../../growing.ts";
import { stagesDone } from "../../monuments.ts";
import { comfortOf, quarterLacks } from "../../quarterBonus.ts";
import { comfortUnit, toward } from "../../quarterPick.ts";
import { nearSpots, roomContext } from "../../quarterRoom.ts";
import type { GrowKind, GrowsDef } from "../../growTypes.ts";
import { ageOf } from "../../research.ts";
import { sizeOf } from "../../levels.ts";
import type { BuildDef, Placed, Point, Rules, Stack, UnlockDef } from "../../types.ts";
import { growSize } from "../../upgrade.ts";
import { gone } from "../know/chain.ts";
import { HABITS } from "../know/habits.ts";
import type { Hands } from "../act/hands.ts";
import { nets, powerOf, source } from "./currents.ts";
import type { Act, Study } from "../act/option.ts";
import { done, type Steps } from "../act/steps.ts";

/** A piece of a quarter: the quarter that may grow it, and its kind. */
export interface Way {
  grow: BuildDef;
  kind: GrowKind;
}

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
/** Blocks given back that are remembered. */
const LOST = 50;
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

/**
 * Can this block ever stand? Not when its quarter always begins with a block of another branch and has room for one
 * branch only, whatever its level: founding one more of them brings it no nearer.
 */
export function never(grow: BuildDef, kind?: GrowKind): boolean {
  const g = grow.grows, first = g?.kinds.find((k) => k.id === g.first)?.branch;
  return !!first && !!kind?.branch && kind.branch !== first && !!g!.levels?.length && g!.levels.every((l) => l.branches !== undefined && l.branches < 2);
}

export function gatesOf(p: Hands, w: Way): UnlockDef[] | null {
  if (never(w.grow, w.kind)) return null;
  const out = gatesOfBuild(p, w.grow);
  return out && (w.kind.unlock ? chain(p, w.kind.unlock, out) : out);
}

export class Quarters {
  /** Pieces that found no room: "id kind", and when. */
  readonly failed = new Map<string, number>();
  /** The last blocks the game gave back, ordered and paid, for want of ground. */
  readonly lost: { at: number; what: string }[] = [];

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

  /** The trades and the branches of `kind` with all that it asks for, one block after the other, beside what stands (`held`). */
  private line(g: GrowsDef, kind: string, held: Set<string>, seen: string[] = []): { trades: Set<string>; branches: Set<string> } {
    const k = kindOf(g, kind)!, trades = new Set<string>(), branches = new Set<string>();
    if (held.has(kind) || seen.includes(kind)) return { trades, branches };
    if (!k.role && k.gives?.work) trades.add(k.gives.work.build);
    if (k.branch) branches.add(k.branch);
    // of what it may stand beside, what asks for the least itself
    const ways = k.asks?.some((a) => held.has(a)) ? [] : (k.asks ?? []).filter((a) => kindOf(g, a)).map((a) => this.line(g, a, held, [...seen, kind]));
    const least = ways.sort((a, b) => a.trades.size - b.trades.size)[0];
    for (const x of least?.trades ?? []) trades.add(x);
    for (const x of least?.branches ?? []) branches.add(x);
    return { trades, branches };
  }

  /** Would its branches bear those of `kind` and all that it asks for? Then only trades lack, and a level brings some. */
  private suits(q: Placed, kind: string): boolean {
    const g = this.p.def(q.build).grows!, held = g.kinds.filter((k) => this.count(q, k.id)), { branches } = this.line(g, kind, new Set(held.map((k) => k.id)));
    for (const k of held) if (k.branch) branches.add(k.branch);
    return this.agree(q, branches);
  }

  /** Does its next level bear more branches? */
  private widens(q: Placed): boolean {
    const max = this.room(q).quarter?.branches?.max;
    return max === undefined || (this.p.def(q.build).grows!.levels?.[q.level ?? 1]?.branches ?? 0) > max;
  }

  /** Has this quarter the trades and the branches left for `kind` and all that it asks for, once `plus` stands there? */
  private hosts(q: Placed, kind: string, plus?: string): boolean {
    const g = this.p.def(q.build).grows!, room = this.room(q).quarter, held = new Set(g.kinds.filter((k) => k.id === plus || this.count(q, k.id)).map((k) => k.id));
    if (held.has(kind) || !room?.trades) return true;
    const { trades, branches } = this.line(g, kind, held);
    for (const id of held) {
      const k = kindOf(g, id)!;
      if (!k.role && k.gives?.work) trades.add(k.gives.work.build);
      if (k.branch) branches.add(k.branch);
    }
    return trades.size <= room.trades.max && this.agree(q, branches);
  }

  /** May these branches stand together in the quarter: no more than its level allows, and none beside one it does not bear? */
  private agree(q: Placed, branches: Set<string>): boolean {
    const family = this.p.def(q.build).grows!.family, room = this.room(q).quarter?.branches, pairs = family && this.p.rules.settings.quarters?.neighbours[family];
    if (!room || room.max === undefined) return true;
    const list = [...branches];
    return list.length <= room.max && (!pairs || list.every((a, i) => list.slice(i + 1).every((b) => pairs.some((x) => x.includes(a) && x.includes(b)))));
  }

  /**
   * Does a block on the way to `goal` take the last quarter where something else, wanted and made nowhere yet, still
   * finds room for its whole line of trades (a sleeper yard beside its framer beside its carpenter)? The longest line
   * goes first, so that two of them never wait for each other.
   */
  private crowds(q: Placed, kind: string, goal: string): boolean {
    const g = this.p.def(q.build).grows!, long = (id: string) => this.line(g, id, new Set()).trades.size;
    const before = (id: string) => long(id) > long(goal) || (long(id) === long(goal) && id < goal);
    return g.kinds.some((k) => k.id !== goal && !k.role && this.wanted.has(k.gives?.work?.build ?? "") && long(k.id) > 1 && before(k.id) && gatesOf(this.p, { grow: this.p.def(q.build), kind: k })?.length === 0 &&
      this.hosts(q, k.id) && !this.hosts(q, k.id, kind) && !this.of(q.build).some((x) => x !== q && this.hosts(x, k.id)));
  }

  /** A machine that would stand in the dark: no power for it here, and no place left for what makes it. */
  private dark(q: Placed, kind: GrowKind): boolean {
    const { p } = this, first = source(p, q, kind);
    if (!first || first === "dark" || !q.grow?.grown.length) return first === "dark";
    // what makes its power finds no place either: no block, no level
    if (!this.next(q, first.id)) return true;
    const size = growSize(p.s, p.rules, q), trades = this.room(q).quarter?.trades;
    if (size?.next && !size.next.why) return false; // larger, it has more trades
    return !!trades && trades.used + [first, kind].filter((k) => !k.role && !this.count(q, k.id)).length > trades.max;
  }

  /** Does it live on what lies there, a deposit or a field to pick? That decides where it stands, however far. */
  digs = (q: Placed): boolean => !!this.p.def(q.build).grows?.kinds.some((k) => k.near === "ore" || (!!k.gives?.work && !!this.p.def(k.gives.work.build).extractor));

  /** The quarters of this build in the city, and those of mines and pickers beyond it (not those of the other outposts). */
  of = (build: string): Placed[] => this.p.all(build).filter((q) => q.id !== this.leaving && (!this.p.land.isOutpost(q) || this.digs(q)));

  units = (q: Placed): number => (q.grow?.done ?? []).reduce((n, u) => n + u.n, 0);

  /** Units of this kind grown or ordered. */
  count = (q: Placed, kind: string): number => [...q.grow!.done, ...q.grow!.order?.units ?? []].reduce((n, u) => n + (u.kind === kind ? u.n : 0), 0);

  private noRoom = (q: Placed, kind: string): boolean => this.p.s.time - (this.failed.get(`${q.id} ${kind}`) ?? -1e9) < AGAIN || this.dead(q, kind) || this.packed(q, kind);
  /** The posts of this kind give nothing any more: one more place there would stand empty as well. */
  private dead = (q: Placed, kind: string): boolean => this.p.parts(q.id).some((x) => x.part?.kind === kind && gone(this.p, x));

  /** The first block of a trade the city waits for, behind an order that may take its ground (that of a monument lasts too long to wait for)? */
  private blind(q: Placed, kind: string): boolean {
    const g = this.p.def(q.build).grows!, units = q.grow!.order?.units ?? [];
    return units.length > 0 && this.wanted.has(kindOf(g, kind)?.gives?.work?.build ?? "") && !units.some((u) => kindOf(g, u.kind)?.role === "monument");
  }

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

  /**
   * Would one more of what stands here already take the last places from a wanted block made nowhere yet, that this
   * quarter only can bear (a seventh radio workshop in the one laboratory with current, and no studio)?
   */
  private full(q: Placed, kind: string, goal: string): boolean {
    const { p } = this, def = p.def(q.build), g = def.grows!;
    // the places of its trades run out before its size does
    const free = (x: Placed) => {
      const at = this.room(x).quarter?.places, ordered = (x.grow!.order?.units ?? []).reduce((n, u) => n + u.n, 0);
      return Math.min(sizeOf(def, x) - this.units(x) - ordered, at?.max === undefined ? Infinity : at.max - at.used);
    }, left = free(q);
    if (left > 2 || !this.count(q, kind)) return false;
    const bears = (x: Placed, k: GrowKind) => this.hosts(x, k.id) && free(x) > 0 && source(p, x, k) !== "dark";
    return g.kinds.some((k) => k.id !== goal && k.id !== kind && !k.role && this.wanted.has(k.gives?.work?.build ?? "") && !!gatesOf(p, { grow: def, kind: k }) &&
      !this.of(q.build).some((x) => this.count(x, k.id)) && left <= (k.asks?.some((a) => this.count(q, a)) || !k.asks ? 1 : 2) && bears(q, k) && !this.of(q.build).some((x) => x !== q && bears(x, k)));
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
  private next(q: Placed, kind: string, goal = kind): Act | null {
    const { p } = this, g = p.def(q.build).grows!, first = source(p, q, kindOf(g, kind)!);
    if (this.aimed(q, goal)) return null;
    // no engine nor court for a block that its branches never let stand here
    if (kind === goal && this.why(q, kind) !== "branch_key" && !this.widens(q) && !this.suits(q, kind)) return null;
    // a machine comes after what makes its power
    if (first) return first === "dark" ? null : this.next(q, first.id, goal);
    const step = toward(g, this.room(q), kind);
    if (step && "study" in step) {
      const gates = chain(p, step.study);
      return gates?.length ? { do: "study", gates } : null;
    }
    const small = ["full", "places", "trades"].includes(this.why(q, kind)!);
    // what it asks for is of no use where the block itself could never follow: three refectories, and no cannery
    if (HABITS.lever.whole && step && kind === goal && this.why(q, kind) === "asks" && !this.hosts(q, kind)) return this.suits(q, kind) ? this.level(q) : null;
    if (step) {
      if (this.full(q, step.order, goal)) return this.level(q);
      if (!this.spares(q, step.order) || (HABITS.lever.lines && this.crowds(q, step.order, goal))) return null;
      if (!this.noRoom(q, step.order)) {
        // the ground is only known once what is ordered already has grown: the first of its trade waits for that
        if (this.blind(q, step.order)) return { do: "wait", what: `${q.build} grows` };
        if (this.ground(q, step.order)) return this.order(q, step.order);
      }
    }
    // the court that would make room finds no ground: a level gives the places all the same
    return small ? this.level(q) : null;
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
  private queued(q: Placed, kind?: string): { kind: string; n: number }[] {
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
    return { do: "pay", sort: "level", build: q.build, order: true, what: `${q.build} level ${size.next.level}`, cost: size.next.cost, run: () => done(p.send({ type: "levelUp", id: q.id }).every((e) => e.type !== "refused")) };
  }

  /**
   * One more unit among `ways`, the best first. `most`: quarters of one sort, at most. `near`: rather beside this place. Null: no way in this age.
   */
  more(ways: Way[], most = 1, near?: Point): Act | null {
    const { p } = this;
    let wait: Act | null = null, study: Study | null = null, dear: Act | null = null;
    const live = ways.filter((w) => gatesOf(p, w)?.length === 0);
    // where there is something to take; when there are quarters enough, wherever the kind has room
    const all = live.flatMap((w) => this.of(w.grow.id).filter((q) => !p.land.beyond(q) && !this.dark(q, w.kind)).map((q) => ({ w, q }))), full = live.every((w) => this.of(w.grow.id).length >= most);
    const stands = all.some(({ w, q }) => this.fed(q, w.kind)) || !full || live.some((w) => w.kind.near === "ore") ? all.filter(({ w, q }) => this.fed(q, w.kind)) : all.filter(({ w, q }) => !this.bare(q, w.kind));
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
          wait ??= { do: "wait", what: `${x.w.grow.id} level`, level: true };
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
    const camps = (!wait || (wait.do === "wait" && wait.level)) && ways.every((w) => ["harvest", "mine"].includes(w.grow.grows!.family ?? ""));
    if (later && (camps ? false : !surge || fresh)) return later;
    if (study && this.ready(study.gates) && !later) return study;
    // another quarter, the newest sort first
    for (const w of [...live].sort((a, b) => b.grow.age - a.grow.age)) {
      // those that stand have no way to this piece (their size, their branches, their trades): then one more
      const mine = this.of(w.grow.id);
      // a hamlet digs it far away: it grows by the trips of the mayor (act/hamlets.ts), one is enough
      if (mine.some((q) => p.land.beyond(q) && (this.count(q, w.kind.id) > 0 || this.aims.get(q.id)?.kind === w.kind.id))) continue;
      // its quarter makes no power: the current is brought to those that stand (lever/power.ts), one more would stand in the dark too
      if (mine.length && mine.every((q) => source(p, q, w.kind) === "dark")) continue;
      const closed = most > 0 && mine.every((q) => q.grow!.grown.length && (!q.rise || camps) && (this.dark(q, w.kind) || this.units(q) > 0 || this.noRoom(q, w.kind.id) || this.why(q, w.kind.id) === "near" || (w.kind.near === "ore" && !this.fed(q, w.kind))));
      // the camps that stand only wait for a level nobody can pay: one more, once the last has grown a little
      const spread = camps && !!later && w.grow.grows!.family === "harvest" && mine.length < 2 * SORTS && mine.every((q) => this.units(q) >= 4);
      if (!spread && mine.length >= (closed ? Math.max(most, w.kind.near === "ore" ? PITS : this.wanted.has(w.kind.gives?.work?.build ?? "") ? 2 * SORTS : SORTS) : most)) continue;
      // no place for one a moment ago: what those that stand can do, a level that waits for its price, is worth more
      if (later && this.missed?.({ what: w.grow.id, item: this.takes(w.kind)?.item })) continue;
      // homes in a young city: beside those who walk the most
      const beside = near && w.kind.gives?.beds && p.s.age < YOUNG && Math.hypot(near.x - p.land.camp.x, near.y - p.land.camp.y) <= YOUNG_REACH ? near : undefined;
      // a machine whose quarter makes no current: by a pole, never in the dark (lever/power.ts)
      if (this.lights && powerOf(p, w.kind)?.needs && powerOf(p, w.kind)!.grid === "electric" && !w.grow.grows!.kinds.some((k) => powerOf(p, k)?.gives)) return later ?? this.lights(w.grow.id);
      const act = this.place(w.grow, this.takes(w.kind)?.item, beside ?? this.feeds?.(w.kind) ?? this.pulls?.(w.grow), undefined, w.kind.gives?.work ? w.kind.id : undefined);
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
    // the first of them may grow on any side: about its start too, where the place was chosen for what lies there (land.ts)
    const near = (at: Point) => this.p.land.standing(at, ex.radius + (n ? (k.gives!.work!.radius ?? 0) * n : 2), ex.item);
    return near(mid) >= ex.need + 3 * n || (!n && near(q) >= ex.need);
  }

  /** Nothing to pick there and nobody who plants it: one more post would stay empty. */
  private bare(q: Placed, k: GrowKind): boolean {
    const ex = this.takes(k), { p } = this;
    if (!ex || !q.grow!.grown.length || k.id === "reaper" || ex.restPerMin || p.def(k.gives!.work!.build).needWater || ["meat", "hide", "fish"].includes(ex.item)) return false;
    const plants = p.parts(q.id).some((x) => p.def(x.build).planter && harvestRuleFor(p.rules, p.def(x.build).planter!.sheet, p.def(x.build).planter!.label)?.gives?.id === ex.item);
    return !plants && p.land.standing(centerOf(q), ex.radius + 2, ex.item) < ex.need;
  }

  /** Where a new quarter is wanted when nothing else says it. */
  pulls?: (def: BuildDef) => Point | undefined;

  /** The block each new quarter was founded for: no other trade takes its place there before it, for a while. */
  readonly aims = new Map<number, { kind: string; at: number }>();

  /** Is this quarter kept for another block than `goal`? */
  private aimed(q: Placed, goal: string): boolean {
    const aim = this.aims.get(q.id), g = this.p.def(q.build).grows!;
    // what it asks for, or what asks for it, is of the same line
    const leads = (from: string, to: string, deep = 3): boolean => from === to || (deep > 0 && !!kindOf(g, to)?.asks?.some((a) => leads(from, a, deep - 1)));
    if (aim && (leads(goal, aim.kind) || leads(aim.kind, goal))) return false;
    if (!aim || this.p.s.time - aim.at >= HABITS.lever.aim || this.count(q, aim.kind)) return false;
    if (this.stalled(g, aim.kind)) return false;
    const role = kindOf(g, goal)?.role;
    // a court or a key may lead to it; bonuses, decor and the current of others would take its ground
    return !role || ["bonus", "decor", "rest"].includes(role) || this.foreign(kindOf(g, goal)!, kindOf(g, aim.kind));
  }

  /**
   * Does a block, or what it asks for, or the machine of its power, cost a thing that is out and that nobody makes yet?
   * It cannot come before the trade that makes it: its ground is not kept, or that trade finds none (empty quarters for
   * the engine and the tool room, and no boiler shop that they both wait for).
   */
  private stalled(g: GrowsDef, kind: string, seen: string[] = []): boolean {
    const { p } = this, k = kindOf(g, kind);
    if (!k || seen.includes(kind)) return false;
    const made = (id: string) => p.s.placed.some((x) => x.built && !x.conf?.off && (p.def(x.build).workshop?.out.some((c) => c.id === id) || p.def(x.build).extractor?.item === id));
    if ((k.cost ?? []).some((c) => p.have(c.id) < c.n && p.rules.builds.some((b) => b.workshop?.out.some((o) => o.id === c.id)) && !made(c.id))) return true;
    const grid = powerOf(p, k)?.needs ? powerOf(p, k)!.grid : undefined, engine = grid && g.kinds.find((x) => powerOf(p, x)?.gives && powerOf(p, x)!.grid === grid);
    return [...k.asks ?? [], ...engine ? [engine.id] : []].some((id) => this.stalled(g, id, [...seen, kind]));
  }

  /** Does it still wait for the block it was founded for? */
  private keptFor(q: Placed): boolean {
    const aim = this.aims.get(q.id);
    return !!aim && this.p.s.time - aim.at < HABITS.lever.aim && !this.count(q, aim.kind) && !this.stalled(this.p.def(q.build).grows!, aim.kind);
  }

  /** Does this block make or carry a power the machine `aim` does not use? */
  private foreign(k: GrowKind, aim?: GrowKind): boolean {
    const build = k.gives?.work && this.p.def(k.gives.work.build), grid = build?.pole ? "electric" : build?.power?.gives ? build.power.grid : undefined;
    const own = aim && powerOf(this.p, aim);
    return !!grid && !(own?.needs && own.grid === grid);
  }

  /** Was no place found lately for this quarter (memory.ts)? */
  missed?: (act: { what: string; item?: string }) => boolean;

  /** The poles by which a quarter of this build found no room ("build x,y"): not looked at again. */
  readonly unlit = new Set<string>();
  /** Open ground for this build, and how many poles stood when it was looked for (lever/power.ts). */
  open?: { build: string; poles: number; at?: Point };

  /** Is its ground kept for a machine that can stand by few poles only (a laboratory), and that it does not have yet? */
  saves(q: Placed): boolean {
    const { p } = this, kinds = p.def(q.build).grows!.kinds, needy = kinds.filter((k) => powerOf(p, k)?.needs && powerOf(p, k)!.grid === "electric");
    return needy.length > 0 && !kinds.some((k) => powerOf(p, k)?.gives) && nets(p).some((n) => n.hosts.has(q.id)) && needy.some((k) => !this.of(q.build).some((x) => this.count(x, k.id)));
  }

  /** Current for the machines of a build whose quarters make none. */
  lights?: (build: string) => Act | null;

  /** Where a new quarter stands nearest to what its first block works with (lever/stores.ts). */
  feeds?: (kind: GrowKind) => Point | undefined;

  /** A mine too far for any street (act/hamlets.ts). */
  afar?: { price: (def: BuildDef, item: string) => Stack[]; found: (def: BuildDef, item: string) => Steps<boolean> };

  /** A new quarter; `item`: what its first post takes, to stand beside it; `pull`: rather there than near the centre; `lit`: in reach of one of these poles, or nowhere. */
  place(def: BuildDef, item?: string, pull = this.pulls?.(def), lit?: Hands["land"]["lit"], aim?: string): Act {
    const { p } = this;
    const run = function* (): Steps<boolean> {
      // nothing left of it round the city: far away, with its homes and all it needs
      const seat = item && def.grows!.kinds.some((k) => k.near === "ore") ? p.land.source(item, true) : null;
      if (seat && p.land.beyond(seat) && p.quarters.afar) return yield* p.quarters.afar.found(def, item!);
      p.land.plan.pull = pull;
      p.land.lit = lit;
      try {
        const ok = yield* p.raise(def.id, undefined, false, undefined, item);
        const last = p.s.placed.filter((q) => q.build === def.id).at(-1);
        if (ok && aim && last) p.quarters.aims.set(last.id, { kind: aim, at: p.s.time });
        if (lit && !ok) for (const at of lit.poles) p.quarters.unlit.add(`${def.id} ${at.x},${at.y}`);
        return ok;
      } finally {
        p.land.plan.pull = undefined;
        p.land.lit = undefined;
      }
    };
    return { do: "pay", sort: "quarter", build: def.id, what: def.id, item, cost: p.cost(def), run };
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
      const item = this.takes(k)?.item, act = this.more([{ grow: def, kind: k }], item ? 5 : list.length + 1);
      if (!item || act?.do !== "pay" || act.sort !== "quarter" || !this.missed?.({ what: def.id, item })) return act;
      // nothing of it grows in reach of the city: the quest only asks for the block, wherever it has room
      for (const x of list) {
        const here = this.within(x, [kind]);
        if (here && here.do !== "wait") return here;
      }
      return this.place(def);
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
      this.lost.push({ at: this.p.s.time, what: `${this.p.at(id)?.build}.${u.kind}` });
    }
    this.lost.splice(0, this.lost.length - LOST);
  }
}
