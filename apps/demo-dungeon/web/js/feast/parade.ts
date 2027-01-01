/**
 * « La grande fête » without its picture. At nightfall one goes through a quarter that sleeps with a drum: each house one
 * passes wakes up, and who lives there falls in behind, one after the other on the very way one took. Brought to the
 * square they count, the more at once the better. Who crosses the own line loses all behind; they wait a little, then go
 * back to bed. Some hide in the nooks, and gifts lie there too. Everything comes from the seed. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { FAR, type Field, fieldTo, follow, middle, roomAbout, sees as seen, tileAt, wayLeft } from "../beasts/field.ts";
import type { Level } from "../beasts/hero.ts";
import { doorstep, hiddenAt, topsOf } from "../doorstep.ts";
import { relicSpot } from "../meta/relicSpot.ts";
import type { Packed } from "../pack.ts";
import { type Grid, levelAt, open, stroll, walk } from "../walk.ts";
import { FEAST_PLACES, type FeastPlace, GRUMPS } from "./places.ts";
import { begin, CARPET, flees, onCarpet, PAIR, pairs, type RuleId, type Ruling, type SearchId, ruling, tick, wider, woke } from "./rules.ts";

/** Seconds of a game, who hides, the gifts, how many live in a house, by the size. */
export const COUNTS = { small: { time: 75, shy: 3, gifts: 3 }, medium: { time: 100, shy: 4, gifts: 4 }, large: { time: 125, shy: 5, gifts: 5 } };
/** The share of all that must come; seconds who was lost waits; the grumps, and one more in a large quarter. */
export const HARD: Record<Level, { share: number; waits: number; grumps: number }> = { easy: { share: 0.5, waits: 8, grumps: 0 }, normal: { share: 0.7, waits: 5, grumps: 1 }, hard: { share: 0.9, waits: 3, grumps: 2 } };
/** Tiles a second: the player, who follows at most, who goes home. */
const SPEED = 6.2, RUN = 11, HOME = 2.4;
/** Tiles between two of the line; from the player within which the line is never cut; how near it is crossed. */
const GAP = 0.6, FREE = 3, CROSS = 0.36;
/** Tiles about a door that wake it; about the square that count; from which one hears who hides, and finds them. */
export const PAD = 2, SQUARE = 3, HEARD = 8, FOUND = 1.25;
/** Seconds a grump grumbles once it sent some to bed. */
const SULKS = 8;
/** What the gifts do: seconds of the music and of the chain, seconds on the clock. */
export const GIFTS = { music: { name: "Bottes légères", says: "Tu cours plus vite", lasts: 15 }, chain: { name: "Intouchable", says: "Rien ne coupe la file", lasts: 15 }, cake: { name: "Points doubles", says: "Prochaine arrivée ×2", lasts: 0 }, time: { name: "Sablier", says: "+12 secondes", lasts: 0 },
  whistle: { name: "Sifflet", says: "Tous les perdus reviennent", lasts: 0 }, lull: { name: "Gel", says: "Les grognons s’endorment", lasts: 9 }, lamps: { name: "Lampions", says: "Tu réveilles de plus loin", lasts: 14 },
  cracker: { name: "Pétard", says: "Les maisons voisines se lèvent d’un coup et te suivent", lasts: 0 }, decoy: { name: "Leurre", says: "Les grognons courent après un faux tambour", lasts: 10 },
  heart: { name: "Cœur", says: "La prochaine coupure ne touche pas ta file", lasts: 0 } } as const;
export type GiftId = keyof typeof GIFTS;
/** Guests who give a heart, the most one can have, seconds nothing cuts the line once one is used. */
export const PARTY = 4;
const HEARTS = 2, SPARED = 2;
/** Tiles more from which the lamps wake a house. */
const LAMPS = 1.2, CRACK = { far: 10, homes: 3 }, MORE = 12, SHY = 150, SPARE = 20;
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
/** Who calls says where they sleep (the door, the house, how many) and where one hides. */
export interface Where { homes: (At & { cells: number[]; top: number; lives: number })[]; nooks: At[] }
/** Where people sleep, or hide: `nook`. */
export interface Door extends At { z: number; /** Over its roof. */ roof: At & { z: number }; cells: number[]; nook: boolean; folk: number; lives: number; awake: boolean; /** Seconds since it woke. */ since: number; field: Field;
  /** The ball: red (0) or blue (1). */ colour: 0 | 1;
  /** The music: seconds it stays lit. */ lit: number;
  /** Hide and seek: the way it runs off just now; whether it did. */ dash: Field | null; fled: boolean }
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
export interface Grump extends At { z: number; look: number; goes: number; field: Field; sulks: number; sees: boolean; think: number; /** Whom it walks behind. */ leads: Grump | null; /** Seconds before it goes back to sleep (one out of a bush). */ stays?: number }
export type Event = "wake" | "found" | "gift" | "snap" | "grump" | "arrive" | "feast" | "beat" | "low" | "back";
export interface Flash extends At { kind: "wake" | "found" | "snap" | "arrive" | "gift"; z: number; n: number; age: number; long: number }

export class Parade {
  /** 1, or THIRD_SCALE in 3D: the figures, their speeds and the reaches are multiplied by it. */
  readonly scale: number;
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
  /** So many guests bring one: it keeps the line whole once. In « La Grande Arène » they give life. */
  hearts = 0;
  private spared = -9;
  grumps: Grump[] = [];
  held: Record<"music" | "chain" | "lull" | "lamps" | "decoy", number> = { music: 0, chain: 0, lull: 0, lamps: 0, decoy: 0 };
  /** Where the false drum was left, while it beats. */
  lure: At | null = null;
  /** The rule that runs here, and what it remembers. */
  readonly rule: RuleId | undefined;
  ruling!: Ruling;
  readonly search: SearchId | undefined;
  /** What the rules gave beside the guests, in points. */
  extra = 0;
  /** Who calls gives something else than the gifts of the place to who goes beside the cart. */
  bought: ((at: At) => void) | null = null;
  /** Couples of the last arrival. */
  couples = 0;
  /** Places one may hide in, the best first. */
  readonly hideouts: At[] = [];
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
  /** The last gift had, for the page to tell it. */
  got: { id: GiftId; at: number } | null = null;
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

  /** `own`: a quarter in place of that of the map; `bare`: no clock, no end, nobody hides and no gift. */
  constructor(readonly made: Packed, readonly level: Level, private own: { place?: FeastPlace; bare?: boolean; where?: Where; scale?: number } = {}) {
    this.scale = own.scale ?? 1;
    const { feast, grid, start, seed } = made;
    if (!feast) throw new Error("no home there");
    this.place = own.place ?? FEAST_PLACES[feast.id], this.grid = grid, this.count = { ...COUNTS[made.size], shy: COUNTS[made.size].shy + (this.place.twist.shy ?? 0), gifts: COUNTS[made.size].gifts + (this.place.twist.gifts ?? 0), ...(own.bare && { shy: 0, gifts: 0 }) }, this.streets = feast.ways;
    this.rule = this.place.rule, this.search = this.place.search;
    const from = fieldTo(grid, start.x, start.y), tops = topsOf(grid, feast.houses), streets = new Set(feast.ways), rng = subRng(seed, "feast homes");
    this.square = this.roomiest(from, start);
    this.toSquare = fieldTo(grid, this.square.x, this.square.y);
    for (let k = 0; k < 160; k++) {
      const r = 1.35 + k * 0.024, a = k * 2.399963, x = this.square.x + Math.cos(a) * r, y = this.square.y + Math.sin(a) * r;
      if (open(grid, x, y) && wayLeft(grid, this.toSquare, x, y) < r * 1.6 + 1) this.floor.push({ x, y });
    }
    for (const h of own.where?.homes ?? []) {
      const mid = h.cells.map((c) => middle(grid, c)), roof = { x: mid.reduce((s, c) => s + c.x, 0) / mid.length, y: mid.reduce((s, c) => s + c.y, 0) / mid.length, z: Math.max(...h.cells.map((c) => grid.level[c])) * LEVEL_Z + h.top };
      this.homes.push(this.door(h, h.cells, h.lives, false, roof));
    }
    for (const cells of own.where ? [] : feast.houses.flatMap((h) => parted(grid, h.cells))) {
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
    this.hideouts = all.map(({ x, y }) => ({ x, y }));
    this.spots = [];
    for (const apart of [6, 4, 2.5]) for (const p of all) {
      if (this.spots.length >= this.count.shy + this.count.gifts) break;
      if ([...this.spots, ...(relic ? [relic] : [])].every((o) => Math.hypot(o.x - p.x, o.y - p.y) > apart) && [...this.homes, this.square].every((o) => Math.hypot(o.x - p.x, o.y - p.y) > PAD + 1)) this.spots.push(p);
    }
    for (const p of own.where?.nooks ?? this.spots.slice(0, this.count.shy)) this.nooks.push(this.door(p, [], 1, true));
    this.all = this.homes.reduce((n, d) => n + d.lives, 0) + this.nooks.length;
    this.goal = Math.round(this.all * HARD[level].share);
    this.reset();
  }
  private door = (at: At, cells: number[], lives: number, nook: boolean, roof?: Door["roof"]): Door => ({ x: at.x, y: at.y, z: this.ground(at.x, at.y), roof: roof ?? { x: at.x, y: at.y, z: this.ground(at.x, at.y) + 1 }, cells, nook, folk: lives, lives, awake: false, since: 0, field: fieldTo(this.grid, at.x, at.y), colour: 0, lit: 0, dash: null, fled: false });
  ground = (x: number, y: number): number => Math.max(0, levelAt(this.grid, x, y)) * LEVEL_Z;
  /** Those of a home go and hide there, or, `at` null, come back behind their door. */
  shelters(d: Door, at: At | null): void {
    const was = this.doorsteps.get(d) ?? this.doorsteps.set(d, { x: d.x, y: d.y, field: d.field }).get(d)!;
    if (at) d.x = at.x, d.y = at.y, d.field = fieldTo(this.grid, at.x, at.y);
    else Object.assign(d, was);
    d.nook = !!at, d.z = this.ground(d.x, d.y);
  }
  private doorsteps = new Map<Door, Pick<Door, "x" | "y" | "field">>();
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
    for (const d of [...this.homes, ...this.nooks]) d.folk = d.lives, d.awake = false, d.since = 0, d.lit = 0, d.dash = null, d.fled = false;
    if (!this.own.where) this.nooks.forEach((d, i) => { const p = this.spots[i]; if (d.x !== p.x || d.y !== p.y) Object.assign(d, this.door(p, [], 1, true)); });
    this.gifts = this.spots.slice(this.count.shy).map((p, i) => ({ x: p.x, y: p.y, z: this.ground(p.x, p.y), id: this.place.gifts[i % this.place.gifts.length], got: false, since: 0 }));
    const away = [...this.streets].sort((a, b) => this.toSquare[b] - this.toSquare[a]).filter((i) => this.toSquare[i] < FAR), { grumps } = HARD[this.level], n = grumps && Math.max(0, grumps + (this.made.size === "large" ? 1 : 0) + (this.place.twist.grumps ?? 0)), kind = GRUMPS[this.place.grump];
    this.grumps = Array.from({ length: n }, (_, i) => { const p = middle(this.grid, away[Math.floor(i / n * away.length * 0.6)]); return { ...p, z: this.ground(p.x, p.y), look: 0, goes: 0, field: this.anywhere(), sulks: 0, sees: false, think: 0, leads: null as Grump | null }; });
    // (the second of a pair begins beside the first, and follows it)
    if (kind.pair) this.grumps.forEach((g, i) => { if (i % 2) g.leads = this.grumps[i - 1], g.x = g.leads.x, g.y = g.leads.y, g.z = g.leads.z; });
    this.line = [], this.folk = [], this.events = [], this.flashes = [], this.trail = [], this.got = null;
    this.time = this.guests = this.biggest = this.found = this.cuts = this.score = this.beat = 0, this.clock = this.count.time;
    this.hearts = 0, this.spared = -9;
    this.won = this.lost = this.cake = false, this.held = { music: 0, chain: 0, lull: 0, lamps: 0, decoy: 0 }, this.lure = null, this.couples = this.extra = 0, this.prize = { n: 0, points: 0, twice: false, at: -9 }, this.news = { big: "", small: "", at: -9, bad: false };
    this.ruling = ruling(this), begin(this);
  }
  private anywhere = (): Field => { const p = middle(this.grid, this.streets[Math.floor(this.rng() * this.streets.length)]); return fieldTo(this.grid, p.x, p.y); };
  enter(): void {
    this.reset();
    const { x, y } = this.made.start;
    this.hero = { x, y, look: Math.PI / 2, goes: 0 }, this.trail = [{ x, y: y - 0.01, s: 0 }, { x, y, s: 0.01 }];
  }
  /** Tiles a second of the player, on plain ground. */
  get speed(): number { return SPEED * this.scale * (this.held.music > 0 ? 1.28 : 1); }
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
    if (this.line.length >= 10 || !left.length || (this.line.length && this.clock < this.far(hero) / (SPEED * this.scale) + 6)) return this.line.length ? { to: null, field: this.toSquare } : null;
    const to = left.reduce((a, b) => wayLeft(this.grid, b.field, hero.x, hero.y) < wayLeft(this.grid, a.field, hero.x, hero.y) ? b : a);
    return { to, field: to.field };
  }
  /** `from`: who calls already moved the player, from there. */
  update(dt: number, input: { dx: number; dy: number; from?: At } | null): void {
    for (const f of this.flashes) f.age += dt;
    this.flashes = this.flashes.filter((f) => f.age < f.long);
    const { hero } = this;
    if (!hero) return;
    this.time += dt;
    for (const d of [...this.homes, ...this.nooks]) d.since += dt;
    for (const g of this.gifts) if (g.got) g.since += dt;
    if (input && !this.over) {
      const low = this.clock > 10;
      if (!this.own.bare) this.clock -= dt;
      if (low && this.clock <= 10) this.events.push("low");
      for (const id of ["music", "chain", "lull", "lamps", "decoy"] as const) this.held[id] = Math.max(0, this.held[id] - dt);
      tick(this, dt);
      this.walks(hero, input, dt), this.meets(hero), this.crosses(hero);
    } else hero.goes = 0;
    for (const f of [...this.folk]) this.moves(f, dt);
    if (!this.over) for (const g of this.grumps) this.grumbles(g, dt);
    this.grumps = this.grumps.filter((g) => g.stays === undefined || (g.stays -= dt) > 0);
    if (this.over) return;
    if (this.line.length && Math.hypot(hero.x - this.square.x, hero.y - this.square.y) < SQUARE * this.scale) this.arrives();
    if (this.own.bare) return;
    if (this.guests >= this.all) this.score += Math.round(this.clock) * SPARE, this.won = true;
    else if (this.clock <= 0) this.clock = 0, this.won = this.guests >= this.goal, this.lost = !this.won;
    if (this.over) this.events.push("feast");
  }

  private walks(hero: NonNullable<Parade["hero"]>, { dx, dy, from }: { dx: number; dy: number; from?: At }, dt: number): void {
    const own = this.speed * (onCarpet(this, hero) ? CARPET.fast : 1), was = from ?? { x: hero.x, y: hero.y };
    if (from) {
      if (Math.hypot(hero.x - from.x, hero.y - from.y) > 1e-4) hero.look = Math.atan2(hero.y - from.y, hero.x - from.x);
    } else if (Math.hypot(dx, dy) > 0.05) {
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
    const k = this.scale, pad = (PAD + wider(this) + (this.held.lamps > 0 ? LAMPS : 0)) * k;
    for (const d of [...this.homes, ...this.nooks]) {
      if (d.folk && !(d.nook && (d.dash || flees(this, d))) && near(d, d.nook ? FOUND * k : pad)) this.wakes(d);
    }
    for (const g of this.gifts) {
      if (g.got || !near(g, FOUND * k)) continue;
      g.got = true, g.since = 0;
      this.takes(g.id, g);
    }
    const back = this.folk.filter((f) => (f.state === "lost" ? f.since > 0.9 : f.state === "home") && near(f, 1.4 * k));
    if (!back.length) return;
    // (all who stand about come along)
    for (const f of this.folk) if ((f.state === "lost" || f.state === "home") && near(f, 3.2 * k)) this.joins(f);
    this.events.push("back");
  }
  /** Who lives there gets up and falls in; `tail`: they are there at once, at the end of the line. */
  private wakes(d: Door, tail = false): void {
    const n = d.folk;
    for (let i = 0; i < n; i++) {
      const f: Folk = { id: this.ids++, x: d.x, y: d.y, z: d.z, door: d, small: d.nook || (n > 2 && i >= n - Math.ceil(n / 3)), state: "line", look: 0, goes: 0, since: -i * 0.12, s: 0, to: d };
      this.joins(f);
      if (tail) this.catches(f);
    }
    d.folk = 0, d.awake = true, d.since = 0;
    if (d.nook) this.found++, this.score += SHY, this.tells("Trouvé !", `Un timide de plus · +${SHY}`);
    this.events.push(d.nook ? "found" : "wake"), this.flash(d.nook ? "found" : "wake", d, n);
    woke(this, d);
  }
  private catches(f: Folk): void {
    f.s = this.head - this.line.length * GAP * this.scale;
    const at = this.along(f.s);
    f.x = at.x, f.y = at.y, f.z = this.ground(at.x, at.y);
  }
  /** A gift is had, picked up or given. */
  takes(id: GiftId, at: At): void {
    this.got = { id, at: this.time }, this.events.push("gift"), this.flash("gift", at, 1);
    if (id === "cake") this.cake = true;
    else if (id === "time") this.clock += MORE;
    else if (id === "whistle") {
      for (const f of this.folk) if (f.state === "lost" || f.state === "home") this.joins(f), this.catches(f);
    } else if (id === "cracker") {
      const hero = this.hero!, far = (d: Door) => Math.hypot(d.x - hero.x, d.y - hero.y);
      for (const d of this.homes.filter((d) => d.folk > 0 && far(d) < CRACK.far * this.scale).sort((a, b) => far(a) - far(b)).slice(0, CRACK.homes)) this.wakes(d, true);
    } else if (id === "heart") this.hearts++;
    else {
      this.held[id] = GIFTS[id].lasts;
      if (id === "decoy") this.lure = { x: at.x, y: at.y };
    }
  }
  private joins(f: Folk): void {
    f.state = "line", f.s = this.head, f.since = Math.min(f.since, 0);
    if (!this.folk.includes(f)) this.folk.push(f);
    this.line.push(f);
  }
  tells(big: string, small: string, bad = false): void { this.news = { big, small, at: this.time, bad }; }

  /** Nothing cuts the line. */
  get safe(): boolean { return this.held.chain > 0 || this.time - this.spared < SPARED || (this.ruling.band?.with ?? 0) > 0; }

  /** One walks through one's own line: it is cut there. */
  private crosses(hero: NonNullable<Parade["hero"]>): void {
    if (this.safe || hero.goes < 1) return;
    const i = this.line.findIndex((f) => f.since > 0 && this.head - f.s > FREE * this.scale && Math.hypot(f.x - hero.x, f.y - hero.y) < CROSS * this.scale);
    if (i >= 0) this.cut(i, "snap");
  }
  cut(i: number, why: "snap" | "grump"): void {
    if (this.hearts > 0) return this.hearts--, this.spared = this.time, this.events.push("gift"), void this.tells("Cœur utilisé", "Il a gardé ta file entière");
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
    this.couples = this.rule === "ball" ? pairs(this.line) : 0;
    const n = this.line.length, points = (worth(n) + this.couples * PAIR) * (this.cake ? 2 : 1);
    this.line.forEach((f, i) => (f.state = "comes", f.since = 0, f.to = this.floor[(this.guests + i) % this.floor.length] ?? this.square));
    if (!this.own.bare) this.hearts = Math.min(HEARTS, this.hearts + Math.floor((this.guests + n) / PARTY) - Math.floor(this.guests / PARTY));
    this.line = [], this.guests += n, this.biggest = Math.max(this.biggest, n), this.score += points;
    this.prize = { n, points, twice: this.cake, at: this.time }, this.cake = false;
    this.events.push("arrive"), this.flash("arrive", this.square, n);
    if (this.couples) this.extra += this.couples * PAIR, this.tells(`${this.couples} couple${this.couples > 1 ? "s" : ""} au bal !`, `+${this.couples * PAIR}`);
  }

  private moves(f: Folk, dt: number): void {
    f.since += dt;
    const was = { x: f.x, y: f.y };
    if (f.state === "line" || f.state === "comes") {
      const i = f.state === "line" ? this.line.indexOf(f) : 0, slot = f.state === "line" ? this.head - (i + 1) * GAP * this.scale : this.head;
      if (f.since > 0 && slot > f.s) f.s = Math.min(slot, f.s + RUN * this.scale * (this.ruling.carpet.size ? CARPET.fast : 1) * dt);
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
      const d = Math.hypot(to.x - f.x, to.y - f.y), step = Math.min(d, HOME * this.scale * dt);
      f.x += (to.x - f.x) / Math.max(d, 1e-6) * step, f.y += (to.y - f.y) / Math.max(d, 1e-6) * step;
    }
    const dx = f.x - was.x, dy = f.y - was.y, goes = Math.hypot(dx, dy) / Math.max(dt, 1e-6);
    f.goes += (goes - f.goes) * Math.min(1, dt * 14);
    if (goes > 0.4) f.look = Math.atan2(dy, dx);
    else if (f.state === "dances") f.look = Math.atan2(this.square.y - f.y, this.square.x - f.x);
    f.z += (this.ground(f.x, f.y) - f.z) * (1 - Math.exp(-16 * dt));
  }

  /** Whether that grump sees who stands there: near enough, and, with a cone, before it and no wall between. */
  notices(g: Grump, at: At): boolean {
    const { sees: reach, cone, ears } = GRUMPS[this.place.grump], d = Math.hypot(at.x - g.x, at.y - g.y);
    // (one who only hears: a line that stands still is not there for them)
    if (d >= reach * this.scale || (ears && (this.hero?.goes ?? 0) < 1)) return false;
    if (!cone) return true;
    const off = Math.atan2(at.y - g.y, at.x - g.x) - g.look;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= cone && seen(this.grid, g, g.z + 1, at, this.ground(at.x, at.y) + 1);
  }
  /** It strolls; it goes to the line when it sees it, and sends to bed all from there on. */
  private grumbles(g: Grump, dt: number): void {
    const was = { x: g.x, y: g.y }, kind = GRUMPS[this.place.grump];
    g.think -= dt;
    if (this.held.lull > 0) g.sulks = Math.max(g.sulks, this.held.lull), g.sees = false;
    if (g.sulks > 0) g.sulks -= dt;
    else if (g.think <= 0) {
      g.think = 0.35;
      const prey = this.line.filter((f) => f.since > 0.5 && this.notices(g, f)).reduce<Folk | null>((b, f) => !b || Math.hypot(f.x - g.x, f.y - g.y) < Math.hypot(b.x - g.x, b.y - g.y) ? f : b, null), safe = this.safe || Math.hypot(g.x - this.square.x, g.y - this.square.y) < SQUARE + 2;
      if (this.held.decoy > 0 && this.lure) g.field = fieldTo(this.grid, this.lure.x, this.lure.y), g.sees = false;
      else if (prey && !safe) g.field = fieldTo(this.grid, prey.x, prey.y), g.sees = true;
      else if (g.leads && Math.hypot(g.leads.x - g.x, g.leads.y - g.y) > 1) g.field = fieldTo(this.grid, g.leads.x, g.leads.y), g.sees = false;
      else if (g.sees || !follow(this.grid, g.field, g.x, g.y)) g.field = g.leads ? fieldTo(this.grid, g.leads.x, g.leads.y) : this.anywhere(), g.sees = false;
    }
    const to = g.sulks > 0 ? null : follow(this.grid, g.field, g.x, g.y);
    if (to) {
      const d = Math.hypot(to.x - g.x, to.y - g.y), step = Math.min(d, (g.sees ? kind.after : kind.strolls * (g.leads ? 1.15 : 1)) * (kind.jets && onCarpet(this, g) ? CARPET.fast : 1) * this.scale * dt);
      g.x += (to.x - g.x) / Math.max(d, 1e-6) * step, g.y += (to.y - g.y) / Math.max(d, 1e-6) * step;
    }
    g.goes = Math.hypot(g.x - was.x, g.y - was.y) / dt;
    if (g.goes > 0.2) g.look = Math.atan2(g.y - was.y, g.x - was.x);
    g.z += (this.ground(g.x, g.y) - g.z) * (1 - Math.exp(-16 * dt));
    if (g.sulks > 0 || this.safe) return;
    const i = this.line.findIndex((f) => f.since > 0.5 && Math.hypot(f.x - g.x, f.y - g.y) < 0.75 * this.scale);
    if (i >= 0) this.cut(i, "grump"), g.sulks = SULKS, g.sees = false, g.field = this.anywhere();
  }
  private flash(kind: Flash["kind"], { x, y }: At, n: number): void { this.flashes.push({ kind, x, y, z: this.ground(x, y), n, age: 0, long: kind === "arrive" ? 2 : 1 }); }
}
