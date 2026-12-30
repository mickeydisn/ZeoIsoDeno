/** May this quarter take this block: its trades, its ground, what it lies on. */
import type { Act } from "../../act/option.ts";
import { harvestRuleFor } from "../../../rules/lookup.ts";
import { centerOf } from "../../../roads/graph.ts";
import type { Ctx } from "../../../ctx.ts";
import { askOf } from "../../../growing/land.ts";
import { stagesDone } from "../../../goals/monuments.ts";
import { nearSpots, roomContext } from "../../../quarters/room.ts";
import type { GrowKind, GrowsDef } from "../../../growing/types.ts";
import { sizeOf } from "../../../sites/levels.ts";
import type { Placed, Point, UnlockDef } from "../../../types.ts";
import { growSize } from "../../../sites/upgrade.ts";
import { gone } from "../../know/chain.ts";
import { HABITS } from "../../know/habits.ts";
import type { Hands } from "../../act/hands.ts";
import { powerOf, source } from "../currents.ts";
import { kindOf } from "../../../growing/lookup.ts";
import { gatesOf } from "../gates.ts";
import { growRoom, type GrowWhy } from "../../../growing/room.ts";

export abstract class Fit {
  protected abstract next(q: Placed, kind: string, goal?: string): Act | null;
  /** Pieces that found no room: "id kind", and when. */
  readonly failed = new Map<string, number>();

  /** The last blocks the game gave back, ordered and paid, for want of ground. */
  readonly lost: { at: number; what: string }[] = [];

  /** The builds of the trades that stand nowhere yet and are wanted (brain.ts, from the bill). */
  wanted = new Set<string>();

  /** The quarter on its way out (rearrange.ts): nothing more is ordered there. */
  leaving?: number;

  constructor(protected p: Hands) {}

  /**
   * Does the quarter keep a trade slot for each wanted block that asks for what it holds? Else a helper of another
   * chain takes the last one, and the block (a glassworks beside its sand washer) never has a place.
   */
  protected spares(q: Placed, kind: string): boolean {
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
  protected line(g: GrowsDef, kind: string, held: Set<string>, seen: string[] = []): { trades: Set<string>; branches: Set<string> } {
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
  protected suits(q: Placed, kind: string): boolean {
    const g = this.p.def(q.build).grows!, held = g.kinds.filter((k) => this.count(q, k.id)), { branches } = this.line(g, kind, new Set(held.map((k) => k.id)));
    for (const k of held) if (k.branch) branches.add(k.branch);
    return this.agree(q, branches);
  }

  /** Does its next level bear more branches? */
  protected widens(q: Placed): boolean {
    const max = this.room(q).quarter?.branches?.max;
    return max === undefined || (this.p.def(q.build).grows!.levels?.[q.level ?? 1]?.branches ?? 0) > max;
  }

  /** Has this quarter the trades and the branches left for `kind` and all that it asks for, once `plus` stands there? */
  protected hosts(q: Placed, kind: string, plus?: string): boolean {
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
  protected agree(q: Placed, branches: Set<string>): boolean {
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
  protected crowds(q: Placed, kind: string, goal: string): boolean {
    const g = this.p.def(q.build).grows!, long = (id: string) => this.line(g, id, new Set()).trades.size;
    const before = (id: string) => long(id) > long(goal) || (long(id) === long(goal) && id < goal);
    return g.kinds.some((k) => k.id !== goal && !k.role && this.wanted.has(k.gives?.work?.build ?? "") && long(k.id) > 1 && before(k.id) && gatesOf(this.p, { grow: this.p.def(q.build), kind: k })?.length === 0 &&
      this.hosts(q, k.id) && !this.hosts(q, k.id, kind) && !this.of(q.build).some((x) => x !== q && this.hosts(x, k.id)));
  }

  /** A machine that would stand in the dark: no power for it here, and no place left for what makes it. */
  protected dark(q: Placed, kind: GrowKind): boolean {
    const { p } = this, first = source(p, q, kind);
    if (!first || first === "dark" || !q.grow?.grown.length) return first === "dark";
    // what makes its power finds no place either: no block, no level
    // (asked for this block: a quarter kept for it is not closed to its engine)
    if (!this.next(q, first.id, kind.id)) return true;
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

  protected noRoom = (q: Placed, kind: string): boolean => this.p.s.time - (this.failed.get(`${q.id} ${kind}`) ?? -1e9) < HABITS.every.pieceAgain || this.dead(q, kind) || this.packed(q, kind);

  /** The posts of this kind give nothing any more: one more place there would stand empty as well. */
  protected dead = (q: Placed, kind: string): boolean => this.p.parts(q.id).some((x) => x.part?.kind === kind && gone(this.p, x));

  /** The first block of a trade the city waits for, behind an order that may take its ground (that of a monument lasts too long to wait for)? */
  protected blind(q: Placed, kind: string): boolean {
    const g = this.p.def(q.build).grows!, units = q.grow!.order?.units ?? [];
    return units.length > 0 && this.wanted.has(kindOf(g, kind)?.gives?.work?.build ?? "") && !units.some((u) => kindOf(g, u.kind)?.role === "monument");
  }

  /** Would it find its ground there? Asked of the generator before anything is paid; a no counts as a failure seen. */
  protected ground(q: Placed, kind: string): boolean {
    const { p } = this, { answer } = p, key = `${q.id} ${kind}`, stamp = `${this.units(q)} ${q.level ?? 1}`;
    // (what is ordered already changes the ground: seen when its turn comes)
    if (!answer || q.grow!.order || this.grounds.get(key) === stamp) return true;
    const alike = { ...q, grow: { ...q.grow!, order: { units: [{ kind, n: 1 }], got: [] } } } as unknown as Placed;
    const a = answer.call(p, p.def(q.build), askOf({ s: p.s, rules: p.rules, view: p.world.view } as unknown as Ctx, alike));
    if (a.ok && a.steps.length) return this.grounds.set(key, stamp), true;
    this.failed.set(key, p.s.time);
    return false;
  }

  protected grounds = new Map<string, string>();

  /** Several sorts of homes found no ground in this quarter: none of the others will, the next beds go to another quarter. */
  protected packed(q: Placed, kind: string): boolean {
    const g = this.p.def(q.build).grows, beds = (id: string) => !!g && !!kindOf(g, id)?.gives?.beds;
    if (!beds(kind)) return false;
    let n = 0;
    for (const [key, at] of this.failed) {
      const [id, sort] = key.split(" ");
      if (Number(id) === q.id && this.p.s.time - at < HABITS.every.packed && beds(sort)) n++;
    }
    return n >= HABITS.lever.sortsTried;
  }

  /**
   * Would one more of what stands here already take the last places from a wanted block made nowhere yet, that this
   * quarter only can bear (a seventh radio workshop in the one laboratory with current, and no studio)?
   */
  protected full(q: Placed, kind: string, goal: string): boolean {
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
  protected room(q: Placed) {
    const { p } = this, def = p.def(q.build);
    return growRoom(def.grows!, q.grow!.done, q.grow!.order?.units ?? [], p.s.unlocks, sizeOf(def, q), roomContext(p.s, p.rules, q, p.world.view));
  }

  protected why = (q: Placed, kind: string): GrowWhy | undefined => this.room(q).kinds.find((k) => k.id === kind)?.why;

  /** Can these researches be done now? One may wait for a stage of a monument. */
  protected ready = (gates: UnlockDef[]): boolean => gates.every((u) => !u.stage || stagesDone(this.p.s, this.p.rules, u.stage.build) >= u.stage.n);

  /** What a kind of post takes on the land. */
  protected takes = (k: GrowKind) => k.gives?.work ? this.p.def(k.gives.work.build).extractor : undefined;

  /** A post needs its plants, rocks or game round the quarter: is there enough for one more? */
  protected fed(q: Placed, k: GrowKind): boolean {
    const ex = this.takes(k);
    if (!ex || !q.grow!.grown.length || k.id === "reaper") return true;
    // a mine stands on its deposit, wherever it is in reach
    if (k.near === "ore") {
      const { s, rules, world: { view } } = this.p, spots = nearSpots(s, rules, view, q, this.p.def(q.build).grows!.reach, k);
      return !spots || spots.reduce((n, t) => n + Math.max(0, (view.amount?.(t.x, t.y) ?? HABITS.lever.lean) - (s.hits[`${t.x},${t.y}`] ?? 0)), 0) >= HABITS.lever.lean;
    }
    const mid = centerOf(q), n = this.count(q, k.id);
    // the first of them may grow on any side: about its start too, where the place was chosen for what lies there (land.ts)
    const near = (at: Point) => this.p.land.standing(at, ex.radius + (n ? (k.gives!.work!.radius ?? 0) * n : 2), ex.item);
    return near(mid) >= ex.need + 3 * n || (!n && near(q) >= ex.need);
  }

  /** Nothing to pick there and nobody who plants it: one more post would stay empty. */
  protected bare(q: Placed, k: GrowKind): boolean {
    const ex = this.takes(k), { p } = this;
    if (!ex || !q.grow!.grown.length || k.id === "reaper" || ex.restPerMin || p.def(k.gives!.work!.build).needWater || ["meat", "hide", "fish"].includes(ex.item)) return false;
    const plants = p.parts(q.id).some((x) => p.def(x.build).planter && harvestRuleFor(p.rules, p.def(x.build).planter!.sheet, p.def(x.build).planter!.label)?.gives?.id === ex.item);
    return !plants && p.land.standing(centerOf(q), ex.radius + 2, ex.item) < ex.need;
  }

  /** The block each new quarter was founded for: no other trade takes its place there before it, for a while. */
  readonly aims = new Map<number, { kind: string; at: number }>();

  /** Founded for this block and without it yet, with room for its line: no second one for the same block. */
  protected awaits(q: Placed, kind: GrowKind): boolean {
    const aim = this.aims.get(q.id);
    return aim?.kind === kind.id && this.p.s.time - aim.at < HABITS.lever.aim && !this.count(q, kind.id) && !this.p.land.beyond(q) && !this.noRoom(q, kind.id) && this.hosts(q, kind.id) && !this.dark(q, kind);
  }

  /** Is this quarter kept for another block than `goal`? */
  protected aimed(q: Placed, goal: string): boolean {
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
  protected stalled(g: GrowsDef, kind: string, seen: string[] = []): boolean {
    const { p } = this, k = kindOf(g, kind);
    if (!k || seen.includes(kind)) return false;
    const made = (id: string) => p.s.placed.some((x) => x.built && !x.conf?.off && (p.def(x.build).workshop?.out.some((c) => c.id === id) || p.def(x.build).extractor?.item === id));
    if ((k.cost ?? []).some((c) => p.have(c.id) < c.n && p.rules.builds.some((b) => b.workshop?.out.some((o) => o.id === c.id)) && !made(c.id))) return true;
    const grid = powerOf(p, k)?.needs ? powerOf(p, k)!.grid : undefined, engine = grid && g.kinds.find((x) => powerOf(p, x)?.gives && powerOf(p, x)!.grid === grid);
    return [...k.asks ?? [], ...engine ? [engine.id] : []].some((id) => this.stalled(g, id, [...seen, kind]));
  }

  /** Does it still wait for the block it was founded for? */
  protected keptFor(q: Placed): boolean {
    const aim = this.aims.get(q.id);
    return !!aim && this.p.s.time - aim.at < HABITS.lever.aim && !this.count(q, aim.kind) && !this.stalled(this.p.def(q.build).grows!, aim.kind);
  }

  /** Does this block make or carry a power the machine `aim` does not use? */
  protected foreign(k: GrowKind, aim?: GrowKind): boolean {
    const build = k.gives?.work && this.p.def(k.gives.work.build), grid = build?.pole ? "electric" : build?.power?.gives ? build.power.grid : undefined;
    const own = aim && powerOf(this.p, aim);
    return !!grid && !(own?.needs && own.grid === grid);
  }

  /** Was no place found lately for this quarter (memory.ts)? */
  missed?: (act: { what: string; item?: string }) => boolean;
}
