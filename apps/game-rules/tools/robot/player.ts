/**
 * The robot's hands: it walks, picks, takes from reserves, crafts, lays paths and builds, only with
 * the player's actions. The land: one deposit per raw resource on a ring around the camp.
 */
import { count, room } from "../../../../libs/engine/game/inventory.ts";
import { harvestRuleFor } from "../../../../libs/engine/game/rules.ts";
import { difficultyOf } from "../../../../libs/engine/game/difficulty.ts";
import { revealed } from "../../../../libs/engine/game/fog.ts";
import type { BuildDef, GameState, Point, Rules, Stack } from "../../../../libs/engine/game/types.ts";
import { Bot, type Plant } from "../../tests/bot.ts";
import { plantsWhat, recipeFor } from "./plan.ts";

const SPEED = 1.6;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const key = (x: number, y: number) => `${x},${y}`;
const isRoad = (x: number, y: number) => y % 3 === 0 || x === 0;

/** The deposits: for each item taken from a plant, the best plant, 55 of them in a disc. */
function makeLand(rules: Rules) {
  const best = new Map<string, { sheet: string; label: string; n: number }>();
  for (const h of rules.harvest) {
    if (!h.gives || h.sheet === "Faune") continue;
    const label = (h.label ?? (h.sheet === "VoxTree" ? "vox_tree_oak" : "vox_rockLarge")).replace("*", "A");
    const old = best.get(h.gives.id);
    // a plant that grows back, or the one that holds the most (an ore)
    // a plant that grows back, or the one that holds the most (an ore)
    const worth = h.regrow !== null ? 1000 + h.regrow : h.gives.n;
    if (!old || worth > old.n) best.set(h.gives.id, { sheet: h.sheet, label, n: worth });
  }
  const plants: Plant[] = [], centers = new Map<string, Point>(), used = new Set<string>();
  [...best].forEach(([item, p], i) => {
    const a = i < 5 ? i / 5 * Math.PI * 2 + 0.6 : (i - 5) / Math.max(1, best.size - 5) * Math.PI * 2 + 0.1, r = i < 5 ? 17 : 34 + (i % 2) * 8;
    const mid = { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r) };
    centers.set(item, mid);
    for (let dx = -6; dx <= 6; dx++) {
      for (let dy = -6; dy <= 6; dy++) {
        const x = mid.x + dx, y = mid.y + dy;
        if ((dx + dy) % 2 || isRoad(x, y) || Math.hypot(dx, dy) > 6.5 || used.has(key(x, y))) continue;
        used.add(key(x, y));
        plants.push({ x, y, sheet: p.sheet, label: p.label });
      }
    }
  });
  return { plants, centers, used };
}

export class Player extends Bot {
  readonly land;
  /** Why the last thing wanted could not be had. */
  lack = "";
  /** The most pieces the player picks by hand of a thing a building already makes. */
  byHand = 30;

  constructor(rules: Rules, difficulty: GameState["difficulty"] = "normal") {
    super(rules, 0);
    if (difficulty !== "normal") this.send({ type: "difficulty", id: difficulty! });
    this.land = makeLand(rules);
    this.plants.length = 0;
    this.plants.push(...this.land.plants);
    const grid = new Map<string, Plant[]>();
    for (const p of this.plants) {
      const k = key(Math.floor(p.x / 8), Math.floor(p.y / 8));
      (grid.get(k) ?? grid.set(k, []).get(k)!).push(p);
    }
    this.view = {
      near: (x, y, r) => {
        const out: Plant[] = [];
        for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) {
          for (let j = Math.floor((y - r) / 8); j <= Math.floor((y + r) / 8); j++) {
            for (const p of grid.get(key(i, j)) ?? []) if (Math.hypot(p.x - x, p.y - y) <= r) out.push(p);
          }
        }
        return out;
      },
      blocked: (cells) => cells.some((c) => this.land.used.has(key(c.x, c.y))) ? "Il y a une plante ici." : null,
    };
  }

  /** One second of the game at a time: fast enough for hours of play. */
  override wait(seconds: number) {
    for (let left = seconds; left > 1e-9; left -= 1) this.send({ type: "tick", dt: Math.min(1, left) });
  }

  override walkTo(to: Point, reach = 1.5) {
    while (dist(this.pos, to) > reach + 0.02) {
      const d = dist(this.pos, to), k = Math.min(SPEED, d - reach) / d;
      this.pos = { x: this.pos.x + (to.x - this.pos.x) * k, y: this.pos.y + (to.y - this.pos.y) * k };
      this.send({ type: "move", x: this.pos.x, y: this.pos.y });
      this.send({ type: "tick", dt: Math.min(1, k * d / SPEED) });
    }
  }

  def = (id: string) => this.rules.builds.find((b) => b.id === id)!;
  depots = () => this.s.placed.filter((p) => p.built && this.def(p.build).role === "depot");
  stored = (item: string) => this.depots().reduce((n, p) => n + (p.store.find((x) => x.id === item)?.n ?? 0), 0);
  have = (item: string) => count(this.s.inventory, item) + this.stored(item);
  factor = () => difficultyOf(this.s, this.rules).cost;

  /** Puts in the reserves what the bag holds and `keep` does not ask. */
  empty(keep: Set<string>) {
    // the vials of the research in progress stay in the bag: they are used one by one
    const vials = this.rules.unlocks.find((u) => u.id === this.s.research?.unlock)?.cost.map((c) => c.id) ?? [];
    for (const slot of [...this.s.inventory.slots]) {
      if (keep.has(slot.id) || vials.includes(slot.id)) continue;
      const to = this.depots().filter((p) => p.store.reduce((n, x) => n + x.n, 0) < this.def(p.build).capacity!).sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
      if (!to) return;
      this.walkTo(to, 2);
      this.send({ type: "deposit", id: to.id, item: slot.id, n: slot.n });
    }
  }

  /** Brings the bag up to `n` of `item`: reserves, workshop outputs, a craft, the plants. False: cannot now (see `lack`). */
  fetch(item: string, n: number, depth = 0): boolean {
    const held = () => count(this.s.inventory, item);
    if (held() >= n) return true;
    if (this.rules.items.find((i) => i.id === item)?.tool) return this.s.tools.includes(item);
    for (let guard = 0; guard < 12 && held() < n; guard++) {
      const from = this.s.placed.filter((p) => p.built && (this.def(p.build).role === "depot" || this.def(p.build).workshop) && p.store.some((x) => x.id === item && x.n > 0))
        .sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
      if (!from) break;
      this.walkTo(from, 2);
      const there = this.s.placed.find((p) => p.id === from.id)?.store.find((x) => x.id === item)?.n ?? 0;
      const got = Math.min(n - held(), there, room(this.s.inventory, this.rules.items, item));
      if (got <= 0) break;
      this.send({ type: "take", id: from.id, item, n: got });
    }
    if (held() >= n) return true;
    const rec = depth < 4 ? recipeFor(this.rules, item, this.s.age) : undefined;
    const maker = this.s.placed.some((p) => p.built && (this.def(p.build).extractor?.item === item || this.def(p.build).workshop?.out.some((o) => o.id === item)));
    // a workshop with no carrier gives nothing by itself: the player crafts meanwhile
    const carried = this.s.placed.some((p) => p.built && this.def(p.build).role === "relay");
    if (rec && (!maker || !carried)) {
      const times = Math.min(8, Math.ceil((n - held()) / rec.out.n));
      for (const c of rec.in) if (!this.fetch(c.id, c.n * times, depth + 1)) return false;
      if (rec.at !== "hand") {
        const table = this.s.placed.find((p) => p.built && p.build === rec.at);
        if (!table) return this.no(rec.at);
        this.walkTo(table, 2);
      }
      this.send({ type: "craft", recipe: rec.id, n: times });
      this.waitUntil(() => !this.s.queue.length, 90);
      return held() >= n || this.no(item);
    }
    // by hand: only to start the camp, while no building makes it
    if (maker && n > this.byHand) return this.no(item);
    this.pickPlants(item, n);
    return held() >= n || this.no(item);
  }

  /** Picks up to `n` of `item` on the plants. */
  fetchByHand(item: string, n: number) {
    const [old, goal] = [this.byHand, count(this.s.inventory, item) + Math.min(n, room(this.s.inventory, this.rules.items, item))];
    this.byHand = Infinity;
    this.pickPlants(item, goal);
    this.byHand = old;
  }

  private pickPlants(item: string, n: number) {
    const held = () => count(this.s.inventory, item);
    for (let guard = 0; guard < 10 && held() < n; guard++) {
      const p = this.plants.filter((q) => !(key(q.x, q.y) in this.s.harvested) && harvestRuleFor(this.rules, q.sheet, q.label)?.gives?.id === item)
        .sort((a, b) => dist(a, this.pos) - dist(b, this.pos))[0];
      if (!p) break;
      this.walkTo(p, 1.8);
      for (let i = 0; i < 6 && held() < n && !(key(p.x, p.y) in this.s.harvested); i++) {
        const events = this.send({ type: "harvest", x: p.x, y: p.y, sheet: p.sheet, label: p.label });
        if (events.some((e) => e.type === "refused" && e.reason !== "gesture_busy")) return;
        this.wait(this.rules.settings.gestureSeconds);
      }
    }
  }

  private no(what: string) {
    this.lack = what;
    return false;
  }

  /** The whole cost in the bag (nothing is fetched when a part of it does not exist yet). */
  gather(cost: Stack[]): boolean {
    for (const s of cost) {
      const made = !this.land.centers.has(s.id) && !(recipeFor(this.rules, s.id, this.s.age) && !this.depots().some(() => this.s.placed.some((p) => this.def(p.build).role === "relay" && p.built))) && !!this.s.placed.some((p) => p.built && (this.def(p.build).extractor?.item === s.id || this.def(p.build).workshop?.out.some((o) => o.id === s.id)));
      if (made && this.have(s.id) + this.s.placed.reduce((n, p) => n + (this.def(p.build).workshop ? p.store.find((x) => x.id === s.id)?.n ?? 0 : 0), 0) < s.n) return this.no(s.id);
    }
    this.empty(new Set(cost.map((s) => s.id)));
    return cost.every((s) => this.fetch(s.id, s.n));
  }

  /** Paths from the camp's main road (x = 0) to the cell: along the row beside it. */
  road(to: Point) {
    const y = Math.round(to.y / 3) * 3, tiles: Point[] = [];
    for (let j = Math.min(0, y); j <= Math.max(0, y); j++) tiles.push({ x: 0, y: j });
    for (let x = Math.min(0, to.x); x <= Math.max(0, to.x); x++) tiles.push({ x, y });
    const fresh = tiles.filter((t) => !this.s.paths[key(t.x, t.y)]);
    if (fresh.length) this.send({ type: "path", tiles: fresh, on: true });
  }

  /** Cells a building may take, nearest to `near` first. */
  private *cells(near: Point) {
    const taken = new Set(this.s.placed.flatMap((p) => p.cells.map((c) => key(c.x, c.y))));
    for (let r = 0; r < 30; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          const c = { x: near.x + dx, y: near.y + dy };
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || isRoad(c.x, c.y) || taken.has(key(c.x, c.y))) continue;
          if (!this.land.used.has(key(c.x, c.y)) && !this.s.paths[key(c.x, c.y)] && revealed(this.s, this.rules, c.x, c.y)) yield c;
        }
      }
    }
  }

  /** Puts up one building beside a road: true when it stands (or its site is opened, for a monument). */
  raise(def: BuildDef, beside?: Point): boolean {
    if (!this.gather((def.stages?.length ? def.stages[0].cost : def.cost).map((s) => ({ id: s.id, n: Math.ceil(s.n * this.factor()) })))) return false;
    const item = def.extractor?.item;
    const wood = plantsWhat(this.rules, def);
    const near = beside ?? (wood ? this.land.centers.get(wood)! : item ? this.land.centers.get(item) ?? { x: -12, y: -12 } : def.role === "home" || def.role === "house" ? { x: -8, y: 7 } : { x: 6, y: 5 });
    this.walkTo(near, 4);
    let tries = 0;
    for (const c of this.cells(near)) {
      const events = this.send({ type: "place", build: def.id, x: c.x, y: c.y, r: 0, cells: [c] });
      const placed = events.find((e) => e.type === "placed");
      if (placed && placed.type === "placed") {
        this.road(c);
        this.work(placed.id);
        const pile = this.def("woodpile");
        if (def.extractor && Math.hypot(c.x, c.y) > 12 && this.have("wood") >= 4 && !this.depots().some((d) => dist(d, c) < 6)) this.raise(pile, c);
        return true;
      }
      const no = events.find((e) => e.type === "refused");
      if (no && no.type === "refused" && (no.reason === "far")) this.walkTo(c, 3);
      else if (no && no.type === "refused") this.lack = `${def.id}: ${no.reason}`;
      if (++tries > 40) return false;
    }
    return this.no(def.id);
  }

  /** Holds E on a site until it stands, or until it waits for the materials of a stage. */
  work(id: number) {
    const site = () => this.s.placed.find((p) => p.id === id)!;
    if (site().built) return;
    this.walkTo(site(), 2);
    for (let i = 0; i < 2000 && !site().built; i++) {
      const before = site().progress;
      this.send({ type: "work", id, dt: 1 });
      this.send({ type: "tick", dt: 1 });
      if (site().progress <= before + 1e-9) return;
    }
  }
}
