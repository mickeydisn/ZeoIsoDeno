/**
 * A player made of code, to play a whole game on the real rules: it walks at the player's speed
 * (1.6 tiles/s), gestures take their time, it thinks a little before each menu, and it paints the
 * paths tile by tile. Everything goes through `reduce` (one action at a time), like the page would.
 *
 * It is a measuring stick, not a clever player: it follows the table of the first ten minutes
 * (BUT-DU-JEU.md) and fetches what is missing from the nearest plant. It plays like someone who
 * discovers the game: it reads each new objective (6 s), takes its time in the menus (3 to 4 s).
 * An expert, who never stops, would be about a minute faster.
 */
import { count } from "@iso-engine/game/inventory.ts";
import { harvestRuleFor } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { Action, GameEvent, GameState, Point, Rules, WorldView } from "@iso-engine/game/types.ts";

export interface Plant {
  x: number;
  y: number;
  sheet: string;
  label: string;
}

/**
 * A world, always the same: a clearing, trees around, a grove 15 tiles east, rocks 25 tiles west
 * (the river bank), grass around. Distances count: the player walks 1.6 tiles per second.
 */
export function makeWorld(): Plant[] {
  const plants = new Map<string, Plant>();
  let seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const put = (x: number, y: number, sheet: string, label: string) => {
    x = Math.round(x);
    y = Math.round(y);
    if (Math.hypot(x, y) < 2.5 || plants.has(`${x},${y}`)) return false; // the clearing stays empty
    plants.set(`${x},${y}`, { x, y, sheet, label });
    return true;
  };
  const scatter = (n: number, cx: number, cy: number, r0: number, r1: number, sheet: string, labels: string[]) => {
    for (let placed = 0, guard = 0; placed < n && guard < 1000; guard++) {
      const a = rnd() * Math.PI * 2, d = r0 + rnd() * (r1 - r0);
      if (put(cx + Math.cos(a) * d, cy + Math.sin(a) * d, sheet, labels[Math.floor(rnd() * labels.length)])) placed++;
    }
  };
  scatter(26, 0, 0, 5, 18, "VoxTree", ["vox_tree_oak", "vox_tree_birch", "vox_tree_broad"]);
  scatter(14, 15, 6, 1, 4, "VoxTree", ["vox_tree_oak", "vox_tree_broad"]); // the grove
  scatter(7, 0, 0, 6, 16, "VoxTree", ["vox_tree_bushRound", "vox_tree_fern"]);
  scatter(7, -25, -4, 1, 3.5, "VoxRock", ["vox_rockLarge", "vox_stone_largeC"]);
  scatter(6, -21, 2, 1, 4, "VoxRock", ["vox_stone_smallC", "vox_rockSmall"]);
  scatter(30, 0, 0, 4, 14, "VoxFlower", ["vox_grass", "vox_grass_large", "vox_flower_redA"]);
  // a meadow of fibre plants beside the rocks (added after the others: they stay where they were)
  scatter(14, -19, -7, 1, 4, "VoxFlower", ["vox_plant_bush", "vox_crops_wheatA"]);
  scatter(9, -28, -7, 1, 3, "VoxRock", ["vox_rockLarge", "vox_stone_largeC"]); // a second quarry
  // a real grove at the wood post: a wild tree cut does not grow back, so a post that works for 25 minutes needs about 60 trees around it
  scatter(70, 15, 6, 0.5, 5.4, "VoxTree", ["vox_tree_oak", "vox_tree_birch", "vox_tree_broad"]);
  return [...plants.values()];
}

const SPEED = 1.6;
const STEP = 0.1;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export class Bot {
  s: GameState;
  readonly plants = makeWorld();
  /** When each milestone happened, in game seconds. */
  readonly marks: Record<string, number> = {};
  readonly refusals: string[] = [];
  /** What moved the game on, with its game time (the long robot reads the gaps between two lines). */
  readonly journal: { t: number; what: string }[] = [];
  events: GameEvent[] = [];
  pos: Point = { x: 0, y: 0 };
  /** Seconds the player will spend reading the new objective before acting. */
  private reading = 0;

  constructor(readonly rules: Rules, readonly pause = 1) {
    this.s = newGame(rules, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -90, y: 10 }, world: "bot", wreck: true });
  }

  get time() {
    return this.s.time;
  }

  view: WorldView = {
    near: (x, y, r) => this.plants.filter((p) => dist(p, { x, y }) <= r),
    blocked: (cells) => (cells.some((c) => this.plants.some((p) => p.x === c.x && p.y === c.y)) ? "Il y a une plante ici." : null),
  };

  send(a: Action) {
    const r = reduce(this.s, a, this.rules, this.view);
    this.s = r.state;
    for (const e of r.events) {
      if (e.type === "refused") this.refusals.push(`${this.s.time.toFixed(0)}s ${e.action}: ${e.reason}`);
      if (e.type === "built") this.journal.push({ t: this.s.time, what: `built ${e.build}` });
      if (e.type === "unlocked") this.journal.push({ t: this.s.time, what: `unlocked ${e.unlock}` });
      if (e.type === "ageUp") this.journal.push({ t: this.s.time, what: `age ${e.age}` });
      if (e.type === "citizenArrived") this.journal.push({ t: this.s.time, what: "citizen arrived" });
      if (e.type === "objectiveDone") {
        this.journal.push({ t: this.s.time, what: `objective ${e.id}` });
        this.marks[e.id] = this.s.time;
        this.reading += 6; // a first-time player reads the text and looks for the key
      }
    }
    this.events.push(...r.events);
    return r.events;
  }

  /** Searches the wreck beside the start (the capsule): walks up, holds the key until it is gone. */
  salvage() {
    const wreck = this.s.placed.find((p) => this.rules.builds.find((b) => b.id === p.build)?.salvage);
    if (!wreck) return;
    const def = this.rules.builds.find((b) => b.id === wreck.build)!;
    this.walkTo(wreck, 2);
    for (let t = 0; t < def.seconds + 0.5 && this.s.placed.some((p) => p.id === wreck.id); t += STEP) {
      this.send({ type: "work", id: wreck.id, dt: STEP });
      this.send({ type: "tick", dt: STEP });
    }
    if (this.s.placed.some((p) => p.id === wreck.id)) throw new Error(`capsule not searched: ${this.refusals.at(-1)}`);
  }

  /** Time passes (the camp works, the queue crafts) while the player stands still. */
  wait(seconds: number) {
    for (let t = 0; t < seconds - 1e-9; t += STEP) this.send({ type: "tick", dt: Math.min(STEP, seconds - t) });
  }

  /** Reads the new objective (a few seconds each time one is done). */
  private read() {
    const r = this.reading;
    this.reading = 0;
    this.wait(r * this.pause);
  }

  /** Time to read the screen, open a menu, think. */
  think(seconds: number) {
    this.wait(seconds * this.pause);
  }

  /** Walks until `reach` tiles from the target. */
  walkTo(to: Point, reach = 1.5) {
    for (let guard = 0; guard < 5000 && dist(this.pos, to) > reach; guard++) {
      const d = dist(this.pos, to);
      const k = Math.min(SPEED * STEP, d - reach + 0.01) / d;
      this.pos = { x: this.pos.x + (to.x - this.pos.x) * k, y: this.pos.y + (to.y - this.pos.y) * k };
      this.send({ type: "move", x: this.pos.x, y: this.pos.y });
      this.send({ type: "tick", dt: STEP });
    }
  }

  private alive(p: Plant) {
    return !(`${p.x},${p.y}` in this.s.harvested);
  }

  /** The plants alive that give `item`, nearest first. */
  sources(item: string): Plant[] {
    return this.plants
      .filter((p) => this.alive(p) && harvestRuleFor(this.rules, p.sheet, p.label)?.gives?.id === item)
      .sort((a, b) => dist(a, this.pos) - dist(b, this.pos));
  }

  /** Takes one plant completely. */
  private pick(p: Plant) {
    this.walkTo(p, 1.8);
    for (let guard = 0; guard < 20 && this.alive(p); guard++) {
      const ev = this.send({ type: "harvest", x: p.x, y: p.y, sheet: p.sheet, label: p.label });
      if (ev.some((e) => e.type === "refused" && e.reason !== "gesture_busy")) return;
      this.wait(this.rules.settings.gestureSeconds + 0.02);
    }
  }

  /** Gets `n` of `item` in the bag: from a pile that has it, else from the plants. */
  ensure(item: string, n: number) {
    this.read();
    // a far source: take more than needed, to walk there less often
    const first = this.sources(item)[0];
    const target = first && dist(first, this.pos) > 10 ? Math.max(n, 10) : n;
    for (let guard = 0; guard < 200 && count(this.s.inventory, item) < target; guard++) {
      const missing = n - count(this.s.inventory, item);
      const pile = this.s.placed.find((p) => p.built && p.build === "woodpile" && (p.store.find((x) => x.id === item)?.n ?? 0) >= Math.min(missing, 4));
      if (missing > 0 && pile && dist(pile, this.pos) < 14) {
        this.walkTo(pile, 2);
        // the carriers may have emptied it while the player walked: take what is left, if any
        const left = this.s.placed.find((q) => q.id === pile.id)?.store.find((x) => x.id === item)?.n ?? 0;
        if (left > 0) this.send({ type: "take", id: pile.id, item, n: Math.min(missing, left) });
        else this.pick(this.sources(item)[0]);
        this.think(0.5);
        continue;
      }
      const src = this.sources(item)[0];
      if (!src) {
        // nothing grows it: a hand or slab recipe makes it (a peg, a bucket, a lamp...), from what it asks
        const rec = this.rules.recipes.find((r) => r.out.id === item && !r.optional && (r.at === "hand" || r.at === "slab") && !this.rules.items.find((i) => i.id === item)?.tool);
        if (!rec) throw new Error(`nothing gives ${item}`);
        const times = Math.ceil((n - count(this.s.inventory, item)) / rec.out.n);
        for (const c of rec.in) this.ensure(c.id, c.n * times);
        if (rec.at === "slab") this.craftAtSlab(rec.id, times);
        else this.send({ type: "craft", recipe: rec.id, n: times });
        this.waitUntil(() => count(this.s.inventory, item) >= n, 120);
        if (count(this.s.inventory, item) < n) throw new Error(`could not make ${item}: ${this.refusals.at(-1)}`);
        continue;
      }
      this.pick(src);
    }
  }

  /** Makes sure the bag holds the whole cost (adding `extra`). */
  ensureCost(build: string, extra: Record<string, number> = {}) {
    const def = this.rules.builds.find((b) => b.id === build)!;
    const need: Record<string, number> = { ...extra };
    for (const c of def.cost) need[c.id] = (need[c.id] ?? 0) + c.n;
    // ropes are made from fibres: ask for the fibres when ropes are missing
    const ropes = need.rope ?? 0;
    for (const [item, n] of Object.entries(need)) if (item !== "rope") this.ensure(item, n);
    if (ropes) this.ensureRopes(ropes);
  }

  /** Ropes in the bag (made by hand, 3 fibres each). */
  ensureRopes(n: number) {
    const have = count(this.s.inventory, "rope") + this.s.queue.filter((j) => j.recipe === "rope").length;
    if (have >= n) return;
    this.ensure("fiber", (n - have) * 3);
    this.think(1);
    this.send({ type: "craft", recipe: "rope", n: n - have });
    // the queue works while the player goes on; wait only if the ropes are needed now
  }

  private taken(c: Point) {
    return this.s.placed.some((p) => p.cells.some((q) => q.x === c.x && q.y === c.y)) || !!this.s.paths[`${c.x},${c.y}`] ||
      this.plants.some((p) => p.x === c.x && p.y === c.y);
  }

  /** Puts a building on the free tile nearest to `near`, builds it by hand, returns its id. */
  build(build: string, near: Point): number {
    this.ensureCost(build);
    this.walkTo(near, 3);
    this.think(4); // the build menu (B), the ghost, R to turn
    let cell: Point | null = null;
    for (let r = 0; r < 6 && !cell; r++) {
      for (let dx = -r; dx <= r && !cell; dx++) {
        for (let dy = -r; dy <= r && !cell; dy++) {
          const c = { x: Math.round(near.x) + dx, y: Math.round(near.y) + dy };
          if (!this.taken(c) && dist(c, this.pos) <= 5) cell = c;
        }
      }
    }
    if (!cell) throw new Error("no free tile");
    const ev = this.send({ type: "place", build, x: cell.x, y: cell.y, r: 0, cells: [cell] });
    const placed = ev.find((e) => e.type === "placed");
    if (!placed || placed.type !== "placed") throw new Error(`place ${build} refused: ${this.refusals.at(-1)}`);
    const def = this.rules.builds.find((b) => b.id === build)!;
    this.walkTo(cell, 2); // hold E next to it
    for (let t = 0; t < def.seconds + 0.5 && !this.s.placed.find((p) => p.id === placed.id)?.built; t += STEP) {
      this.send({ type: "work", id: placed.id, dt: STEP });
      this.send({ type: "tick", dt: STEP });
    }
    if (!this.s.placed.find((p) => p.id === placed.id)?.built) throw new Error(`${build} not built: ${this.refusals.at(-1)}`);
    // a pen is empty until it has its pair
    if (def.herd) {
      for (const c of def.herd.buy) this.ensure(c.id, c.n);
      this.send({ type: "stock", id: placed.id, how: "buy" });
    }
    return placed.id;
  }

  /** Draws a path of tiles from building `a` to building `b`, walking along it. */
  path(a: number, b: number) {
    const pa = this.s.placed.find((p) => p.id === a)!, pb = this.s.placed.find((p) => p.id === b)!;
    const n = Math.max(Math.abs(pb.x - pa.x), Math.abs(pb.y - pa.y));
    this.walkTo(pa, 2);
    this.think(3); // choose the tool
    for (let i = 1; i < n; i++) {
      const t = { x: Math.round(pa.x + (pb.x - pa.x) * i / n), y: Math.round(pa.y + (pb.y - pa.y) * i / n) };
      this.walkTo(t, 1);
      this.send({ type: "path", tiles: [t], on: true });
    }
  }

  craftAtSlab(recipe: string, n = 1) {
    const slab = this.s.placed.find((p) => p.build === "slab" && p.built)!;
    this.walkTo(slab, 2);
    this.think(4); // the craft panel
    this.send({ type: "craft", recipe, n });
  }

  /** Waits (doing nothing useful) until `ok()`, for at most `max` seconds. */
  waitUntil(ok: () => boolean, max = 300) {
    for (let t = 0; t < max && !ok(); t += 0.5) this.wait(0.5);
  }
}
