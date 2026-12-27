/**
 * The robot's hands: it walks, picks, takes from reserves, crafts, places and builds, only with the
 * player's actions, on the real map (world.ts). Nothing is given and no state is edited.
 */
import { difficultyOf } from "../../../../libs/engine/game/difficulty.ts";
import { growMissing } from "../../../../libs/engine/game/growing.ts";
import { takesHands } from "../../../../libs/engine/game/handHelp.ts";
import { centerOf } from "../../../../libs/engine/game/graph.ts";
import { count, room } from "../../../../libs/engine/game/inventory.ts";
import { newGame, reduce } from "../../../../libs/engine/game/state.ts";
import type { Action, BuildDef, GameEvent, GameState, Placed, Point, Rules, Stack } from "../../../../libs/engine/game/types.ts";
import { capacityOf } from "../../../../libs/engine/game/levels.ts";
import { roomFor } from "../../../../libs/engine/game/stacks.ts";
import { depotRoom } from "../../../../libs/engine/game/walking.ts";
import { generate, Land } from "./land.ts";
import { Quarters } from "./quarters.ts";
import { headsOf, PAIR } from "../../../../libs/engine/game/herds.ts";
import { animalsNear, GAME_HIDE, GAME_MEAT } from "../../../../libs/engine/game/nourriture.ts";
import type { Plant, RobotWorld } from "./world.ts";

/** The pace of the page's player (iso-game/3d/player.ts), in tiles per second: 4.2 walking, 7.1 running. The robot runs on the long ways only, a little slower than the best. */
const WALK = 4.2;
const RUN = 6;
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export class Player {
  s: GameState;
  pos: Point = { x: 0, y: 0 };
  readonly land: Land;
  /** The refusals met, by kind (to find a mistake of the robot or of the rules). */
  readonly refusals = new Map<string, number>();
  /** Game seconds spent by the player, by kind of work. */
  readonly spent: Record<string, number> = {};
  private doing = "other";
  launched = false;
  readonly quarters: Quarters;
  /** Every action sent, when asked for: played again from a new game, they must give the same game (no gift). */
  log?: Action[];

  constructor(readonly rules: Rules, readonly world: RobotWorld, difficulty: GameState["difficulty"] = "normal") {
    this.s = newGame(rules, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -90, y: 10 }, world: "robot", wreck: true, difficulty });
    this.land = new Land(this);
    this.quarters = new Quarters(this);
  }

  // ---------- time and actions ----------

  send(a: Action): GameEvent[] {
    this.log?.push(a);
    const r = reduce(this.s, a, this.rules, this.world.view);
    this.s = r.state;
    for (const e of r.events) {
      if (e.type === "refused") this.refusals.set(`${e.action}: ${e.reason}`, (this.refusals.get(`${e.action}: ${e.reason}`) ?? 0) + 1);
      if (e.type === "launched") this.launched = true;
    }
    // a growing building asks for its next unit: the generator answers, as the page does (and `grown` is in the log)
    for (const e of r.events) {
      if (e.type === "growFailed") this.quarters.fail(e.id, e.units);
      if (e.type !== "growReady") continue;
      this.send({ type: "grown", id: e.id, answer: generate(this.def(this.s.placed.find((q) => q.id === e.id)!.build), e.ask) });
    }
    return r.events;
  }

  /** Counts the time of `work` under a name (what the player does all day). */
  as<T>(name: string, work: () => T): T {
    const before = this.doing;
    this.doing = name;
    try {
      return work();
    } finally {
      this.doing = before;
    }
  }

  wait(seconds: number) {
    this.spent[this.doing] = (this.spent[this.doing] ?? 0) + seconds;
    for (let left = seconds; left > 1e-9; left -= 1) this.send({ type: "tick", dt: Math.min(1, left) });
  }

  walkTo(target: Point | Placed, reach = 1.5) {
    // the rules measure from the middle: from the corner of a warehouse everything was "too far", again and again
    const to = "cells" in target ? centerOf(target) : target;
    while (dist(this.pos, to) > reach + 0.02) {
      const d = dist(this.pos, to), speed = d > 25 ? RUN : WALK, step = Math.min(speed, d - reach);
      this.pos = { x: this.pos.x + (to.x - this.pos.x) * step / d, y: this.pos.y + (to.y - this.pos.y) * step / d };
      this.send({ type: "move", ...this.pos });
      this.wait(Math.min(1, step / speed));
    }
  }

  // ---------- what there is ----------

  private defs = new Map<string, BuildDef>();
  def = (id: string): BuildDef => {
    if (!this.defs.size) for (const b of this.rules.builds) this.defs.set(b.id, b);
    return this.defs.get(id)!;
  };
  all = (id: string) => this.s.placed.filter((p) => p.build === id);
  role = (role: string) => this.s.placed.filter((p) => p.built && this.def(p.build).role === role);
  /** The reserves of the city, or those within `r` tiles of a place. */
  depots = (at?: Point, r = 30) => this.role("depot").filter((p) => at ? dist(p, at) <= r : !this.land.isOutpost(p) && this.land.linked(p));
  held = (item: string) => count(this.s.inventory, item);
  static in = (list: Stack[], item: string) => list.find((x) => x.id === item)?.n ?? 0;
  stored = (item: string, from = this.depots()) => from.reduce((n, p) => n + Player.in(p.store, item), 0);
  /** In the bag, the reserves and the workshops of the camp. */
  have = (item: string) => this.held(item) + this.stored(item) + this.made(item).reduce((n, p) => n + Player.in(p.store, item), 0);
  /** On the heaps of the by-products (only the carriers take from them). */
  heaped = (item: string) => this.s.placed.reduce((n, p) => n + Player.in(p.by ?? [], item), 0);
  made = (item: string) => this.s.placed.filter((p) => p.built && this.def(p.build).workshop && Player.in(p.store, item) > 0);
  /** Free places, all ages together; `roomOf` says what one item finds. */
  space = (from = this.depots()) => from.reduce((n, p) => n + Math.max(0, depotRoom(p, this.def(p.build))), 0);
  capacity = (from = this.depots()) => from.reduce((n, p) => n + capacityOf(this.def(p.build), p), 0);
  /** Places for this item: a storage of an age holds the things of that age only. */
  roomOf = (item: string, from = this.depots()) => from.reduce((n, p) => n + roomFor(this.rules, p, item), 0);
  bagRoom = (item: string) => room(this.s.inventory, this.rules.items, item);
  cost = (def: BuildDef): Stack[] => {
    const f = difficultyOf(this.s, this.rules).cost;
    return (def.stages?.length ? def.stages[0].cost : def.cost).map((s) => ({ id: s.id, n: Math.max(1, Math.round(s.n * f)) }));
  };

  // ---------- the bag ----------

  /** Puts in the camp's reserves what the bag holds above `keep`. */
  empty(keep: Stack[] = []) {
    for (const id of new Set(this.s.inventory.slots.map((x) => x.id))) {
      for (let guard = 0; guard < 40; guard++) {
        const extra = this.held(id) - Player.in(keep, id);
        const to = this.depots().filter((p) => this.roomOf(id, [p]) > 0).sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
        if (extra <= 0 || !to) break;
        this.walkTo(to, 2);
        const before = this.held(id);
        this.send({ type: "deposit", id: to.id, item: id, n: Math.min(extra, this.roomOf(id, [to])) });
        if (this.held(id) === before) break;
      }
    }
  }

  /** Brings the bag up to `n` of `item` from the reserves and the outputs of the workshops of the camp. */
  take(item: string, n: number, from?: Placed[]) {
    for (let guard = 0; guard < 60 && this.held(item) < n; guard++) {
      const near = (from?.map((p) => this.s.placed.find((q) => q.id === p.id)!) ?? [...this.depots(), ...this.made(item)]).filter((p) => p && Player.in(p.store, item) > 0)
        .sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
      const got = near && Math.min(n - this.held(item), Player.in(near.store, item), this.bagRoom(item));
      if (!got) return;
      this.walkTo(near, 2);
      const before = this.held(item);
      this.send({ type: "take", id: near.id, item, n: Math.min(got, Player.in(this.s.placed.find((p) => p.id === near.id)?.store ?? [], item)) });
      if (this.held(item) === before) return;
    }
  }

  recipe = (item: string) => this.rules.recipes.find((r) => r.out.id === item && r.in.every((s) => !this.rules.items.find((i) => i.id === s.id)?.tool) && r.id !== "hide_rope" && r.id !== "galette" && !r.optional);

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
  fetch(item: string, n: number, depth = 0): boolean {
    this.take(item, n);
    const r = this.recipe(item);
    for (let guard = 0; guard < 12 && r && depth < 5 && this.held(item) < n; guard++) {
      const times = Math.min(10, Math.ceil((n - this.held(item)) / r.out.n));
      for (const s of r.in) if (!this.fetch(s.id, s.n * times, depth + 1)) return false;
      const table = r.at === "hand" ? null : this.all(r.at).filter((p) => p.built).sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
      if (table === undefined) return false;
      if (table) this.walkTo(table, 2);
      this.send({ type: "craft", recipe: r.id, n: times });
      this.as("craft", () => {
        for (let t = 0; t < 200 && this.s.queue.length; t++) this.wait(1);
      });
    }
    return this.held(item) >= n;
  }

  /** Makes a recipe by hand, `n` times (a tool too). */
  craft(id: string, n = 1): boolean {
    const r = this.rules.recipes.find((x) => x.id === id)!, table = r.at === "hand" ? null : this.all(r.at).find((q) => q.built);
    if (table === undefined || this.lacks(r.in.map((c) => ({ id: c.id, n: c.n * n })))) return false;
    this.empty(r.in);
    for (const c of r.in) if (!this.fetch(c.id, c.n * n)) return false;
    if (table) this.walkTo(table, 2);
    const ok = !this.send({ type: "craft", recipe: id, n }).some((e) => e.type === "refused");
    this.as("craft", () => {
      for (let t = 0; t < 300 && this.s.queue.length; t++) this.wait(1);
    });
    return ok;
  }

  /** Brings what the next level of a building still waits for. */
  bringRise(q: Placed): boolean {
    const due = q.rise?.due ?? [];
    if (!due.length || this.lacks(due.map((d) => ({ id: d.id, n: 1 })))) return false;
    for (const d of due) this.fetch(d.id, Math.min(d.n, 200, this.have(d.id) + this.held(d.id)));
    if (!due.some((d) => this.held(d.id))) return false;
    this.walkTo(q, 2);
    this.send({ type: "riseBring", id: q.id });
    return true;
  }

  // ---------- plants and ores ----------

  /** Picks `n` more of `item` on the plants and ores, the nearest first. Gives what was picked. */
  pick(item: string, n: number, near: Point = this.pos): number {
    return this.as("gather", () => {
      const start = this.held(item), goal = start + Math.min(n, this.bagRoom(item));
      this.walkTo(near, 12);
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
        this.walkTo(best, 2);
        for (let hits = 0; hits < 400 && this.held(item) < goal && alive(best); hits++) {
          const no = this.send({ type: "harvest", x: best.x, y: best.y, sheet: best.sheet, label: best.label }).find((e) => e.type === "refused");
          if (no?.type === "refused" && no.reason !== "gesture_busy") {
            if (no.reason === "bag_full" || no.reason === "ore_unknown") return this.held(item) - start;
            bad.add(`${best.x},${best.y}`);
            break;
          }
          this.wait(this.rules.settings.gestureSeconds);
        }
      }
      return this.held(item) - start;
    });
  }

  // ---------- buildings ----------

  /** Puts up one building at a good place: its site is planned, the bag brings the pieces, then hands work. */
  raise(id: string, at: Point = this.land.camp, outpost = false, to?: Point, item?: string): boolean {
    const def = this.def(id), find = () => this.land.spot(def, at, outpost, to, item);
    let spot = find();
    if (!spot) return false;
    if (!outpost) this.empty(this.cost(def));
    for (const s of this.cost(def)) this.fetch(s.id, Math.min(s.n, 20 * Math.max(1, this.s.inventory.size - 3)));
    // the start of a quarter depends on the number it will get, and time went by: looked at again, now
    if (!(spot = find())) return false;
    const placed = this.send({ type: "place", build: id, x: spot.x, y: spot.y, r: 0, cells: spot.cells, plan: true }).find((e) => e.type === "placed");
    if (placed?.type !== "placed") {
      this.land.bad.add(`${id} ${spot.x},${spot.y}`);
      return false;
    }
    if (spot.road.length) this.send({ type: "path", tiles: spot.road, on: true });
    this.work(placed.id);
    return true;
  }

  /** Brings to a growing building what its order still lacks. */
  supplyGrow(q: Placed, list = growMissing(this.rules, q, q.input)) {
    for (const m of list) {
      this.fetch(m.id, Math.min(m.n, 240));
      if (!this.held(m.id)) continue;
      this.walkTo(q, 2);
      this.send({ type: "deposit", id: q.id, item: m.id, n: Math.min(m.n, this.held(m.id)) });
    }
  }

  /** Puts beasts in a pen that has no pair yet: caught around it, else paid. */
  herd(q: Placed): boolean {
    const herd = this.def(q.build).herd;
    if (!herd || !q.built || headsOf(q, herd) >= PAIR) return false;
    if (this.send({ type: "stock", id: q.id, how: "catch" }).some((e) => e.type === "beastsIn")) return true;
    if (this.lacks(herd.buy)) return false;
    this.empty(herd.buy);
    for (const c of herd.buy) this.fetch(c.id, c.n);
    return this.send({ type: "stock", id: q.id, how: "buy" }).some((e) => e.type === "beastsIn");
  }

  /** The hands at a workshop for `seconds`, in a game that has it (handHelp.ts). False: it cannot be helped now. */
  help(q: Placed, seconds: number): boolean {
    if (!takesHands(this.rules, this.def(q.build), q)) return false;
    this.walkTo(q, 2);
    return this.as("help", () => {
      for (let t = 0; t < seconds; t += 0.5) {
        if (this.send({ type: "work", id: q.id, dt: 0 }).some((e) => e.type === "refused")) return false;
        this.wait(0.5);
      }
      return true;
    });
  }

  /** Works on a site until it stands, or until it waits for pieces nobody has. */
  work(id: number) {
    const site = () => this.s.placed.find((p) => p.id === id);
    this.as("build", () => {
      for (let guard = 0; guard < 600; guard++) {
        const p = site();
        if (!p || p.built) return;
        const due = p.due?.filter((d) => this.held(d.id) < d.n && (this.have(d.id) > this.held(d.id) || !!this.recipe(d.id)));
        if (due?.length && !this.land.isOutpost(p)) for (const d of due) this.fetch(d.id, Math.min(d.n, 240));
        // the generator takes no tile where somebody stands: the player waits on the way to the door, which is kept free
        if (this.def(p.build).grows) this.walkTo({ x: p.x + 2.5, y: p.y + 0.5 }, 0);
        else this.walkTo(p, 2);
        const before = p.progress, owed = p.due?.reduce((n, d) => n + d.n, 0) ?? 0;
        this.send({ type: "work", id, dt: 1 });
        this.wait(1);
        const now = site();
        if (now && !now.built && now.progress <= before + 1e-9 && (now.due?.reduce((n, d) => n + d.n, 0) ?? 0) >= owed) return;
      }
    });
  }

  /** Searches the wreck beside the start. */
  salvage() {
    const wreck = this.s.placed.find((p) => this.def(p.build).salvage);
    if (wreck) this.work(wreck.id);
  }
}
