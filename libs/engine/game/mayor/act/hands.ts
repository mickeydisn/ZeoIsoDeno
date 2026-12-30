/**
 * The hands of whoever plays by himself: they walk, pick, take from reserves, craft, place and build, only with the
 * player's actions, on the real map (sight.ts). Nothing is given and no state is edited. Two play with them: the mayor
 * of the town hall (mayor.ts) and the robot of the tests (libs/server/play/player.ts).
 */
import { joinQuarter } from "./crossing.ts";
import { outputRoom } from "../../work/workshops.ts";
import { difficultyOf } from "../../day/difficulty.ts";
import { growMissing } from "../../growing/pay.ts";
import type { GrowAnswer, GrowAsk } from "../../growing/types.ts";
import { takesHands } from "../../work/handHelp.ts";
import { askOf } from "../../growing/land.ts";
import type { Ctx } from "../../ctx.ts";
import { centerOf } from "../../roads/graph.ts";
import { count, room } from "../../goods/inventory.ts";
import type { Action, BuildDef, Citizen, Job, GameEvent, GameState, Inventory, Placed, Point, Rules, Stack } from "../../types.ts";
import { capacityOf } from "../../sites/levels.ts";
import { roomFor } from "../../goods/stacks.ts";
import { depotRoom } from "../../goods/piles.ts";
import { Land } from "../place/land.ts";
import { Quarters } from "../place/quarters.ts";
import { headsOf, PAIR } from "../../work/herds.ts";
import { animalsNear, GAME_HIDE, GAME_MEAT } from "../../day/nourriture.ts";
import { indexOf } from "../see/index.ts";
import type { Plant, Sight } from "../see/sight.ts";
import type { Steps } from "./steps.ts";
import { dist } from "../../common.ts";

/** The pace of the page's player (iso-game/3d/player.ts), in tiles per second: 4.2 walking, 7.1 running. These hands run on the long ways only, a little slower than the best. */
const WALK = 4.2;
const RUN = 6;
/** A quarter whose way to the streets is this short is joined once grown, by a street two wide (../cityMayor/day/join.ts). */
const NEAR_STREET = 8;

export abstract class Hands {
  abstract s: GameState;
  /** One action, by the rules: what it gave, refusals included. */
  abstract send(a: Action): GameEvent[];
  /** What the generator answers to a growing building, when it can be asked at once (the page asks it aside). */
  answer?(def: BuildDef, ask: GrowAsk): GrowAnswer;
  /** Told what happened on a far trip (the log of the robot). */
  note?(text: string): void;

  pos: Point = { x: 0, y: 0 };
  readonly land: Land;
  readonly quarters: Quarters;
  /** Game seconds spent, by kind of work. */
  readonly spent: Record<string, number> = {};
  private doing = "other";
  /** The mayor looks at the game after each second (daily.ts). */
  seen?: (s: GameState, events: GameEvent[]) => void;

  constructor(readonly rules: Rules, readonly world: Sight, land?: (p: Hands) => Land) {
    this.land = land?.(this) ?? new Land(this);
    this.quarters = new Quarters(this);
  }

  /** The bag these hands fill, and what they are crafting. */
  get bag(): Inventory {
    return this.s.inventory;
  }
  get crafts(): readonly Job[] {
    return this.s.queue;
  }

  // ---------- time ----------

  /** Counts the time of `work` under a name (what is done all day). */
  *as<T>(name: string, work: () => Steps<T>): Steps<T> {
    const before = this.doing;
    this.doing = name;
    try {
      return yield* work();
    } finally {
      this.doing = before;
    }
  }

  *wait(seconds: number): Steps {
    this.spent[this.doing] = (this.spent[this.doing] ?? 0) + seconds;
    yield seconds;
  }

  *walkTo(target: Point | Placed, reach = 1.5): Steps {
    // the rules measure from the middle: from the corner of a warehouse everything was "too far", again and again
    const to = "cells" in target ? centerOf(target) : target;
    while (dist(this.pos, to) > reach + 0.02) {
      const d = dist(this.pos, to), speed = d > 25 ? RUN : WALK, step = Math.min(speed, d - reach);
      this.pos = { x: this.pos.x + (to.x - this.pos.x) * step / d, y: this.pos.y + (to.y - this.pos.y) * step / d };
      this.send({ type: "move", ...this.pos });
      yield* this.wait(Math.min(1, step / speed));
    }
  }

  // ---------- what there is ----------

  private defs = new Map<string, BuildDef>();
  def = (id: string): BuildDef => {
    if (!this.defs.size) for (const b of this.rules.builds) this.defs.set(b.id, b);
    return this.defs.get(id)!;
  };
  /** The building of this number, the pieces of this quarter, the people of this post (see/index.ts). */
  at = (id: number | null | undefined): Placed | undefined => id == null ? undefined : indexOf(this.s).placed.get(id);
  parts = (id: number): readonly Placed[] => indexOf(this.s).parts.get(id) ?? [];
  crew = (id: number): readonly Citizen[] => indexOf(this.s).crews.get(id) ?? [];
  all = (id: string) => this.s.placed.filter((p) => p.build === id);
  /** The carters of a mine or a harvest serve their quarter alone: they are no relays of the city. */
  role = (role: string) => this.s.placed.filter((p) => p.built && this.def(p.build).role === role && !this.def(p.build).carry);
  /** The reserves of the city, or those within `r` tiles of a place. */
  depots = (at?: Point, r = 30) => this.role("depot").filter((p) => at ? dist(p, at) <= r : !this.land.isOutpost(p) && this.land.linked(p));
  /** On the way to a hamlet: what the bag holds is for it (the rules pay a line from the bag first). */
  travels = false;
  held = (item: string) => count(this.bag, item);
  static in = (list: Stack[], item: string) => list.find((x) => x.id === item)?.n ?? 0;
  stored = (item: string, from = this.depots()) => from.reduce((n, p) => n + Hands.in(p.store, item), 0);
  /** In the bag, the reserves and the workshops of the camp. */
  have = (item: string) => this.held(item) + this.stored(item) + this.shelved(item);
  /** In the workshops that made it: it is there, but somebody has to bring it. */
  shelved = (item: string) => this.made(item).reduce((n, p) => n + Hands.in(p.store, item), 0);
  /** On the heaps of the by-products (only the carriers take from them). */
  heaped = (item: string) => this.s.placed.reduce((n, p) => n + Hands.in(p.by ?? [], item), 0);
  made = (item: string) => this.s.placed.filter((p) => p.built && this.def(p.build).workshop && Hands.in(p.store, item) > 0);
  /** Free places, all ages together; `roomOf` says what one item finds. */
  space = (from = this.depots()) => from.reduce((n, p) => n + Math.max(0, depotRoom(p, this.def(p.build))), 0);
  capacity = (from = this.depots()) => from.reduce((n, p) => n + capacityOf(this.def(p.build), p), 0);
  /** Places for this item: a storage of an age holds the things of that age only. */
  roomOf = (item: string, from = this.depots()) => from.reduce((n, p) => n + roomFor(this.rules, p, item), 0);
  bagRoom = (item: string) => room(this.bag, this.rules.items, item);
  cost = (def: BuildDef): Stack[] => {
    const f = difficultyOf(this.s, this.rules).cost;
    return (def.stages?.length ? def.stages[0].cost : def.cost).map((s) => ({ id: s.id, n: Math.max(1, Math.round(s.n * f)) }));
  };

  // ---------- the bag ----------

  /** Puts in the camp's reserves what the bag holds above `keep`. */
  /** What stays in the bag whatever is done meanwhile: the matter of the piece the quest asks for. */
  keeps: Stack[] = [];
  /** The same, for what a block waits for (unstick.ts). */
  saves: Stack[] = [];
  *empty(keep: Stack[] = []): Steps {
    for (const id of new Set(this.bag.slots.map((x) => x.id))) {
      for (let guard = 0; guard < 40; guard++) {
        const extra = this.held(id) - Math.max(Hands.in(keep, id), Hands.in(this.keeps, id), Hands.in(this.saves, id));
        const to = this.depots().filter((p) => this.roomOf(id, [p]) > 0).sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
        if (extra <= 0 || !to) break;
        yield* this.walkTo(to, 2);
        const before = this.held(id);
        this.send({ type: "deposit", id: to.id, item: id, n: Math.min(extra, this.roomOf(id, [to])) });
        if (this.held(id) === before) break;
      }
    }
  }

  /** Brings the bag up to `n` of `item` from the reserves and the outputs of the workshops of the camp. */
  *take(item: string, n: number, from?: Placed[]): Steps {
    for (let guard = 0; guard < 60 && this.held(item) < n; guard++) {
      const near = (from?.map((p) => this.at(p.id)!) ?? [...this.depots(), ...this.made(item)]).filter((p) => p && Hands.in(p.store, item) > 0)
        .sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
      const got = near && Math.min(n - this.held(item), Hands.in(near.store, item), this.bagRoom(item));
      if (!got) return;
      yield* this.walkTo(near, 2);
      const before = this.held(item);
      this.send({ type: "take", id: near.id, item, n: Math.min(got, Hands.in(this.at(near.id)?.store ?? [], item)) });
      if (this.held(item) === before) return;
    }
  }

  /**
   * A quarter that has not grown yet: would its start still find room with `tiles` made into streets? A street laid
   * over it leaves it empty for good: it gives nothing and holds the place of the next one.
   */
  startFits(q: Placed, tiles: Point[]): boolean {
    if (!q.grow || q.grow.grown.length) return true;
    if (!this.answer) return false;
    const s = { ...this.s, paths: { ...this.s.paths, ...Object.fromEntries(tiles.map((t) => [`${t.x},${t.y}`, true as const])) } };
    return this.answer(this.def(q.build), askOf({ s, rules: this.rules, view: this.world.view } as unknown as Ctx, q)).ok;
  }

  /**
   * When no carrier takes it (`left`), a workshop full of what `cost` lacks makes no more until the hands take it, and a price above what
   * it holds would never be met: they keep it in the bag. True: something was taken.
   */
  *relieve(cost: Stack[], left: (item: string) => boolean): Steps<boolean> {
    for (const c of cost) {
      if (!left(c.id)) continue;
      // (what a full workshop holds is not at hand: others wait for it too)
      if (this.held(c.id) + this.stored(c.id) >= c.n || !this.bagRoom(c.id)) continue;
      const full = this.made(c.id).filter((q) => !outputRoom(q, this.def(q.build).workshop!)); // (no room for one more batch: 7 of 8 stop it too)
      const before = this.held(c.id);
      if (full.length) yield* this.take(c.id, c.n, full);
      if (this.held(c.id) > before) return true;
    }
    return false;
  }

  recipe = (item: string) => this.spare(item) ?? this.rules.recipes.find((r) => r.out.id === item && r.in.every((s) => !this.rules.items.find((i) => i.id === s.id)?.tool) && r.id !== "hide_rope" && r.id !== "galette" && !r.optional);
  /** The other way to make it, when the usual one has nothing left to start from: a rope of hide where no fiber grows any more. */
  private spare = (item: string) => {
    if (item !== "rope" || this.have("fiber") + this.held("fiber") >= 3 || !(this.have("hide") + this.held("hide"))) return undefined;
    return this.rules.recipes.find((r) => r.id === "hide_rope" && (!r.needs || this.s.unlocks.includes(r.needs)));
  };

  /** Can `cost` be had now, with the reserves, the bag and the crafts by hand, without touching `kept`? The first thing that lacks, or null. */
  lacks(cost: Stack[], kept?: Set<string>): string | null {
    const pool = new Map<string, number>();
    const need = (id: string, n: number, depth: number): string | null => {
      if (kept?.has(id)) return id;
      const has = pool.get(id) ?? this.have(id), used = Math.min(has, n);
      pool.set(id, has - used);
      if (used >= n) return null;
      const r = depth < 5 ? this.recipe(id) : undefined;
      if (!r || !(r.at === "hand" || this.all(r.at).some((p) => p.built))) return id;
      const times = Math.ceil((n - used) / r.out.n);
      for (const s of r.in) {
        const no = need(s.id, s.n * times, depth + 1);
        if (no) return no;
      }
      return null;
    };
    for (const s of cost) {
      const no = need(s.id, s.n, 0);
      if (no) return no;
    }
    return null;
  }

  /** Brings the bag up to `n` of `item`, crafting what the reserves lack. */
  *fetch(item: string, n: number, depth = 0): Steps<boolean> {
    yield* this.take(item, n);
    const r = this.recipe(item);
    for (let guard = 0; guard < 12 && r && depth < 5 && this.held(item) < n; guard++) {
      const times = Math.min(10, Math.ceil((n - this.held(item)) / r.out.n));
      for (const s of r.in) if (!(yield* this.fetch(s.id, s.n * times, depth + 1))) return false;
      const table = r.at === "hand" ? null : this.all(r.at).filter((p) => p.built).sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
      if (table === undefined) return false;
      if (table) yield* this.walkTo(table, 2);
      this.send({ type: "craft", recipe: r.id, n: times });
      yield* this.as("craft", () => this.crafting(200));
    }
    return this.held(item) >= n;
  }

  /** Waits for what is being crafted, `most` seconds at most. */
  private *crafting(most: number): Steps {
    for (let t = 0; t < most && this.crafts.length; t++) yield* this.wait(1);
  }

  /** Makes a recipe by hand, `n` times (a tool too). */
  *craft(id: string, n = 1): Steps<boolean> {
    const r = this.rules.recipes.find((x) => x.id === id)!, table = r.at === "hand" ? null : this.all(r.at).find((q) => q.built);
    if (table === undefined || this.lacks(r.in.map((c) => ({ id: c.id, n: c.n * n })))) return false;
    yield* this.empty(r.in);
    // the rarest first, before somebody else takes it; what was found stays in the bag for the next try
    for (const c of [...r.in].sort((x, y) => this.have(x.id) / x.n - this.have(y.id) / y.n)) if (!(yield* this.fetch(c.id, c.n * n))) return false;
    if (table) yield* this.walkTo(table, 2);
    const ok = !this.send({ type: "craft", recipe: id, n }).some((e) => e.type === "refused");
    yield* this.as("craft", () => this.crafting(300));
    return ok;
  }

  /** Brings what the next level of a building still waits for. */
  *bringRise(q: Placed): Steps<boolean> {
    const due = q.rise?.due ?? [];
    if (!due.length || this.lacks(due.map((d) => ({ id: d.id, n: 1 })))) return false;
    for (const d of due) yield* this.fetch(d.id, Math.min(d.n, 200, this.have(d.id) + this.held(d.id)));
    if (!due.some((d) => this.held(d.id))) return false;
    yield* this.walkTo(q, 2);
    this.send({ type: "riseBring", id: q.id });
    return true;
  }

  // ---------- plants and ores ----------

  /** Picks `n` more of `item` on the plants and ores, the nearest first. Gives what was picked. */
  /** The nearest plant of it that stands, however far. */
  wild(item: string, from: Point): Point | undefined {
    const { harvested, time } = this.s, stands = (t: number | null | undefined) => t === undefined || (t !== null && t <= time);
    let best: Point | undefined, far = Infinity;
    for (const q of this.world.of(item)) {
      const d = dist(q, from);
      if (d < far && stands(harvested[`${q.x},${q.y}`])) [best, far] = [q, d];
    }
    return best;
  }

  *pick(item: string, n: number, near: Point = this.pos): Steps<number> {
    return yield* this.as("gather", () => this.picking(item, n, near));
  }

  private *picking(item: string, n: number, near: Point): Steps<number> {
    const start = this.held(item), goal = start + Math.min(n, this.bagRoom(item));
    yield* this.walkTo(near, 12);
    const alive = (p: Point) => {
      const t = this.s.harvested[`${p.x},${p.y}`];
      return t === undefined || (t !== null && t <= this.s.time);
    };
    const bad = new Set<string>();
    for (let guard = 0; guard < 200 && this.held(item) < goal; guard++) {
      let best: Plant | null = null, far = Infinity;
      const list = item === "meat" || item === "hide" ? animalsNear(this.s.seed, this.pos.x, this.pos.y, 60).filter((a) => a.label === (item === "meat" ? GAME_MEAT : GAME_HIDE)) : this.world.of(item);
      for (const p of list) {
        const d = dist(p, this.pos);
        if (d < far && alive(p) && !bad.has(`${p.x},${p.y}`)) [best, far] = [p, d];
      }
      if (!best || far > 260) break;
      yield* this.walkTo(best, 2);
      for (let hits = 0; hits < 400 && this.held(item) < goal && alive(best); hits++) {
        const no = this.send({ type: "harvest", x: best.x, y: best.y, sheet: best.sheet, label: best.label }).find((e) => e.type === "refused");
        if (no?.type === "refused" && no.reason !== "gesture_busy") {
          if (no.reason === "bag_full" || no.reason === "ore_unknown") return this.held(item) - start;
          bad.add(`${best.x},${best.y}`);
          break;
        }
        yield* this.wait(this.rules.settings.gestureSeconds);
      }
    }
    return this.held(item) - start;
  }

  // ---------- buildings ----------

  /** Puts up one building at a good place: its site is planned, the bag brings the pieces, then hands work. */
  *raise(id: string, at: Point = this.land.camp, outpost = false, to?: Point, item?: string): Steps<boolean> {
    const def = this.def(id), find = () => this.land.spot(def, at, outpost, to, item);
    // a deposit still in the fog: the mayor goes and sees, nothing can be put up there before
    // (no room by the first one: the next, seen now, may be in the fog too)
    let spot: ReturnType<typeof find> = null;
    for (let last: Point | null = null, guard = 0; !spot && guard < 3; guard++) {
      const hidden = this.land.hidden(def, item);
      if (guard && (!hidden || (last && dist(hidden, last) < 1))) break;
      if (hidden) yield* this.as("trip", () => this.walkTo(last = hidden, 12));
      spot = find();
    }
    if (!spot) return false;
    if (!outpost) yield* this.empty(this.cost(def));
    for (const s of this.cost(def)) yield* this.fetch(s.id, Math.min(s.n, 20 * Math.max(1, this.bag.size - 3)));
    // the start of a quarter depends on the number it will get, and time went by: looked at again, now
    if (!(spot = find())) return false;
    const placed = this.send({ type: "place", build: id, x: spot.x, y: spot.y, r: 0, cells: spot.cells, plan: true }).find((e) => e.type === "placed");
    if (placed?.type !== "placed") {
      this.land.bad.add(`${id} ${spot.x},${spot.y}`);
      return false;
    }
    if (spot.road.length) {
      const laid = this.send({ type: "path", tiles: this.land.roadTo(spot, outpost), on: true });
      // refused: the small path, so that nothing stands alone
      if (laid.some((e) => e.type === "refused")) this.send({ type: "path", tiles: spot.road, on: true });
    }
    // a street far off is traced before the quarter grows: it then opens its door on the side the street comes from
    const q = def.grows && this.at(placed.id);
    // between the streets that stand: three ways in once its court stands
    const block = !!q && this.land.islets.close(q);
    if (q && !this.land.isOutpost(q)) yield* joinQuarter(this, q, NEAR_STREET);
    yield* this.work(placed.id);
    if (block) this.land.islets.enter(placed.id);
    return true;
  }

  /** Puts down by a growing building what the bag holds of `list`, walking there first. */
  *deliver(q: Placed, list: readonly Stack[]): Steps {
    if (!list.some((m) => this.held(m.id))) return;
    yield* this.walkTo(q, 2);
    for (const m of list) if (this.held(m.id)) this.send({ type: "deposit", id: q.id, item: m.id, n: Math.min(m.n, this.held(m.id)) });
  }

  /** Brings to a growing building what its order still lacks. */
  *supplyGrow(q: Placed, list = growMissing(this.rules, q, q.input)): Steps {
    for (const m of list) {
      yield* this.fetch(m.id, Math.min(m.n, 240));
      yield* this.deliver(q, [m]);
    }
  }

  /** The same for several at once: everything is loaded first, then each is served, the nearest first. */
  *supplyRound(list: { q: Placed; missing: Stack[] }[]): Steps {
    const all = new Map<string, number>();
    for (const { missing } of list) for (const m of missing) all.set(m.id, (all.get(m.id) ?? 0) + Math.min(m.n, 240));
    for (const [id, n] of all) yield* this.fetch(id, n);
    for (const left = [...list]; left.length;) {
      const { q, missing } = left.sort((a, b) => dist(b.q, this.pos) - dist(a.q, this.pos)).pop()!;
      if (!missing.some((m) => this.held(m.id))) continue;
      yield* this.walkTo(q, 2);
      // the carriers may have brought some meanwhile
      const now = this.at(q.id)!;
      yield* this.deliver(now, growMissing(this.rules, now, now.input));
    }
  }

  /** Puts beasts in a pen that has no pair yet: caught around it, else paid. */
  *herd(q: Placed): Steps<boolean> {
    const herd = this.def(q.build).herd;
    if (!herd || !q.built || headsOf(q, herd) >= PAIR) return false;
    if (this.send({ type: "stock", id: q.id, how: "catch" }).some((e) => e.type === "beastsIn")) return true;
    if (this.lacks(herd.buy)) return false;
    yield* this.empty(herd.buy);
    for (const c of herd.buy) yield* this.fetch(c.id, c.n);
    return this.send({ type: "stock", id: q.id, how: "buy" }).some((e) => e.type === "beastsIn");
  }

  /** The hands at a workshop for `seconds`, in a game that has it (handHelp.ts). False: it cannot be helped now. */
  *help(q: Placed, seconds: number): Steps<boolean> {
    if (!takesHands(this.rules, this.def(q.build), q)) return false;
    yield* this.walkTo(q, 2);
    return yield* this.as("help", () => this.helping(q.id, seconds));
  }

  private *helping(id: number, seconds: number): Steps<boolean> {
    for (let t = 0; t < seconds; t += 0.5) {
      if (this.send({ type: "work", id, dt: 0 }).some((e) => e.type === "refused")) return false;
      yield* this.wait(0.5);
    }
    return true;
  }

  /** Works on a site until it stands, or until it waits for pieces nobody has. */
  *work(id: number): Steps {
    yield* this.as("build", () => this.working(id));
  }

  private *working(id: number): Steps {
    const site = () => this.at(id);
    for (let guard = 0; guard < 600; guard++) {
      const p = site();
      if (!p || p.built) return;
      const due = p.due?.filter((d) => this.held(d.id) < d.n && (this.have(d.id) > this.held(d.id) || !!this.recipe(d.id)));
      if (due?.length && !this.land.isOutpost(p)) for (const d of due) yield* this.fetch(d.id, Math.min(d.n, 240));
      // the generator takes no tile where somebody stands: the player waits on the way to the door, which is kept free
      if (this.def(p.build).grows) yield* this.walkTo({ x: p.x + 2.5, y: p.y + 0.5 }, 0);
      else yield* this.walkTo(p, 2);
      const before = p.progress, owed = p.due?.reduce((n, d) => n + d.n, 0) ?? 0;
      this.send({ type: "work", id, dt: 1 });
      yield* this.wait(1);
      const now = site();
      if (now && !now.built && now.progress <= before + 1e-9 && (now.due?.reduce((n, d) => n + d.n, 0) ?? 0) >= owed) return;
    }
  }

  /** Searches the wreck beside the start. */
  *salvage(): Steps {
    const wreck = this.s.placed.find((p) => this.def(p.build).salvage);
    if (wreck) yield* this.work(wreck.id);
  }
}
