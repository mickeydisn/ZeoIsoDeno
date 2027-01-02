/**
 * A research quarter that burns, without its picture: the fire goes from tile to tile by heat, the wind helps it, each stuff
 * has its own danger; the player sprays, fills its tank at the wells, leads people out. Everything comes from
 * the seed, so that a second try begins as the first one did. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { FAR, type Field, fieldTo, follow, middle, tileAt } from "../beasts/field.ts";
import type { Level } from "../beasts/hero.ts";
import type { Packed } from "../pack.ts";
import { type Grid, levelAt, walk } from "../walk.ts";
import { type GiftId, GIFTS } from "./gifts.ts";
import { FIRE_QUARTERS, type FireQuarter, STUFF, type Stuff } from "./quarters.ts";
import {
  BACK, BAND, BURST, CALLS, type Cell, COALS, COOLS, COUNTS, DOME, OIL, STEAM, type Ember, FINALE, FIRST, type Flash, type Folk, type Fuse, type Gift, GROWS, HARD, HEAT, type Hero,
  type Input, JET, KEEP, LATER, LOST, NEAR, POINTS, type Pop, RAMP, REACH, REST, ROW, SAFE, SPEED, type Switch, TIMES, timesOf, WAVE, WET,
} from "./blazeRules.ts";
import { act, type Asked } from "./hose.ts";

export * from "./blazeRules.ts";

export class Blaze {
  readonly conf: FireQuarter;
  readonly grid: Grid;
  cells: Cell[] = [];
  /** What each tile heats: the tile, how much, the way there. */
  private near: { to: number; k: number; dx: number; dy: number }[][] = [];
  private lots: number[][];
  readonly houses: boolean[];
  fuses: Fuse[] = [];
  switches: Switch[] = [];
  folk: Folk[] = [];
  readonly wells: { x: number; y: number; z: number }[];
  gifts: Gift[] = [];
  embers: Ember[] = [];
  flashes: Flash[] = [];
  /** The fires that start later: when, and which tile. */
  later: { when: number; at: number; told: boolean }[] = [];
  readonly gate: { x: number; y: number; z: number };
  wind = { angle: 0, force: 0, next: 0, to: 0 };
  hero: Hero | null = null;
  time = 0;
  won = false;
  /** Why all is lost, once it is. */
  dead: "" | "fell" | "burnt" | "people" | "rocket" = "";
  /** What just happened, for so many seconds. */
  news = { text: "", left: 0, bad: false };
  /** The last gift had, for the page to tell it. */
  got: { id: GiftId; at: number } | null = null;
  /** The helper, while there is one. */
  helper = { x: 0, y: 0, z: 0, on: -1 };
  /** The great wave as it runs. */
  wave: { x: number; y: number; age: number; points: number } | null = null;
  /** The houses that burn. */
  private alight = new Set<number>();
  private ways: Field;
  private spots: number[];
  rng = () => 0;
  private solid: Uint8Array;
  score = 0;
  /** The most flames put out in a row. */
  longest = 0;
  /** Flames put out by hand; the most one great wave drowned. */
  doused = 0;
  drowned = 0;
  pops: Pop[] = [];
  /** What the score got at the end, line by line. */
  bonus: { quarter: number; lives: number } | null = null;
  /** The houses that gave their points: once each. */
  private paid = new Set<number>();

  /** No goal of its own: nothing burns until somebody lights it, nobody lives there, it is never won nor lost. */
  private readonly bare: boolean;

  /** How many lots may burn at once; 0: all. */
  private readonly most: number;

  /** 1, or THIRD_SCALE seen from behind: the figures, their speeds and what they reach are that much smaller. */
  readonly scale: number;

  /** `own`: a quarter in place of that of the map, `bare`, and `most`. */
  constructor(private made: Packed, readonly level: Level, own: { conf?: FireQuarter; bare?: boolean; most?: number; scale?: number } = {}) {
    const { fire, grid, start } = made, { w } = grid;
    this.bare = !!own.bare, this.most = own.most ?? 0, this.scale = own.scale ?? 1;
    if (!fire) throw new Error("nothing burns there");
    this.conf = own.conf ?? FIRE_QUARTERS[fire.id], this.solid = grid.solid, this.grid = { ...grid, solid: grid.solid.slice() };
    this.gate = { ...start, z: this.ground(start.x, start.y) };
    this.ways = fieldTo(grid, start.x, start.y);
    const add = (at: number, stuff: Stuff, lot: number, unit: number, top: number) => {
      const m = middle(grid, at);
      this.cells.push({ at, ...m, z: grid.level[at] * LEVEL_Z, top, lot, unit, stuff, is: STUFF[stuff], heat: 0, fire: 0, left: 1, wet: 0, foam: false, coals: 0, state: "whole" });
      return this.cells.length - 1;
    };
    this.lots = fire.lots.map((l, lot) => l.cells.map((c) => add(c.at, c.stuff, lot, c.unit, c.top)));
    this.houses = fire.lots.map((l) => l.house);
    for (const g of fire.grass) add(g.at, g.stuff, -1, 0, 0.1);
    // (what heats what: only near tiles, found by their place)
    const by = new Map(this.cells.map((c, i) => [c.at, i])), far = Math.floor(REACH);
    this.near = this.cells.map((c) => {
      const out: Blaze["near"][number] = [];
      for (let dx = -far; dx <= far; dx++) for (let dy = -far; dy <= far; dy++) {
        const d = Math.hypot(dx, dy), to = by.get(c.at + dy * w + dx);
        if (!d || d > REACH || to === undefined) continue;
        const same = c.lot >= 0 && this.cells[to].lot === c.lot;
        // (over a street only from one house to another)
        if (d > 2.3) { if (!same && c.lot >= 0 && this.cells[to].lot >= 0) out.push({ to, k: d < 3.2 ? 0.17 : 0.1, dx: dx / d, dy: dy / d }); continue; }
        out.push({ to, k: d < 1.1 ? same ? 1 : 0.8 : d < 1.5 ? same ? 0.5 : 0.4 : 0.26, dx: dx / d, dy: dy / d });
      }
      return out;
    });
    // open places that can be reached, far from each other, for the wells and the gifts
    const roomy = [...this.ways.keys()].filter((i) => this.ways[i] < FAR && [1, -1, w, -w].every((d) => this.ways[i + d] < FAR));
    const burns = new Set(fire.grass.map((g) => g.at)), clear = roomy.filter((i) => !burns.has(i) && this.near4(i).every((n) => !burns.has(n)));
    this.spots = clear.length > 20 ? clear : roomy;
    const counts = COUNTS[made.size], pick = subRng(made.seed, "fire wells");
    // (only inside: near something that is built)
    const built = this.cells.filter((c) => c.lot >= 0 && this.houses[c.lot]);
    this.spots = this.spots.filter((i) => { const m = middle(grid, i); return built.some((c) => Math.hypot(c.x - m.x, c.y - m.y) < 4); });
    this.wells = this.apart(counts.wells, [], pick).map((i) => this.placed(i));
    this.reset();
  }

  private near4 = (i: number) => [i + 1, i - 1, i + this.grid.w, i - this.grid.w];
  placed = (i: number) => { const m = middle(this.grid, i); return { ...m, z: this.grid.level[i] * LEVEL_Z }; };
  ground = (x: number, y: number) => Math.max(0, levelAt(this.made.grid, x, y)) * LEVEL_Z;
  /** So many of the spots, each as far as it can be from the others and from `from`. */
  apart(n: number, from: { x: number; y: number }[], rng: () => number, spots = this.spots): number[] {
    const out: number[] = [], had = [...from], all = spots.map((i) => ({ i, ...middle(this.grid, i) }));
    if (!all.length) return out;
    for (let k = 0; k < n; k++) {
      const best = !had.length ? all[Math.floor(rng() * all.length)] : all.reduce((a, b) => {
        const d = (s: typeof a) => Math.min(9, ...had.map((h) => Math.hypot(h.x - s.x, h.y - s.y)));
        return d(b) > d(a) + 0.01 ? b : a;
      }, all[Math.floor(rng() * all.length)]);
      out.push(best.i), had.push(best);
    }
    return out;
  }

  /** Everything as before the fire. */
  private reset(): void {
    const { made, conf } = this, counts = COUNTS[made.size], rng = this.rng = subRng(made.seed, "fire game");
    this.grid.solid.set(this.solid);
    for (const c of this.cells) Object.assign(c, { heat: 0, fire: 0, left: 1, wet: 0, foam: false, coals: 0, state: "whole" });
    this.time = 0, this.won = false, this.dead = "", this.news = { text: "", left: 0, bad: false }, this.got = null;
    this.embers = [], this.flashes = [], this.helper.on = -1, this.wave = null, this.alight.clear();
    this.score = this.longest = this.doused = this.drowned = 0, this.pops = [], this.bonus = null, this.paid.clear();
    this.wind = { angle: 0, to: 0, force: conf.wind.force, next: conf.wind.holds };
    // what bursts, unit by unit; the rocket is one
    this.fuses = this.lots.flatMap((lot) => {
      const units = new Map<number, number[]>();
      for (const i of lot) if (this.cells[i].is.does === "burst") units.set(this.cells[i].unit, [...units.get(this.cells[i].unit) ?? [], i]);
      return [...units.values()].map((cells): Fuse => {
        const own = cells.map((i) => this.cells[i]), mean = (f: (c: Cell) => number) => own.reduce((s, c) => s + f(c), 0) / own.length, rocket = own[0].stuff === "fuel", whole = rocket ? BURST.rocket : BURST.fuse;
        return { cells, x: mean((c) => c.x), y: mean((c) => c.y), z: mean((c) => c.z), top: Math.max(...own.map((c) => c.top)), left: whole, whole, lit: false, done: false, rocket };
      });
    });
    this.switches = this.lots.flatMap((lot, n) => {
      const door = lot.some((i) => this.cells[i].is.does === "shock") ? this.doorOf(n, 1) : null;
      return door ? [{ lot: n, ...door, held: 0, off: false }] : [];
    });
    if (this.bare) return void (this.folk = [], this.later = [], this.gifts = []);
    const homes = this.houses.flatMap((h, n) => h && this.lots[n].some((i) => this.cells[i].stuff !== "fuel") ? [n] : []), order = homes.map((n) => ({ n, r: rng() })).sort((a, b) => a.r - b.r).map((o) => o.n);
    this.folk = order.flatMap((lot): Folk[] => {
      const door = this.doorOf(lot, 0);
      return door ? [{ lot, door, ...door, look: -Math.PI / 2, goes: 0, state: "home", held: 0 }] : [];
    }).slice(0, counts.people);
    // barrels against the houses, away from the doors
    const { w } = this.grid, walls = new Set(this.lots.flatMap((l, n) => this.houses[n] ? l.map((i) => this.cells[i].at) : [])), busy = [this.gate, ...this.wells, ...this.switches, ...this.folk.map((f) => f.door)];
    const beside = [...this.ways.keys()].filter((i) => this.ways[i] < FAR && [1, -1, w, -w].some((d) => walls.has(i + d)) && busy.every((o) => Math.hypot(o.x - middle(this.grid, i).x, o.y - middle(this.grid, i).y) > 1.8));
    for (const i of this.apart(counts.barrels, [this.gate], subRng(made.seed, "fire barrels"), beside)) this.fuses.push({ cells: [], ...this.placed(i), top: 0.7, left: BURST.barrel, whole: BURST.barrel, lit: false, done: false, rocket: false, barrel: { wet: 0 } });
    // where the fires start: in the houses, far from the gate and from each other
    const middleOf = (lot: number) => { const own = this.lots[lot].map((i) => this.cells[i]); return { x: own.reduce((s, c) => s + c.x, 0) / own.length, y: own.reduce((s, c) => s + c.y, 0) / own.length }; };
    const calm = (lot: number) => this.lots[lot].filter((i) => !["fuel", "stone"].includes(this.cells[i].stuff));
    const able = order.filter((n) => calm(n).length), had: { x: number; y: number }[] = [this.gate], hearths: number[] = [];
    const hard = HARD[this.level], rank = conf.age - 1, fires = counts.fires + (rank > 2 ? 1 : 0), later = Math.round((counts.later + rank * RAMP.more) * hard.more);
    for (let k = 0; k < fires + later && able.length; k++) {
      // (all of them had theirs: the first ones again)
      const free = able.filter((n) => !hearths.slice(Math.floor(k / able.length) * able.length).includes(n));
      const best = free.map((n) => ({ n, d: Math.min(...had.map((h) => Math.hypot(h.x - middleOf(n).x, h.y - middleOf(n).y))) })).sort((a, b) => b.d - a.d)[0].n;
      hearths.push(best), had.push(middleOf(best));
    }
    const tile = (lot: number) => { const own = calm(lot); return own[Math.floor(rng() * own.length)]; };
    hearths.slice(0, fires).forEach((lot) => this.hearth(tile(lot)));
    // what is special there is in danger too: one fire in three starts in it, one in the rocket
    const does = this.cells.flatMap((c, i) => c.is.does && c.stuff !== "fuel" ? [i] : []), rocket = this.fuses.find((f) => f.rocket);
    const dry = conf.dry ? this.cells.flatMap((c, i) => c.lot < 0 && c.stuff === "grass" && this.near[i].some((n) => this.houses[this.cells[n.to].lot]) ? [i] : []) : [], risky = does.length ? does : dry;
    const under = rocket?.cells[Math.floor(rng() * rocket.cells.length)];
    // sooner and sooner, a breath, then the last ones at once
    let when = FIRST;
    this.later = hearths.slice(fires).map((lot, k, { length: n }) => {
      const at = k === 4 && under !== undefined ? under : k % 3 === 1 && risky.length ? risky[Math.floor(rng() * risky.length)] : tile(lot), own = when;
      if (k < n - FINALE) when += LATER * (1.25 - 0.5 * k / n) * hard.gap * RAMP.gap ** rank;
      return { when: own, at, told: false };
    });
    const angle = rng() * 2 * Math.PI;
    this.wind = { angle, to: angle, force: conf.wind.force, next: conf.wind.holds };
    this.gifts = this.apart(counts.gifts, [...this.wells, this.gate], rng).map((i, k) => ({ id: conf.gifts[k % conf.gifts.length], ...this.placed(i), away: 6 + k * 5 }));
  }

  /** Where one stands to be at the door of a lot, the `n`-th best; null: nowhere. */
  private doorOf(lot: number, n: number): { x: number; y: number; z: number } | null {
    const own = new Set(this.lots[lot].map((i) => this.cells[i].at)), grass = new Set(this.made.fire!.grass.map((g) => g.at)), out = new Map<number, number>();
    for (const at of own) for (const to of this.near4(at)) if (this.ways[to] < FAR && Math.abs(this.grid.level[to] - this.grid.level[at]) <= 1) out.set(to, this.ways[to] + (grass.has(to) ? 60 : 0));
    const doors = [...out].sort((a, b) => a[1] - b[1]).map(([i]) => i);
    // (the next one is not beside the first)
    const first = doors[0], pick = n ? doors.find((i) => Math.hypot(i % this.grid.w - first % this.grid.w, Math.floor(i / this.grid.w) - Math.floor(first / this.grid.w)) > 2.5) ?? doors.at(-1) : first;
    return pick === undefined ? null : this.placed(pick);
  }

  enter(): void {
    this.reset();
    this.hero = { x: this.gate.x, y: this.gate.y, look: Math.PI / 2, lives: HARD[this.level].lives, life: 1, water: 1, holds: 1, sprays: false, on: -1, combo: 0, row: 9, power: 0, hurt: 9, shocked: 9, fell: 9, back: 0, held: {}, dry: false };
  }

  tell(text: string, bad = false): void {
    this.news = { text, left: 3.6, bad };
  }
  private light(i: number, fire = 0.15): void {
    const c = this.cells[i];
    if (c.state !== "whole" || c.foam) return;
    if (this.most && c.lot >= 0) {
      const on = this.alit;
      if (!on.has(c.lot) && on.size >= this.most) return;
    }
    c.state = "fire", c.fire = fire, c.heat = 1, c.coals = 0;
  }
  /** The lots that burn. */
  get alit(): Set<number> {
    const on = new Set<number>();
    for (const c of this.cells) if (c.state === "fire" && c.lot >= 0) on.add(c.lot);
    return on;
  }
  has = (id: GiftId): boolean => (this.hero?.held[id] ?? 0) > 0;

  /** The share of the houses that still stands. */
  get kept(): number {
    let all = 0, ash = 0;
    for (const c of this.cells) if (c.lot >= 0 && this.houses[c.lot]) all++, ash += c.state === "ash" ? 1 : c.state === "fire" ? (1 - c.left) * 0.5 : 0;
    return all ? 1 - ash / all : 1;
  }
  get burning(): number {
    let n = 0;
    for (const c of this.cells) if (c.state === "fire") n++;
    return n;
  }
  /** One to three, once it is won. */
  get stars(): number {
    const lost = this.folk.filter((f) => f.state === "lost").length;
    return this.kept > 0.88 && !lost ? 3 : this.kept > 0.72 && lost < 2 ? 2 : 1;
  }

  /** `input` null: nobody came in yet; the fire waits for them. */
  update(dt: number, input: Asked | null): void {
    for (const f of this.flashes) f.age += dt;
    this.flashes = this.flashes.filter((f) => f.age < f.long);
    for (const p of this.pops) p.age += dt;
    this.pops = this.pops.filter((p) => p.age < 1.1);
    this.time += dt;
    if (!input || !this.hero || this.won || this.dead) return;
    this.news.left -= dt;
    const still = this.has("freeze");
    this.blow(dt);
    if (!still) this.burn(dt), this.dangers(dt), this.start(dt);
    act(this, dt, input);
    this.people(dt);
    this.help(dt), this.surge(dt), this.relief();
    this.judge();
  }

  private blow(dt: number): void {
    const { wind, conf } = this, was = wind.next;
    wind.next -= dt;
    if (was > 4 && wind.next <= 4) wind.to = wind.angle + (this.rng() < 0.5 ? -1 : 1) * (1.2 + this.rng() * 1.6), this.tell("Le vent va tourner !");
    if (wind.next <= 0) {
      wind.angle += (wind.to - wind.angle) * Math.min(1, dt * 1.6);
      if (Math.abs(wind.to - wind.angle) < 0.03) wind.angle = wind.to, wind.next = conf.wind.holds * (0.8 + this.rng() * 0.4);
    }
    wind.force += ((this.has("calm") ? 0 : conf.wind.force) - wind.force) * Math.min(1, dt * 1.5);
  }

  private burn(dt: number): void {
    const { cells, near, wind } = this, wx = Math.cos(wind.angle) * wind.force, wy = Math.sin(wind.angle) * wind.force, rain = this.has("rain");
    const rate = HEAT * HARD[this.level].spread * (rain ? 0.12 : 1) * dt;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      c.wet = Math.max(0, c.wet - dt);
      if (c.state === "whole") {
        c.heat = Math.max(0, c.heat - COOLS * dt);
        if (c.coals > 0 && (c.coals -= dt) <= 0 && !c.foam) this.light(i, 0.3), this.tell("Ça reprend feu !", true);
        continue;
      }
      if (c.state !== "fire") continue;
      c.fire = rain ? c.fire - 0.14 * dt : Math.min(1, c.fire + dt / GROWS);
      if (c.fire <= 0) { this.quench(c); continue; }
      c.left -= c.fire * dt / c.is.lasts;
      if (c.left <= 0) { c.state = "ash", c.fire = 0; continue; }
      const own = rate * c.fire * c.is.gives;
      for (const n of near[i]) {
        const to = cells[n.to];
        if (to.state !== "whole" || to.wet > 0 || to.foam) continue;
        // with the wind up to twice as fast, against it hardly
        to.heat += own * n.k * to.is.catch * Math.max(0.15, 1 + n.dx * wx + n.dy * wy);
        if (to.heat >= 1) this.light(n.to);
      }
    }
  }
  /** The fire of a tile goes out. */
  quench(c: Cell): void {
    c.state = "whole", c.fire = 0, c.heat = 0;
    if (c.is.does === "again" && !c.foam) c.coals = COALS;
    this.flashes.push({ kind: "steam", x: c.x, y: c.y, z: c.z + Math.min(1.5, c.top * 0.7), r: 0.5, age: 0, long: 0.9 });
  }

  private dangers(dt: number): void {
    const { cells, rng, wind } = this;
    for (const f of this.fuses) {
      if (f.done) continue;
      if (f.barrel) f.barrel.wet = Math.max(0, f.barrel.wet - dt);
      const lit = f.barrel ? !f.barrel.wet && cells.some((c) => c.state === "fire" && c.fire > 0.35 && Math.hypot(c.x - f.x, c.y - f.y) < 1.7) : f.cells.some((i) => cells[i].state === "fire" && cells[i].fire > 0.35);
      if (lit && !f.lit) this.tell(f.rocket ? "La fusée est en feu !" : f.barrel ? "Un baril va sauter : recule ou arrose !" : "Ça va exploser !", true);
      f.lit = lit;
      // cooled in time, it takes its breath again
      if (!lit) { f.left = Math.min(f.whole, f.left + dt * 2); continue; }
      if ((f.left -= dt) > 0) continue;
      f.done = true;
      this.blast(f);
    }
    // pages that fly: more of them the more books burn
    let books = 0;
    for (const c of cells) if (c.is.does === "embers" && c.state === "fire" && c.fire > 0.5) books++;
    if (books && this.embers.length < 5 && !this.has("rain") && rng() < dt * Math.min(0.3, 0.05 + books * 0.012) * HARD[this.level].spread) {
      const own = cells.filter((c) => c.is.does === "embers" && c.state === "fire" && c.fire > 0.5), c = own[Math.floor(rng() * own.length)];
      const a = wind.angle + (rng() - 0.5) * 1.1, d = 3 + rng() * (2 + 3 * wind.force), tx = c.x + Math.cos(a) * d, ty = c.y + Math.sin(a) * d;
      // it falls on what is there, or on the bare ground
      const to = cells.reduce((best, o, i) => o.state === "whole" && o.lot !== c.lot && Math.hypot(o.x - tx, o.y - ty) < (best < 0 ? 1.2 : Math.hypot(cells[best].x - tx, cells[best].y - ty)) ? i : best, -1);
      this.embers.push({ x: c.x, y: c.y, h: c.z + c.top, tx: to < 0 ? tx : cells[to].x, ty: to < 0 ? ty : cells[to].y, to, age: 0, long: 2.6 });
    }
    for (const e of this.embers) {
      e.age += dt;
      const c = cells[e.to];
      if (e.age >= e.long && c && c.state === "whole" && !c.wet && !c.foam && (c.heat += 0.75 * c.is.catch) >= 1) this.light(e.to);
    }
    this.embers = this.embers.filter((e) => e.age < e.long);
  }

  private blast(f: Fuse): void {
    const { cells, hero, rng } = this, r = f.rocket ? 9 : BURST.reach + Math.sqrt(f.cells.length) / 2;
    this.flashes.push({ kind: "blast", x: f.x, y: f.y, z: f.z, r, age: 0, long: 0.9 });
    for (const i of f.cells) if (cells[i].state !== "gone") cells[i].state = "ash", cells[i].fire = 0;
    cells.forEach((c, i) => {
      const d = Math.hypot(c.x - f.x, c.y - f.y);
      if (d < r && c.state === "whole" && !c.foam && !c.wet && rng() < 0.75 - 0.4 * d / r) this.light(i, 0.4);
    });
    if (hero && Math.hypot(hero.x - f.x, hero.y - f.y) < r) this.harm(0.6);
    // one barrel sets off the next
    for (const o of this.fuses) if (o.barrel && !o.done && o !== f && Math.hypot(o.x - f.x, o.y - f.y) < r) o.left = Math.min(o.left, 0.4), o.barrel.wet = 0;
    this.aftermath(f, r);
    if (f.rocket && !this.bare) this.dead = "rocket";
    else this.tell("Explosion !", true);
  }

  /** What is left behind by what burst: a dome throws its embers far, a boiler throws the player, oil stays on the ground. */
  private aftermath(f: Fuse, r: number): void {
    const { cells, hero, rng } = this, stuff = f.barrel ? null : cells[f.cells[0]]?.stuff;
    if (stuff === "dome") {
      for (let k = 0; k < DOME.embers; k++) {
        const a = k / DOME.embers * 2 * Math.PI + rng(), d = r + rng() * DOME.far, tx = f.x + Math.cos(a) * d, ty = f.y + Math.sin(a) * d;
        const to = cells.findIndex((o) => o.state === "whole" && Math.hypot(o.x - tx, o.y - ty) < 1.2);
        this.embers.push({ x: f.x, y: f.y, h: f.z + f.top, tx: to < 0 ? tx : cells[to].x, ty: to < 0 ? ty : cells[to].y, to, age: 0, long: 2.6 });
      }
    } else if (stuff === "steam" && hero) {
      const far = Math.hypot(hero.x - f.x, hero.y - f.y);
      if (far < r + STEAM.beyond) {
        const a = far > 0.05 ? Math.atan2(hero.y - f.y, hero.x - f.x) : rng() * 2 * Math.PI;
        for (let k = 0; k < STEAM.steps; k++) Object.assign(hero, walk(this.grid, hero, Math.cos(a) * STEAM.step, Math.sin(a) * STEAM.step));
        this.tell("Soufflé par la vapeur !", true);
      }
    } else if (stuff === "oil") {
      const near = cells.filter((o) => o.state !== "gone" && o.state !== "ash" && !o.foam && Math.hypot(o.x - f.x, o.y - f.y) < r * OIL.share);
      for (const o of near.slice(0, OIL.most)) o.coals = COALS, o.wet = 0;
    }
  }

  private start(_dt: number): void {
    // once all is out, the next fire does not keep one waiting
    const [next] = this.later;
    if (!next) return;
    const early = next.when - this.time - REST;
    if (early > 0 && !this.bare && !this.active()) for (const l of this.later) l.when -= early;
    const coming = this.later.filter((l) => !l.told && l.when - this.time < 5);
    for (const l of coming) l.told = true;
    if (coming.length) this.tell(coming.length > 1 ? "Dernier assaut : tout part en même temps !" : "Nouveau départ de feu : colonne rouge !", true);
    while (this.later.length && this.later[0].when <= this.time) {
      const { at } = this.later.shift()!, free = (i: number) => this.cells[i].state === "whole" && !this.cells[i].foam;
      // there already, or burnt: somewhere else in its house, or in another one
      const own = this.cells.flatMap((c, i) => free(i) && c.lot >= 0 && this.houses[c.lot] && c.stuff !== "fuel" ? [i] : []), same = own.filter((i) => this.cells[i].lot === this.cells[at].lot), from = same.length || this.bare ? same : own;
      const to = free(at) ? at : from[Math.floor(this.rng() * from.length)];
      if (to !== undefined) this.cells[to].wet = 0, this.hearth(to);
    }
  }
  /** A fire that begins: a tile and those beside it. */
  hearth(i: number): void {
    this.light(i, 0.7);
    for (const n of this.near[i]) if (n.k >= 1 && !this.cells[n.to].wet) this.light(n.to, 0.35);
  }
  private active = () => this.embers.length > 0 || this.cells.some((c) => c.state === "fire" || c.coals > 0);

  harm(by: number): void {
    const hero = this.hero!;
    if (hero.fell < SAFE + BACK || hero.back > 0) return;
    hero.life -= by * HARD[this.level].harm, hero.hurt = 0;
    if (hero.life > 0) return;
    hero.lives--, hero.fell = 0, hero.back = BACK, hero.life = 0;
    // those behind go on alone
    for (const f of this.folk) if (f.state === "follows") f.state = "flees";
    if (hero.lives <= 0) this.dead = "fell";
    else this.tell("Trop chaud ! On te ramène à la porte.", true);
  }

  /** Whether water is wanted there. */
  burns = (i: number): boolean => !!this.cells[i] && (this.cells[i].state === "fire" || this.cells[i].coals > 0);
  get reach(): number {
    return JET.reach * this.scale * (this.has("jet") ? 1.45 : 1);
  }
  /** Whether water can come now. */
  get canSpray(): boolean {
    const h = this.hero;
    return !!h && !this.won && !this.dead && h.back <= 0 && h.shocked >= 0.7 && h.water > 0;
  }

  /** One more flame put out by hand. */
  scores(c: Cell): void {
    const hero = this.hero!, was = hero.power;
    hero.combo = hero.row < ROW ? hero.combo + 1 : 1, hero.row = 0, this.doused++, this.longest = Math.max(this.longest, hero.combo);
    hero.power = Math.min(1, hero.power + 1 / WAVE.needs + (hero.combo % 5 ? 0 : 0.1));
    this.earn(POINTS.flame * timesOf(hero.combo), c.x, c.y, c.z + c.top);
    if (was < 1 && hero.power >= 1) this.tell("Grande vague prête : touche E !");
  }
  private earn(points: number, x: number, y: number, z: number, big = false): void {
    this.score += points, this.pops.push({ points, x, y, z, age: 0, big });
  }
  /** The great wave runs out from where it was called, and drowns all it meets. */
  private surge(dt: number): void {
    const { wave } = this;
    if (!wave) return;
    const r = WAVE.reach * Math.min(1, (wave.age += dt) / WAVE.takes);
    let flames = 0;
    for (const c of this.cells) if ((c.state === "fire" || c.state === "whole") && Math.hypot(c.x - wave.x, c.y - wave.y) < r) {
      if (c.state === "fire") this.quench(c), flames++;
      c.wet = WET, c.heat = c.coals = 0;
    }
    for (const f of this.fuses) if (f.barrel && Math.hypot(f.x - wave.x, f.y - wave.y) < r) f.barrel.wet = 8;
    // (at the best rate)
    if (wave.points += flames * POINTS.flame * TIMES, wave.age >= WAVE.takes) {
      this.drowned = Math.max(this.drowned, wave.points / POINTS.flame / TIMES);
      if (wave.points) this.earn(wave.points, wave.x, wave.y, this.ground(wave.x, wave.y) + 1.6, true);
      this.wave = null;
    }
  }
  /** A house that burnt and does not any more, most of it still there. */
  private relief(): void {
    const now = new Set<number>();
    for (const c of this.cells) if (c.state === "fire" && c.lot >= 0 && this.houses[c.lot]) now.add(c.lot);
    for (const lot of this.alight) {
      const own = this.lots[lot].map((i) => this.cells[i]);
      if (now.has(lot) || own.some((c) => c.coals > 0) || own.filter((c) => c.state === "ash").length * 2 > own.length) continue;
      const mean = (f: (c: Cell) => number) => own.reduce((s, c) => s + f(c), 0) / own.length;
      this.flashes.push({ kind: "saved", x: mean((c) => c.x), y: mean((c) => c.y), z: Math.max(...own.map((c) => c.z + c.top)), r: 1 + Math.sqrt(own.length) / 2, age: 0, long: 1.6 });
      const top = this.flashes.at(-1)!;
      if (!this.paid.has(lot)) this.paid.add(lot), this.earn(POINTS.house, top.x, top.y, top.z + 0.6, true);
      // (the great arena gives its own shield for it)
      if (!this.bare) this.hero!.held.shield = GIFTS.shield.holds, this.got = { id: "shield", at: this.time }, this.tell("Bâtiment sauvé !");
      else if (this.news.left < 2) this.tell("Bâtiment sauvé !");
    }
    this.alight = now;
  }

  private people(dt: number): void {
    const hero = this.hero!, behind = this.folk.filter((f) => f.state === "follows");
    for (const f of this.folk) {
      f.goes = 0;
      if (f.state === "home" || f.state === "calls") {
        const own = this.lots[f.lot].map((i) => this.cells[i]), burns = own.some((c) => c.state === "fire");
        if (f.state === "home" && burns) f.state = "calls", this.tell("Quelqu’un appelle au secours !");
        if (f.state !== "calls") continue;
        if (own.filter((c) => c.state === "ash").length + own.reduce((s, c) => s + (c.state === "fire" ? 1 - c.left : 0), 0) >= own.length * LOST) { f.state = "lost", this.tell("Trop tard pour quelqu’un…", true); continue; }
        const here = Math.hypot(f.door.x - hero.x, f.door.y - hero.y) < NEAR.door * this.scale && hero.back <= 0;
        f.held = here && behind.length < BAND ? f.held + dt / CALLS : 0;
        if (f.held >= 1) f.state = "follows", behind.push(f), this.tell(behind.length === BAND ? "Ils sont trois : ramène-les à la porte" : "Suis-moi ! Direction la porte");
        continue;
      }
      if (f.state !== "follows" && f.state !== "flees") continue;
      const n = behind.indexOf(f), lead = n > 0 ? behind[n - 1] : hero, near = Math.hypot(lead.x - f.x, lead.y - f.y);
      const to = f.state === "flees" ? follow(this.grid, this.ways, f.x, f.y) : near > 0.75 * this.scale ? near < 1.6 * this.scale ? lead : follow(this.grid, this.toHero(), f.x, f.y) ?? lead : null;
      if (to) {
        const dx = to.x - f.x, dy = to.y - f.y, d = Math.hypot(dx, dy) || 1, pace = Math.min(d / dt, this.scale * (f.state === "flees" ? 4.6 : SPEED * (near > 3 ? 1.25 : 0.98))), at = walk(this.grid, f, dx / d * pace * dt, dy / d * pace * dt, 0.16 * this.scale);
        f.goes = Math.hypot(at.x - f.x, at.y - f.y) / dt, f.x = at.x, f.y = at.y, f.look = Math.atan2(dy, dx);
      }
      f.z += (this.ground(f.x, f.y) - f.z) * Math.min(1, 14 * dt);
      if (Math.hypot(f.x - this.gate.x, f.y - this.gate.y) < NEAR.gate * this.scale) f.state = "safe", this.earn(POINTS.person, f.x, f.y, f.z + 1.4, true), this.tell("À l’abri !");
    }
  }
  private road: { at: number; field: Field } | null = null;
  /** The ways to the player, made anew when it is on another tile. */
  private toHero(): Field {
    const hero = this.hero!, at = tileAt(this.grid, hero.x, hero.y);
    if (this.road?.at !== at) this.road = { at, field: fieldTo(this.grid, hero.x, hero.y) };
    return this.road.field;
  }

  private help(dt: number): void {
    const { helper: h, cells } = this;
    if (!this.has("helper")) return void (h.on = -1);
    if (h.on < 0 || cells[h.on].state !== "fire") {
      h.on = cells.reduce((best, c, i) => c.state === "fire" && (best < 0 || Math.hypot(c.x - h.x, c.y - h.y) < Math.hypot(cells[best].x - h.x, cells[best].y - h.y)) ? i : best, -1);
    }
    const c = cells[h.on];
    if (!c) return;
    const dx = c.x - h.x, dy = c.y - h.y, d = Math.hypot(dx, dy), go = Math.min(d, 7 * dt);
    if (d > 0.01) h.x += dx / d * go, h.y += dy / d * go;
    h.z += (c.z + c.top + 1.1 - h.z) * Math.min(1, 5 * dt);
    if (d > 0.5) return;
    for (const o of cells) if (o.state === "fire" && Math.hypot(o.x - h.x, o.y - h.y) < 1.2 && (o.fire -= 1.4 * dt) <= 0) this.quench(o), o.wet = WET, o.coals = 0;
  }

  private judge(): void {
    if (this.dead || this.bare) return;
    const lost = this.folk.filter((f) => f.state === "lost").length;
    if (this.kept < KEEP) this.dead = "burnt";
    else if (lost * 2 > this.folk.length) this.dead = "people";
    else if (!this.later.length && !this.active()) {
      // who was on the way out is safe too
      for (const f of this.folk) if (f.state === "follows" || f.state === "flees") f.state = "safe", this.earn(POINTS.person, f.x, f.y, f.z + 1.4, true);
      this.won = true, this.bonus = { quarter: Math.round(this.kept * POINTS.kept), lives: this.hero!.lives * POINTS.life };
      this.score += this.bonus.quarter + this.bonus.lives;
    }
  }
}
