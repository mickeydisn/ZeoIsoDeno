/**
 * « La grande fête » without its picture. At nightfall one goes through a quarter that sleeps with a drum: each house one
 * passes wakes up, and who lives there falls in behind, one after the other on the very way one took. Brought to the
 * square they count, the more at once the better. Who crosses the own line loses all behind; they wait a little, then go
 * back to bed. Some hide in the nooks, and gifts lie there too. Everything comes from the seed. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { FAR, type Field, fieldTo, follow, middle, roomAbout, tileAt, wayLeft } from "../beasts/field.ts";
import type { Level } from "../beasts/hero.ts";
import { doorstep, hiddenAt, topsOf } from "../doorstep.ts";
import { relicSpot } from "../meta/relicSpot.ts";
import type { Packed } from "../pack.ts";
import { type Grid, levelAt, open, stroll, walk } from "../walk.ts";
import { FEAST_PLACES, type FeastPlace } from "./places.ts";

/** Seconds of a game, who hides, the gifts, how many live in a house, by the size. */
export const COUNTS = { small: { time: 75, shy: 3, gifts: 3 }, medium: { time: 100, shy: 4, gifts: 4 }, large: { time: 125, shy: 5, gifts: 5 } };
/** The share of all that must come; seconds who was lost waits; the grumps, and one more in a large quarter. */
export const HARD: Record<Level, { share: number; waits: number; grumps: number }> = { easy: { share: 0.5, waits: 8, grumps: 0 }, normal: { share: 0.7, waits: 5, grumps: 1 }, hard: { share: 0.9, waits: 3, grumps: 2 } };
/** Tiles a second: the player, who follows at most, who goes home, the grump. */
const SPEED = 6.2, RUN = 11, HOME = 2.4, GRUMP = { strolls: 1.7, after: 3 };
/** Tiles between two of the line; from the player within which the line is never cut; how near it is crossed. */
const GAP = 0.6, FREE = 3, CROSS = 0.36;
/** Tiles about a door that wake it; about the square that count; from which one hears who hides, and finds them. */
export const PAD = 2, SQUARE = 3, HEARD = 8, FOUND = 1.25;
/** How far a grump sees the line; seconds it grumbles once it sent some to bed. */
const SEES = 5.5, SULKS = 8;
/** What the gifts do: seconds of the music and of the chain, seconds on the clock. */
export const GIFTS = { music: { name: "Musique", says: "Tout le monde accélère", lasts: 14 }, chain: { name: "Farandole", says: "Rien ne coupe la file", lasts: 15 }, cake: { name: "Gâteau", says: "Prochaine arrivée ×2", lasts: 0 }, time: { name: "Sablier", says: "+12 secondes", lasts: 0 } } as const;
export type GiftId = keyof typeof GIFTS;
const ORDER: GiftId[] = ["cake", "time", "music", "chain", "time"], MORE = 12, SHY = 150, SPARE = 20;
/** Points of so many who come at once. */
export const worth = (n: number): number => 20 * n + 5 * n * n;

/** A long house has a door for about so many tiles. */
const DOOR = 8;
function parted(g: Grid, cells: number[]): number[][] {
  const n = Math.max(1, Math.round(cells.length / DOOR)), xs = cells.map((c) => c % g.w), ys = cells.map((c) => Math.floor(c / g.w)), wide = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys);
  const all = [...cells].sort((a, b) => wide ? a % g.w - b % g.w || a - b : a - b);
  return Array.from({ length: n }, (_, i) => all.slice(Math.floor(i * all.length / n), Math.floor((i + 1) * all.length / n)));
}

interface At { x: number; y: number }
/** Where people sleep, or hide: `nook`. */
export interface Door extends At { z: number; /** Over its roof. */ roof: At & { z: number }; cells: number[]; nook: boolean; folk: number; lives: number; awake: boolean; /** Seconds since it woke. */ since: number; field: Field }
export interface Folk extends At {
  id: number;
  z: number;
  door: Door;
  small: boolean;
  /** In the line; left alone; on the way to bed; on the way to the fire, or there. */
  state: "line" | "lost" | "home" | "comes" | "dances";
  look: number;
  goes: number;
  since: number;
  /** How far it is along the way of the player. */
  s: number;
  to: At;
}
export interface Gift extends At { id: GiftId; z: number; got: boolean; since: number }
export interface Grump extends At { z: number; look: number; goes: number; field: Field; sulks: number; sees: boolean; think: number }
export type Event = "wake" | "found" | "gift" | "snap" | "grump" | "arrive" | "feast" | "beat" | "low" | "back";
export interface Flash extends At { kind: "wake" | "found" | "snap" | "arrive" | "gift"; z: number; n: number; age: number; long: number }

export class Parade {
  readonly place: FeastPlace;
  readonly grid: Grid;
  readonly square: At & { z: number };
  /** Where they dance, the nearest to the fire first. */
  readonly floor: At[] = [];
  readonly toSquare: Field;
  readonly homes: Door[] = [];
  readonly nooks: Door[] = [];
  readonly goal: number;
  /** All who live there. */
  readonly all: number;
  hero: (At & { look: number; goes: number }) | null = null;
  line: Folk[] = [];
  /** All who are up. */
  folk: Folk[] = [];
  gifts: Gift[] = [];
  grumps: Grump[] = [];
  held: Record<"music" | "chain", number> = { music: 0, chain: 0 };
  cake = false;
  clock = 0;
  time = 0;
  guests = 0;
  /** The most that came at once; who hid and was found; times the line was cut. */
  biggest = 0;
  found = 0;
  cuts = 0;
  score = 0;
  won = false;
  lost = false;
  events: Event[] = [];
  flashes: Flash[] = [];
  /** The last that came: how many, what it gave. */
  prize = { n: 0, points: 0, twice: false, at: -9 };
  /** The last thing found, or lost. */
  news = { big: "", small: "", at: -9, bad: false };
  private trail: (At & { s: number })[] = [];
  private streets: number[];
  private count: typeof COUNTS["small"];
  private rng = subRng(0, "");
  private ids = 0;
  private beat = 0;
  private spots: At[];

  constructor(readonly made: Packed, readonly level: Level) {
    const { feast, grid, start, seed } = made;
    if (!feast) throw new Error("no home there");
    this.place = FEAST_PLACES[feast.id], this.grid = grid, this.count = { ...COUNTS[made.size], shy: COUNTS[made.size].shy + (this.place.twist.shy ?? 0), gifts: COUNTS[made.size].gifts + (this.place.twist.gifts ?? 0) }, this.streets = feast.ways;
    const from = fieldTo(grid, start.x, start.y), tops = topsOf(grid, feast.houses), streets = new Set(feast.ways), rng = subRng(seed, "feast homes");
    this.square = this.roomiest(from, start);
    this.toSquare = fieldTo(grid, this.square.x, this.square.y);
    for (let k = 0; k < 160; k++) {
      const r = 1.35 + k * 0.024, a = k * 2.399963, x = this.square.x + Math.cos(a) * r, y = this.square.y + Math.sin(a) * r;
      if (open(grid, x, y) && wayLeft(grid, this.toSquare, x, y) < r * 1.6 + 1) this.floor.push({ x, y });
    }
    for (const cells of feast.houses.flatMap((h) => parted(grid, h.cells))) {
      const at = doorstep(grid, cells, from, tops, streets, this.homes, { ...this.square, r: SQUARE + 1.5 });
      if (!at || from[tileAt(grid, at.x, at.y)] >= FAR || Math.hypot(at.x - this.square.x, at.y - this.square.y) < SQUARE + 0.6) continue;
      const lives = 2 + Math.floor(rng() * 2.4) + (cells.length > 7 ? 1 : 0) + (this.place.twist.folk ?? 0);
      const mid = cells.map((c) => middle(grid, c)), roof = { x: mid.reduce((s, c) => s + c.x, 0) / mid.length, y: mid.reduce((s, c) => s + c.y, 0) / mid.length, z: Math.max(...cells.map((c) => tops.get(c)!)) };
      this.homes.push(this.door(at, cells, lives, false, roof));
    }
    // the nooks: shut in, away from all doors and from each other, seen rather than not; never that of the relic
    const relic = relicSpot(grid, start, seed), room = roomAbout(grid, 3), all: (At & { worth: number })[] = [];
    from.forEach((c, i) => {
      if (c >= FAR || c < 50) return;
      const at = middle(grid, i), cx = i % grid.w, cy = Math.floor(i / grid.w);
      let walls = 0, edge = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const n = (cy + dy) * grid.w + cx + dx;
        if (cx + dx < 0 || cy + dy < 0 || cx + dx >= grid.w || cy + dy >= grid.h || grid.level[n] < 0) edge++;
        else if (grid.solid[n]) walls++;
      }
      all.push({ ...at, worth: Math.min(4, walls) - edge * 3 - room[i] * 0.5 - (hiddenAt(grid, tops, at.x, at.y) ? 1.2 : 0) - Math.max(0, this.far(at) - 26) * 0.2 + rng() * 1.5 });
    });
    all.sort((a, b) => b.worth - a.worth);
    this.spots = [];
    for (const apart of [6, 4, 2.5]) for (const p of all) {
      if (this.spots.length >= this.count.shy + this.count.gifts) break;
      if ([...this.spots, ...(relic ? [relic] : [])].every((o) => Math.hypot(o.x - p.x, o.y - p.y) > apart) && [...this.homes, this.square].every((o) => Math.hypot(o.x - p.x, o.y - p.y) > PAD + 1)) this.spots.push(p);
    }
    for (const p of this.spots.slice(0, this.count.shy)) this.nooks.push(this.door(p, [], 1, true));
    this.all = this.homes.reduce((n, d) => n + d.lives, 0) + this.nooks.length;
    this.goal = Math.round(this.all * HARD[level].share);
    this.reset();
  }
  private door = (at: At, cells: number[], lives: number, nook: boolean, roof?: Door["roof"]): Door => ({ x: at.x, y: at.y, z: this.ground(at.x, at.y), roof: roof ?? { x: at.x, y: at.y, z: this.ground(at.x, at.y) + 1 }, cells, nook, folk: lives, lives, awake: false, since: 0, field: fieldTo(this.grid, at.x, at.y) });
  ground = (x: number, y: number): number => Math.max(0, levelAt(this.grid, x, y)) * LEVEL_Z;
  /** Tiles of way to the square. */
  far = ({ x, y }: At): number => wayLeft(this.grid, this.toSquare, x, y);

  /** The widest open ground, near the middle of the streets. */
  private roomiest(from: Field, start: At): At & { z: number } {
    const { grid: g, streets } = this, room = roomAbout(g, 6), mid = streets.map((i) => middle(g, i)), cx = mid.reduce((s, p) => s + p.x, 0) / mid.length, cy = mid.reduce((s, p) => s + p.y, 0) / mid.length;
    let best = middle(g, streets[0]), most = -Infinity;
    room.forEach((r, i) => {
      if (from[i] >= FAR || r < 2) return;
      const p = middle(g, i), is = r * 2.2 - Math.hypot(p.x - cx, p.y - cy) * 0.45 - Math.max(0, 9 - Math.hypot(p.x - start.x, p.y - start.y));
      if (is > most) most = is, best = p;
    });
    return { ...best, z: this.ground(best.x, best.y) };
  }

  private reset(): void {
    this.rng = subRng(this.made.seed, "feast run"), this.ids = 0;
    for (const d of [...this.homes, ...this.nooks]) d.folk = d.lives, d.awake = false, d.since = 0;
    this.gifts = this.spots.slice(this.count.shy).map((p, i) => ({ x: p.x, y: p.y, z: this.ground(p.x, p.y), id: ORDER[i % ORDER.length], got: false, since: 0 }));
    const away = [...this.streets].sort((a, b) => this.toSquare[b] - this.toSquare[a]).filter((i) => this.toSquare[i] < FAR), { grumps } = HARD[this.level], n = grumps && Math.max(0, grumps + (this.made.size === "large" ? 1 : 0) + (this.place.twist.grumps ?? 0));
    this.grumps = Array.from({ length: n }, (_, i) => { const p = middle(this.grid, away[Math.floor(i / n * away.length * 0.6)]); return { ...p, z: this.ground(p.x, p.y), look: 0, goes: 0, field: this.anywhere(), sulks: 0, sees: false, think: 0 }; });
    this.line = [], this.folk = [], this.events = [], this.flashes = [], this.trail = [];
    this.time = this.guests = this.biggest = this.found = this.cuts = this.score = this.beat = 0, this.clock = this.count.time;
    this.won = this.lost = this.cake = false, this.held = { music: 0, chain: 0 }, this.prize = { n: 0, points: 0, twice: false, at: -9 }, this.news = { big: "", small: "", at: -9, bad: false };
  }
  private anywhere = (): Field => { const p = middle(this.grid, this.streets[Math.floor(this.rng() * this.streets.length)]); return fieldTo(this.grid, p.x, p.y); };
  enter(): void {
    this.reset();
    const { x, y } = this.made.start;
    this.hero = { x, y, look: Math.PI / 2, goes: 0 }, this.trail = [{ x, y: y - 0.01, s: 0 }, { x, y, s: 0.01 }];
  }
  get over(): boolean { return this.won || this.lost; }
  private get head(): number { return this.trail[this.trail.length - 1].s; }
  /** The point of the way one took, so far along it. */
  private along(s: number): At {
    const t = this.trail;
    let a = 0, b = t.length - 1;
    if (s <= t[0].s) return t[0];
    if (s >= t[b].s) return t[b];
    while (b - a > 1) { const m = (a + b) >> 1; if (t[m].s <= s) a = m; else b = m; }
    const k = (s - t[a].s) / Math.max(1e-6, t[b].s - t[a].s);
    return { x: t[a].x + (t[b].x - t[a].x) * k, y: t[a].y + (t[b].y - t[a].y) * k };
  }
  /** What there is to do next, for the arrows: the nearest house that sleeps, or the square with a line long enough. */
  next(): { to: Door | null; field: Field } | null {
    const { hero } = this;
    if (!hero || this.over) return null;
    const left = this.homes.filter((d) => d.folk > 0);
    if (this.line.length >= 10 || !left.length || (this.line.length && this.clock < this.far(hero) / SPEED + 6)) return this.line.length ? { to: null, field: this.toSquare } : null;
    const to = left.reduce((a, b) => wayLeft(this.grid, b.field, hero.x, hero.y) < wayLeft(this.grid, a.field, hero.x, hero.y) ? b : a);
    return { to, field: to.field };
  }
  /** The points of a way from the player, half a tile apart. */
  way(field: Field): At[] {
    const all: At[] = [];
    let { x, y } = this.hero!;
    for (let n = 0; n < 160; n++) {
      const to = follow(this.grid, field, x, y);
      if (!to) break;
      const d = Math.hypot(to.x - x, to.y - y), k = Math.min(1, 0.5 / Math.max(d, 0.01));
      x += (to.x - x) * k, y += (to.y - y) * k, all.push({ x, y });
    }
    return all;
  }

  update(dt: number, input: { dx: number; dy: number } | null): void {
    for (const f of this.flashes) f.age += dt;
    this.flashes = this.flashes.filter((f) => f.age < f.long);
    const { hero } = this;
    if (!hero) return;
    this.time += dt;
    for (const d of [...this.homes, ...this.nooks]) d.since += dt;
    for (const g of this.gifts) if (g.got) g.since += dt;
    if (input && !this.over) {
      const low = this.clock > 10;
      this.clock -= dt;
      if (low && this.clock <= 10) this.events.push("low");
      this.held.music = Math.max(0, this.held.music - dt), this.held.chain = Math.max(0, this.held.chain - dt);
      this.walks(hero, input, dt), this.meets(hero), this.crosses(hero);
    } else hero.goes = 0;
    for (const f of [...this.folk]) this.moves(f, dt);
    if (!this.over) for (const g of this.grumps) this.grumbles(g, dt);
    if (this.over) return;
    if (this.line.length && Math.hypot(hero.x - this.square.x, hero.y - this.square.y) < SQUARE) this.arrives();
    if (this.guests >= this.all) this.score += Math.round(this.clock) * SPARE, this.won = true;
    else if (this.clock <= 0) this.clock = 0, this.won = this.guests >= this.goal, this.lost = !this.won;
    if (this.over) this.events.push("feast");
  }

  private walks(hero: NonNullable<Parade["hero"]>, { dx, dy }: { dx: number; dy: number }, dt: number): void {
    const own = SPEED * (this.held.music > 0 ? 1.28 : 1), was = { x: hero.x, y: hero.y };
    if (Math.hypot(dx, dy) > 0.05) {
      const to = stroll(this.grid, hero, dx * own * dt, dy * own * dt);
      hero.x = to.x, hero.y = to.y, hero.look = Math.atan2(dy, dx);
    }
    const d = Math.hypot(hero.x - was.x, hero.y - was.y);
    hero.goes = d / dt;
    if (d > 1e-4) this.trail.push({ x: hero.x, y: hero.y, s: this.head + d });
    if (this.trail.length > 9000) this.trail.splice(0, 3000);
    if (hero.goes > 1 && (this.beat -= dt) <= 0) this.beat = this.held.music > 0 ? 0.28 : 0.36, this.events.push("beat");
  }

  /** Doors, nooks, gifts, and who was left behind. */
  private meets(hero: At): void {
    const near = (p: At, r: number) => Math.hypot(p.x - hero.x, p.y - hero.y) < r;
    for (const d of [...this.homes, ...this.nooks]) {
      if (!d.folk || !near(d, d.nook ? FOUND : PAD)) continue;
      const n = d.folk;
      for (let i = 0; i < n; i++) this.joins({ id: this.ids++, x: d.x, y: d.y, z: d.z, door: d, small: d.nook || (n > 2 && i >= n - Math.ceil(n / 3)), state: "line", look: 0, goes: 0, since: -i * 0.12, s: 0, to: d });
      d.folk = 0, d.awake = true, d.since = 0;
      if (d.nook) this.found++, this.score += SHY, this.tells("Trouvé !", `Un timide de plus · +${SHY}`);
      this.events.push(d.nook ? "found" : "wake"), this.flash(d.nook ? "found" : "wake", d, n);
    }
    for (const g of this.gifts) {
      if (g.got || !near(g, FOUND)) continue;
      const { name, says, lasts } = GIFTS[g.id];
      g.got = true, g.since = 0;
      if (g.id === "cake") this.cake = true;
      else if (g.id === "time") this.clock += MORE;
      else this.held[g.id] = lasts;
      this.tells(`${name} !`, says), this.events.push("gift"), this.flash("gift", g, 1);
    }
    const back = this.folk.filter((f) => (f.state === "lost" ? f.since > 0.9 : f.state === "home") && near(f, 1.4));
    if (!back.length) return;
    // (all who stand about come along)
    for (const f of this.folk) if ((f.state === "lost" || f.state === "home") && near(f, 3.2)) this.joins(f);
    this.events.push("back");
  }
  private joins(f: Folk): void {
    f.state = "line", f.s = this.head, f.since = Math.min(f.since, 0);
    if (!this.folk.includes(f)) this.folk.push(f);
    this.line.push(f);
  }
  private tells(big: string, small: string, bad = false): void { this.news = { big, small, at: this.time, bad }; }

  /** One walks through one's own line: it is cut there. */
  private crosses(hero: NonNullable<Parade["hero"]>): void {
    if (this.held.chain > 0 || hero.goes < 1) return;
    const i = this.line.findIndex((f) => f.since > 0 && this.head - f.s > FREE && Math.hypot(f.x - hero.x, f.y - hero.y) < CROSS);
    if (i >= 0) this.cut(i, "snap");
  }
  private cut(i: number, why: "snap" | "grump"): void {
    const gone = this.line.splice(i);
    for (const f of gone) {
      const a = this.rng() * 6.283, to = walk(this.grid, f, Math.cos(a) * 0.8, Math.sin(a) * 0.8);
      f.state = "lost", f.since = 0, f.to = to;
    }
    this.cuts++, this.events.push(why), this.flash("snap", gone[0], gone.length);
    const n = gone.length > 1 ? `${gone.length} perdus` : "Un perdu";
    this.tells(why === "snap" ? "File coupée !" : "« Au lit ! »", `${n} · repasse vite les chercher`, true);
  }

  private arrives(): void {
    const n = this.line.length, points = worth(n) * (this.cake ? 2 : 1);
    this.line.forEach((f, i) => (f.state = "comes", f.since = 0, f.to = this.floor[(this.guests + i) % this.floor.length] ?? this.square));
    this.line = [], this.guests += n, this.biggest = Math.max(this.biggest, n), this.score += points;
    this.prize = { n, points, twice: this.cake, at: this.time }, this.cake = false;
    this.events.push("arrive"), this.flash("arrive", this.square, n);
  }

  private moves(f: Folk, dt: number): void {
    f.since += dt;
    const was = { x: f.x, y: f.y };
    if (f.state === "line" || f.state === "comes") {
      const i = f.state === "line" ? this.line.indexOf(f) : 0, slot = f.state === "line" ? this.head - (i + 1) * GAP : this.head;
      if (f.since > 0 && slot > f.s) f.s = Math.min(slot, f.s + RUN * dt);
      // (who is on the way to the fire leaves the way of the player as soon as the square is near)
      const near = f.state === "comes" && Math.hypot(f.x - this.square.x, f.y - this.square.y) < SQUARE + 1.5, side = (f.id % 3 - 1) * 0.1, p = near ? f.to : this.along(f.s), d = Math.hypot(p.x - f.x, p.y - f.y), k = near ? Math.min(1, 5.5 * dt / Math.max(d, 1e-6)) : 1 - Math.exp(-15 * dt);
      if (f.since > 0) f.x += (p.x + (near ? 0 : side) - f.x) * k, f.y += (p.y - (near ? 0 : side) - f.y) * k;
      if (near && d < 0.08) f.state = "dances", f.since = 0;
    } else if (f.state === "lost") {
      const k = 1 - Math.exp(-6 * dt);
      f.x += (f.to.x - f.x) * k, f.y += (f.to.y - f.y) * k;
      if (f.since > HARD[this.level].waits) f.state = "home", f.since = 0;
    } else if (f.state === "home") {
      const to = follow(this.grid, f.door.field, f.x, f.y);
      if (!to) return void (f.door.folk++, f.door.awake = false, f.door.since = 0, this.folk.splice(this.folk.indexOf(f), 1), f.door.nook && this.found--);
      const d = Math.hypot(to.x - f.x, to.y - f.y), step = Math.min(d, HOME * dt);
      f.x += (to.x - f.x) / Math.max(d, 1e-6) * step, f.y += (to.y - f.y) / Math.max(d, 1e-6) * step;
    }
    const dx = f.x - was.x, dy = f.y - was.y, goes = Math.hypot(dx, dy) / Math.max(dt, 1e-6);
    f.goes += (goes - f.goes) * Math.min(1, dt * 14);
    if (goes > 0.4) f.look = Math.atan2(dy, dx);
    else if (f.state === "dances") f.look = Math.atan2(this.square.y - f.y, this.square.x - f.x);
    f.z += (this.ground(f.x, f.y) - f.z) * (1 - Math.exp(-16 * dt));
  }

  /** It strolls; it goes to the line when it sees it, and sends to bed all from there on. */
  private grumbles(g: Grump, dt: number): void {
    const was = { x: g.x, y: g.y };
    g.think -= dt;
    if (g.sulks > 0) g.sulks -= dt;
    else if (g.think <= 0) {
      g.think = 0.35;
      const prey = this.line.filter((f) => f.since > 0.5).reduce<{ f: Folk | null; d: number }>((b, f) => { const d = Math.hypot(f.x - g.x, f.y - g.y); return d < b.d ? { f, d } : b; }, { f: null, d: SEES }).f, safe = this.held.chain > 0 || Math.hypot(g.x - this.square.x, g.y - this.square.y) < SQUARE + 2;
      if (prey && !safe) g.field = fieldTo(this.grid, prey.x, prey.y), g.sees = true;
      else if (g.sees || !follow(this.grid, g.field, g.x, g.y)) g.field = this.anywhere(), g.sees = false;
    }
    const to = g.sulks > 0 ? null : follow(this.grid, g.field, g.x, g.y);
    if (to) {
      const d = Math.hypot(to.x - g.x, to.y - g.y), step = Math.min(d, (g.sees ? GRUMP.after : GRUMP.strolls) * (this.place.twist.pace ?? 1) * dt);
      g.x += (to.x - g.x) / Math.max(d, 1e-6) * step, g.y += (to.y - g.y) / Math.max(d, 1e-6) * step;
    }
    g.goes = Math.hypot(g.x - was.x, g.y - was.y) / dt;
    if (g.goes > 0.2) g.look = Math.atan2(g.y - was.y, g.x - was.x);
    g.z += (this.ground(g.x, g.y) - g.z) * (1 - Math.exp(-16 * dt));
    if (g.sulks > 0 || this.held.chain > 0) return;
    const i = this.line.findIndex((f) => f.since > 0.5 && Math.hypot(f.x - g.x, f.y - g.y) < 0.75);
    if (i >= 0) this.cut(i, "grump"), g.sulks = SULKS, g.sees = false, g.field = this.anywhere();
  }
  private flash(kind: Flash["kind"], { x, y }: At, n: number): void { this.flashes.push({ kind, x, y, z: this.ground(x, y), n, age: 0, long: kind === "arrive" ? 2 : 1 }); }
}
