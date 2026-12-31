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
import type { BuildDef, Placed, Point, UnlockDef } from "../../../types.ts";
import { growSize } from "../../../sites/upgrade.ts";
import { gone } from "../../know/chain.ts";
import { HABITS } from "../../know/habits.ts";
import type { Hands } from "../../act/hands.ts";
import { powerOf, source } from "../currents.ts";
import { kindOf } from "../../../growing/lookup.ts";
import { gatesOf } from "../gates.ts";
import { growRoom, type GrowWhy } from "../../../growing/room.ts";
import { toward } from "../../../quarters/pick.ts";

export abstract class Fit {
  protected abstract next(q: Placed, kind: string): Act | null;
  abstract level(q: Placed): Act | null;
  /** Pieces that found no room: "id kind", and when. */
  readonly failed = new Map<string, number>();

  /** The last blocks the game gave back, ordered and paid, for want of ground. */
  readonly lost: { at: number; what: string }[] = [];

  /** The builds of the trades that stand nowhere yet and are wanted (brain.ts, from the bill). */
  wanted = new Set<string>();

  /** The quarter on its way out (rearrange.ts): nothing more is ordered there. */
  leaving?: number;

  constructor(protected p: Hands) {}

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

  /** A block of a trade the city waits for, made nowhere yet, that no other sort of quarter hosts. */
  protected awaited(build: string, k: GrowKind): boolean {
    const id = k.gives?.work?.build;
    return !k.role && !!id && (this.wanted.has(id) || this.studied(id)) && !this.p.rules.builds.some((b) => b.id !== build && b.grows?.kinds.some((x) => x.gives?.work?.build === id)) &&
      !this.of(build).some((x) => this.count(x, k.id));
  }

  /** Do the researches open now ask for what it makes? Its place is kept before it is known. */
  private studied(build: string): boolean {
    const { p } = this, out = p.def(build).workshop?.out ?? [];
    return p.rules.unlocks.some((u) => u.age === p.s.age && !p.s.unlocks.includes(u.id) && u.cost.some((c) => out.some((o) => o.id === c.id)));
  }

  /** Would these stand here, one after the other, after `before` (researches taken as done)? */
  private holds(q: Placed, before: string[], kinds: string[]): boolean {
    const g = this.p.def(q.build).grows!, all = this.p.rules.unlocks.map((u) => u.id), units = [...before];
    for (const kind of kinds) {
      while (!units.slice(before.length).includes(kind)) {
        const step = toward(g, this.room(q, units, all), kind);
        if (!step || "study" in step || units.length > before.length + g.kinds.length) return false;
        units.push(step.order);
      }
    }
    return true;
  }

  /**
   * Would these blocks take the last room of an awaited one? A quarter with the current (or the only one that can host
   * it) keeps its unit, its place and its trade, as long as no level is open to it.
   */
  protected crowds(q: Placed, units: string[]): boolean {
    const g = this.p.def(q.build).grows!, size = growSize(this.p.s, this.p.rules, q);
    if ((size?.next && !size.next.why) || units.some((u) => kindOf(g, u)?.role === "monument" || this.awaited(q.build, kindOf(g, u)!))) return false;
    const kept: string[] = [];
    for (const k of g.kinds) {
      if (!this.awaited(q.build, k) || !this.holds(q, [], [...kept, k.id])) continue;
      if (source(this.p, q, k) !== "dark" || !this.of(q.build).some((x) => x !== q && this.holds(x, [], [k.id]))) kept.push(k.id);
    }
    return kept.length > 0 && !this.holds(q, units, kept);
  }

  /** May this block still come here: the quarter rises or is not there yet, or has (or can open) the room and the ground. */
  accepts(q: Placed, kind: string): boolean {
    if (!q.built || !q.grow?.grown.length || q.rise) return true;
    if (this.noRoom(q, kind)) return false;
    const line = this.blocks(q, [kind]);
    if ("study" in line) return true;
    if ("units" in line) return !line.units.some((u) => this.noRoom(q, u)) && !this.crowds(q, line.units) && this.ground(q, line.units[0]);
    return ["full", "places", "trades"].includes(this.why(q, kind)!) && !!this.level(q);
  }

  /** A machine that would stand in the dark: no power for it here, and no place left for what makes it. */
  protected dark(q: Placed, kind: GrowKind): boolean {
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

  /**
   * What a quarter is now: the one place where "empty, digs, on order" is read. `ores`: what its posts, grown or
   * ordered, take from the land; `empty`: nothing grown in it and nothing on order.
   */
  state(q: Placed): { started: boolean; ordered: number; empty: boolean; ores: Set<string> } {
    const g = this.p.def(q.build).grows!, order = q.grow!.order?.units ?? [], ordered = order.reduce((n, u) => n + u.n, 0);
    const ores = new Set([...q.grow!.done, ...order].flatMap((u) => this.takes(kindOf(g, u.kind)!)?.item ?? []));
    return { started: q.grow!.grown.length > 0, ordered, empty: !ordered && !this.units(q), ores };
  }

  /** Is this a sort of quarter that digs? */
  mine = (def: BuildDef): boolean => !!def.grows?.kinds.some((k) => k.near === "ore");

  /** Its post that digs `item`. */
  digger = (def: BuildDef, item: string): GrowKind | undefined => def.grows!.kinds.find((k) => k.near === "ore" && this.takes(k)?.item === item);

  /** Units of this kind grown or ordered. */
  count = (q: Placed, kind: string): number => [...q.grow!.done, ...q.grow!.order?.units ?? []].reduce((n, u) => n + (u.kind === kind ? u.n : 0), 0);

  protected noRoom = (q: Placed, kind: string): boolean => this.p.s.time - (this.failed.get(`${q.id} ${kind}`) ?? -1e9) < HABITS.every.pieceAgain || this.dead(q, kind) || this.packed(q, kind) || this.shut(q, kind);

  /** No ground for it: given back by the game since the quarter last changed, or refused as the memory knows (memory.ts). */
  private shut = (q: Placed, kind: string): boolean => this.grounds.get(`${q.id} ${kind}`) === `no ${this.shape(q)}` || !!this.missed?.({ what: `${q.build}.${kind}`, at: q.id });

  protected shape = (q: Placed): string => `${this.units(q)} ${q.level ?? 1}`;

  /** Started, still empty, and no ground there for a trade the city waits for: it only stands in the way of another. */
  cramped(q: Placed): boolean {
    const s = this.state(q);
    return s.started && s.empty && this.p.def(q.build).grows!.kinds.some((k) => this.wanted.has(k.gives?.work?.build ?? "") && this.failed.has(`${q.id} ${k.id}`) && this.noRoom(q, k.id));
  }

  /** The posts of this kind give nothing any more: one more place there would stand empty as well. */
  protected dead = (q: Placed, kind: string): boolean => this.p.parts(q.id).some((x) => x.part?.kind === kind && gone(this.p, x));

  /** The first block of a trade the city waits for, behind an order that may take its ground (that of a monument lasts too long to wait for)? */
  protected blind(q: Placed, kind: string): boolean {
    const g = this.p.def(q.build).grows!, units = q.grow!.order?.units ?? [];
    return units.length > 0 && this.wanted.has(kindOf(g, kind)?.gives?.work?.build ?? "") && !units.some((u) => kindOf(g, u.kind)?.role === "monument");
  }

  /** Would it find its ground there? Asked of the generator before anything is paid; a no counts as a failure seen. */
  protected ground(q: Placed, kind: string): boolean {
    const { p } = this, { answer } = p, key = `${q.id} ${kind}`, stamp = this.shape(q);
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

  /** What the quarter could take after its order. */
  protected room(q: Placed, more: string[] = [], unlocks = this.p.s.unlocks) {
    const { p } = this, def = p.def(q.build);
    return growRoom(def.grows!, q.grow!.done, [...q.grow!.order?.units ?? [], ...more.map((kind) => ({ kind, n: 1 }))], unlocks, sizeOf(def, q), roomContext(p.s, p.rules, q, p.world.view));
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

  /**
   * The blocks to order so that `kinds` stand here, each taken by the game's own check after those before it: the
   * whole line, or nothing and why.
   */
  protected blocks(q: Placed, kinds: string[]): { units: string[] } | { study: string } | { why: string } {
    const g = this.p.def(q.build).grows!, units: string[] = [];
    for (const kind of kinds) {
      while (!units.includes(kind)) {
        const room = this.room(q, units), step = toward(g, room, kind);
        if (step && "study" in step) return step;
        if (!step || units.length > g.kinds.length) return { why: room.kinds.find((k) => k.id === kind)?.why ?? "no place in any quarter" };
        units.push(step.order);
      }
    }
    return { units };
  }

  /** Does its price hold a thing that is out and that nobody makes yet? */
  protected unmade(k: GrowKind): boolean {
    const { p } = this, made = (id: string) => p.s.placed.some((x) => x.built && !x.conf?.off && (p.def(x.build).workshop?.out.some((c) => c.id === id) || p.def(x.build).extractor?.item === id));
    return (k.cost ?? []).some((c) => p.have(c.id) < c.n && p.rules.builds.some((b) => b.workshop?.out.some((o) => o.id === c.id)) && !made(c.id));
  }

  /** Was no place found lately for this quarter (memory.ts)? */
  missed?: (act: { what: string; item?: string; at?: number }) => boolean;
}
