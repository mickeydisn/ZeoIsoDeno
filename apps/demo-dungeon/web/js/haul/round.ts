/**
 * « Livraison chrono » without its picture. One delivery after the other, each a bit harder: one parcel from a place to
 * another, then two, then three, then what a workshop needs for its recipe and what it made of it, then two deliveries
 * at once. A parcel shows up, one takes it, one leaves it where it is waited for: the same button does both, after where
 * one stands. All of it before the clock runs out. Everything comes from the seed, so that a second try begins as the
 * first one did. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { type Field, fieldTo, follow, middle, tileAt, wayLeft } from "../beasts/field.ts";
import type { Level } from "../beasts/hero.ts";
import { doorstep, hiddenAt, topsOf } from "../doorstep.ts";
import type { Packed } from "../pack.ts";
import { type FindId, FINDS, holding, SAND } from "../shared/finds.ts";
import { type Grid, levelAt, SLIM, stroll } from "../walk.ts";
import type { Book, Recipe } from "./book.ts";
import { Hazards } from "./hazards.ts";
import { HAUL_PLACES, type HaulPlace, type Twist } from "./places.ts";

/**
 * One delivery, n parcels at most: `carry` from a place to another; `make`: to a workshop, then what it made away;
 * `two`: two carries at once; `round`: from one place, one each to several; `gather`: from several places to one;
 * `choice`: a near poor one or a far golden one, the first begun counts; `fragile`: a carry whose bonus breaks.
 */
export type Kind = { kind: "carry" | "make" | "two" | "round" | "gather" | "choice" | "fragile"; n: number };
const KINDS = { c: "carry", m: "make", t: "two", r: "round", g: "gather", x: "choice", f: "fragile" } as const;
/** The deliveries of a map, as its line says them (places.ts). */
export const orderOf = (order: string): Kind[] => order.split(" ").map((o) => ({ kind: KINDS[o[0] as keyof typeof KINDS], n: Number(o[1]) }));
export const COUNTS: Record<DungeonSize, { goal: number }> = { small: { goal: 8 }, medium: { goal: 10 }, large: { goal: 12 } };
/** The time one has: so many times what somebody needs who never stops, and seconds more to begin with; the clock never holds more than `most`, so that it stays close to the end. */
export const HARD: Record<Level, { times: number; more: number; most: number }> = { easy: { times: 1.7, more: 24, most: 42 }, normal: { times: 1.2, more: 15, most: 28 }, hard: { times: 0.97, more: 9, most: 19 } };
/** From a map to the next a bit less of it. */
const RAMP = { first: 1.16, less: 0.035 };
/** Seconds what is still warm, and what is of gold, give besides. */
const SLOWS: Partial<Record<Twist, number>> = { mud: 1.12, steam: 1.08, drone: 1.18 };
const EXTRA = { warm: 4, gold: 5, fragile: 4 };
/** Of what is fragile: the share of its bonus lost in a second against a wall, or being slow. */
const BREAKS = { wall: 0.6, slow: 0.12 };
/** The share of the clock that is time to spare, at the end. */
export const aheadOf = (level: Level): number => Math.round(HARD[level].most * 0.35);
/** Tiles a second with nothing in the arms, and the share left with one, two, three, four parcels. */
const SPEED = 4.2 * 1.7;
/** What a delivery gives: so much faster, for so many seconds. */
export const FAST = { pace: 1.2, lasts: 5 };
export const LOAD = [1, 0.97, 0.93, 0.89, 0.85];
export const ARMS = 4;
/** Tiles about a mark from where one takes and leaves. */
export const PAD = 1.7;
/** Seconds between two parcels that change hands; that a press is remembered; a workshop works; the breaker sparks. */
const HAND = 0.11, KEEPS = 0.45, MAKES = 2.6;
/** Seconds between a delivery and the next one. */
const REST = 0.9;
/** What lies on the streets: tiles from where one takes it, from the places, from each other; seconds until it is there again. */
export const FOUND = { take: 1, clear: 3, apart: 8, back: 20 };
/** Of the twists: how slow the mud is; times the usual pace something stays warm; tiles a second of the drone. */
export const MUD = 0.6, WARM = 1.7, DRONE = 6;
/** So many times the pace of who never stops is perfect, is quick. */
const PERFECT = 1.3, QUICK = 1.5;
export const TIMES = 5;
export const timesOf = (row: number): number => Math.max(1, Math.min(TIMES, row));

export type Sort = "in" | "out" | "store" | "work" | "power";
export interface Spot { x: number; y: number; z: number }
export interface Site extends Spot {
  sort: Sort;
  kind: string;
  name: string;
  /** Over its roof. */
  roof: Spot;
  recipe?: Recipe;
}
/** Parcels of one thing that go from a place to another. */
export interface Drop {
  item: string;
  from: Site;
  to: Site;
  n: number;
  /** Still at `from`; brought. */
  left: number;
  got: number;
  gold: boolean;
  /** Seconds it stays warm; 0: it is not, or no more. */
  warm: number;
  /** Of what is fragile: the share of its bonus that is left. */
  care?: number;
  /** Whose it is, for who shows it. */
  tag?: number;
}
/** What is done at one time: drops, then what the workshop does with them; `breaks`: the current fails first. */
/** `choice`: only one of the drops is done, and it has its own seconds. */
interface Beat { drops: Drop[]; makes?: { site: Site; item: string }; breaks?: boolean; choice?: number[] }
export interface Task { kind: Kind; beats: Beat[]; /** Seconds of who never stops. */ par: number }
export type Act = "take" | "put" | "fix";
/** What the picture, the sounds and the phone make something of; each is told once. */
export type Event = "spawn" | "take" | "put" | "empty" | "make" | "made" | "cut" | "fix" | "perfect" | "quick" | "done" | "low" | "won" | "lost";
export interface Flash { kind: "moves" | "lands" | "made" | "done" | "spawn"; item: string; x: number; y: number; z: number; tx: number; ty: number; tz: number; age: number; long: number }
/** Something that helps, on a street; `wait`: seconds until it is there again, 0: it lies there. */
export interface Lying { id: FindId; x: number; y: number; z: number; wait: number }
export interface Input { dx: number; dy: number; /** The button is held; it was pressed. */ held: boolean; press: boolean }

export class Round {
  readonly place: HaulPlace;
  readonly book: Book;
  readonly grid: Grid;
  readonly sites: Site[] = [];
  readonly gates: { in: Site; out: Site };
  readonly count: { goal: number };
  /** 1, or THIRD_SCALE seen from behind: the player, the drone, the speeds, the hazards and what one reaches are that much smaller. */
  readonly scale: number;
  tasks: Task[] = [];
  hero: { x: number; y: number; look: number; arms: Drop[]; goes: number; muddy: boolean } | null = null;
  /** The drops of now, and the workshop that works (its share done). */
  drops: Drop[] = [];
  makes: { site: Site; item: string; done: number } | null = null;
  /** The breaker to be thrown, while the current is gone. */
  broken: Site | null = null;
  drone: Spot & { drop: Drop | null; full: boolean } | null = null;
  clock = 0;
  time = 0;
  done = 0;
  /** Deliveries in a row that were quick at least; those that were not. */
  row = 0;
  longest = 0;
  slow = 0;
  /** Seconds one still runs faster, after a delivery: as in « La Grande Arène ». */
  fast = 0;
  score = 0;
  bonus = 0;
  won = false;
  lost = false;
  flashes: Flash[] = [];
  events: Event[] = [];
  finds: Lying[] = [];
  /** Seconds what was found still holds; a heart: 1 until a blow uses it. */
  held = holding();
  /** The last thing picked up, and when. */
  picked: { id: FindId; at: number } | null = null;
  /** The last delivery that was whole: what it gave. */
  prize = { points: 0, seconds: 0, says: "", at: -9 };
  private beat = 0;
  private spent = 0;
  private rest = 0;
  private wish = 0;
  private does: { act: Act; site: Site } | null = null;
  private wait = 0;
  private aim: Site | null = null;
  private streets: Set<number>;
  private fields = new Map<Site, Field>();
  /** How high the houses stand, by tile. */
  private tops: Map<number, number>;

  /** `own`: a place in place of that of the map; `bare`: no deliveries and no clock of its own, who calls shows the parcels (`shows`). */
  constructor(readonly made: Packed, readonly level: Level, private own: { place?: HaulPlace; bare?: boolean; scale?: number } = {}) {
    this.scale = own.scale ?? 1;
    const { haul, grid, start } = made;
    if (!haul) throw new Error("no workshop there");
    this.place = own.place ?? HAUL_PLACES[haul.id], this.book = haul.book, this.grid = grid, this.count = COUNTS[made.size];
    this.streets = new Set(haul.ways);
    const field = fieldTo(grid, start.x, start.y);
    const site = (sort: Sort, kind: string, name: string, x: number, y: number, roof?: Spot, recipe?: Recipe): Site => {
      const z = this.ground(x, y), s: Site = { sort, kind, name, x, y, z, roof: roof ?? { x, y, z: z + 2.2 }, recipe };
      this.sites.push(s);
      return s;
    };
    this.gates = { in: site("in", "gate", "Porte des arrivées", start.x, start.y), out: site("out", "gate", "Porte des départs", haul.out.x, haul.out.y) };
    this.tops = topsOf(grid, haul.houses);
    const turn = new Map<string, number>(), { works, stores, breaker } = this.place;
    for (const { kind, cells, top } of haul.houses) {
      const mark = doorstep(grid, cells, field, this.tops, this.streets, this.sites);
      if (!mark) continue;
      const mid = cells.map((c) => middle(grid, c)), n = mid.length, z = Math.max(...cells.map((c) => grid.level[c])) * LEVEL_Z;
      const roof = { x: mid.reduce((s, c) => s + c.x, 0) / n, y: mid.reduce((s, c) => s + c.y, 0) / n, z: z + top + 0.5 };
      if (kind === breaker) site("power", kind, "Centrale électrique", mark.x, mark.y, roof);
      else if (stores[kind]) site("store", kind, stores[kind], mark.x, mark.y, roof);
      else {
        const all = [works[kind]].flat(), i = turn.get(kind) ?? 0, recipe = this.book.recipes[all[i % all.length]];
        turn.set(kind, i + 1);
        if (recipe) site("work", kind, recipe.name, mark.x, mark.y, roof, recipe);
      }
    }
    for (const s of this.sites) this.fields.set(s, fieldTo(grid, s.x, s.y));
    this.reset();
  }

  get works(): Site[] { return this.sites.filter((s) => s.sort === "work"); }
  get stores(): Site[] { return this.sites.filter((s) => s.sort === "store"); }
  ground = (x: number, y: number): number => Math.max(0, levelAt(this.grid, x, y)) * LEVEL_Z;
  name = (id: string): string => this.book.items[id]?.name ?? id;
  /** Tiles to walk from there to a place. */
  far = (s: Site, { x, y }: { x: number; y: number }): number => { const d = wayLeft(this.grid, this.fields.get(s)!, x, y); return d < 1e6 ? d : 99; };

  /** Whether a house stands between that ground and who looks at it. */
  hidden = (x: number, y: number): boolean => hiddenAt(this.grid, this.tops, x, y);

  /** The deliveries of the day. */
  private plan(): Task[] {
    const { made: { seed }, place: { age, twist }, gates, works, stores, } = this, rng = subRng(seed, `haul ${age} round`);
    const pick = <T>(all: readonly T[]): T => all[Math.floor(rng() * all.length)];
    const made = new Set(works.map((s) => s.recipe!.out[0].id)), raws = [...new Set(works.flatMap((s) => s.recipe!.in.map((i) => i.id)))].filter((id) => !made.has(id));
    let last: Site | null = null, item = "", from: { x: number; y: number } = gates.in;
    const store = (not?: Site) => { const all = stores.filter((s) => s !== not && (s !== last || stores.length < 3)); return last = pick(all.length ? all : stores); };
    const goods = (all: string[]) => { const other = all.filter((id) => id !== item); return item = pick(other.length ? other : all); };
    const drop = (item: string, from: Site, to: Site, n: number, gold = false): Drop => ({ item, from, to, n, left: n, got: 0, gold, warm: 0 });
    /** In by the front gate to a store, or from a store out by the back one. */
    const carry = (n: number, out: boolean, gold: boolean) => out ? drop(goods([...made]), store(), gates.out, n, gold) : drop(goods(raws), gates.in, store(), n, gold);
    const used: Site[] = [], keeps = [...stores, gates.out], gives = [gates.in, ...stores];
    /** So many of these places, each once, in the order the seed gives. */
    const some = (all: Site[], n: number) => { const left = [...all]; return Array.from({ length: Math.min(n, all.length) }, () => left.splice(Math.floor(rng() * left.length), 1)[0]); };
    /** A round: from one place, one each to several; more parcels than places: they share. */
    const round = (n: number): Drop[] => {
      const start = pick(gives), to = some(keeps.filter((s) => s !== start), n), what = goods(start === gates.in ? raws : [...made]);
      return to.map((s, k) => drop(what, start, s, Math.floor(n / to.length) + (k < n % to.length ? 1 : 0)));
    };
    /** A gathering: from several places to one, each its own thing. */
    const gather = (n: number): Drop[] => {
      const to = pick(keeps), from = some(gives.filter((s) => s !== to), n);
      return from.map((s, k) => drop(goods(raws), s, to, Math.floor(n / from.length) + (k < n % from.length ? 1 : 0)));
    };
    /** A choice: the shortest carry there is from here, or the longest one that begins elsewhere, of gold. */
    const choice = (n: number, here: { x: number; y: number }): Drop[] => {
      const long = (a: Site, b: Site) => this.far(a, here) + this.far(b, a);
      const ways = gives.flatMap((a) => keeps.filter((b) => b !== a).map((b) => ({ a, b, d: long(a, b) }))).sort((x, y) => x.d - y.d);
      const near = ways[0], far = ways.findLast((w) => w.a !== near.a)!;
      return [drop(goods(raws), near.a, near.b, n), drop(goods(raws), far.a, far.b, n, true)];
    };
    return orderOf(this.place.order).slice(0, this.count.goal).map((kind, i) => {
      const gold = twist === "rush" && i % 3 === 2 && kind.kind !== "choice", beats: Beat[] = [];
      if (kind.kind === "carry") beats.push({ drops: [carry(kind.n, i % 2 === 1, gold)] });
      else if (kind.kind === "two") beats.push({ drops: [carry(kind.n, false, gold), carry(kind.n, true, false)] });
      else if (kind.kind === "round") beats.push({ drops: round(kind.n) });
      else if (kind.kind === "gather") beats.push({ drops: gather(kind.n) });
      else if (kind.kind === "fragile") beats.push({ drops: [{ ...carry(kind.n, i % 2 === 1, gold), care: 1 }] });
      else if (kind.kind === "choice") beats.push({ drops: choice(kind.n, from), choice: [] });
      else {
        // what it needs may not be more things than one may bring; the workshops take turns
        const coal = (r: Recipe) => twist === "steam" && !r.in.some((n) => n.id === "coal"), many = (s: Site) => s.recipe!.in.length;
        const fits = works.filter((s) => many(s) <= kind.n), fresh = fits.filter((s) => !used.includes(s)), all = fresh.length ? fresh : fits.length ? fits : [works.reduce((a, b) => many(b) < many(a) ? b : a)];
        const site = pick(all), r = site.recipe!, burns = coal(r) ? 1 : 0, needs = r.in.slice(0, ARMS - burns).map(({ id, n }) => ({ id, n })), room = Math.min(ARMS - burns, Math.max(kind.n, needs.length));
        used.push(site);
        for (;;) {
          const most = needs.reduce((a, b) => b.n > a.n ? b : a);
          if (needs.reduce((n, a) => n + a.n, 0) <= room) break;
          most.n--;
        }
        // the first ones all lie at one place, later at two
        const near = i % 2 ? gates.in : store(), other = i > 4 ? near === gates.in ? store() : gates.in : near;
        // the coal lies somewhere else: a stop more
        const drops = needs.map(({ id, n }, k) => drop(id, k % 2 ? other : near, site, n));
        if (burns) drops.push(drop("coal", other !== near ? other : near === gates.in ? store() : gates.in, site, 1));
        beats.push({ drops, makes: { site, item: r.out[0].id }, breaks: twist === "cuts" && this.sites.some((s) => s.sort === "power") });
        beats.push({ drops: [drop(r.out[0].id, site, i === 5 ? store() : gates.out, Math.min(r.out[0].n, kind.n - 1), gold)] });
      }
      let par = 0;
      const go = (s: Site) => (par += this.far(s, from) / (SPEED * this.scale * 0.93) + 0.6, from = s);
      /** All these places, the nearest one next. */
      const goAll = (all: Site[]) => { const left = [...new Set(all)]; while (left.length) go(left.splice(left.indexOf(left.reduce((a, b) => this.far(b, from) < this.far(a, from) ? b : a)), 1)[0]); };
      for (const b of beats) {
        const loads = (drops: Drop[]) => { goAll(drops.map((d) => d.from)), goAll(drops.map((d) => d.to)); };
        if (b.choice) {
          const here = from;
          b.choice = b.drops.map((d) => (par = 0, from = here, loads([d]), par));
          // (the time given is that of the far one: who takes the near one gets ahead)
          par = b.choice[1], from = b.drops[1].to;
        } else loads(b.drops);
        if (b.breaks) go(this.sites.find((s) => s.sort === "power")!), par += 7;
        if (b.makes) go(b.makes.site), par += MAKES;
        const [d] = b.drops;
        if (twist === "warm" && d.from.sort === "work") d.warm = (this.far(d.to, d.from) / (SPEED * this.scale) + 1.5) * WARM;
      }
      // (more time where something is in the way)
      return { kind, beats, par: par * (SLOWS[twist] ?? 1) };
    });
  }

  hazards!: Hazards;

  private reset(): void {
    this.tasks = this.own.bare ? [] : this.plan();
    this.hazards = new Hazards(this);
    this.finds = this.own.bare ? [] : this.strews(), this.held = holding(), this.picked = null;
    this.drops = [], this.makes = this.broken = this.does = this.aim = null, this.flashes = [], this.events = [];
    this.time = this.done = this.row = this.longest = this.slow = this.score = this.bonus = this.beat = this.spent = this.rest = this.wish = this.wait = 0;
    this.won = this.lost = false, this.fast = 0, this.prize = { points: 0, seconds: 0, says: "", at: -9 };
    this.clock = Math.min(HARD[this.level].most, HARD[this.level].more + this.gives(0));
    const { x, y, z } = this.gates.in;
    this.drone = this.place.twist === "drone" ? { x: x + 1, y, z: z + 3, drop: null, full: false } : null;
  }
  /** What helps, laid on the streets of the map, from a stream of its own. */
  private strews(): Lying[] {
    const rng = subRng(this.made.seed, `haul ${this.place.age} finds`), out: Lying[] = [];
    const free = [...this.streets].map((i) => middle(this.grid, i)).filter((p) => this.sites.every((s) => Math.hypot(s.x - p.x, s.y - p.y) > FOUND.clear));
    for (const id of this.place.finds) {
      for (let k = 0; k < 40; k++) {
        const p = free[Math.floor(rng() * free.length)];
        if (!p || out.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < (k < 30 ? FOUND.apart : 2))) continue;
        out.push({ id, ...p, z: this.ground(p.x, p.y), wait: 0 });
        break;
      }
    }
    return out;
  }
  private picks(hero: NonNullable<Round["hero"]>, dt: number): void {
    for (const id of ["boots", "back", "jammer"] as const) this.held[id] = Math.max(0, this.held[id] - dt);
    for (const f of this.finds) {
      if (f.wait > 0) { f.wait = Math.max(0, f.wait - dt); continue; }
      if (Math.hypot(f.x - hero.x, f.y - hero.y) >= FOUND.take * this.scale) continue;
      f.wait = FOUND.back, this.held[f.id] = FINDS[f.id].lasts || 1, this.events.push("fix"), this.pops("made", f), this.picked = { id: f.id, at: this.time };
      if (f.id === "boots") this.fast = Math.max(this.fast, FINDS.boots.lasts);
      if (f.id === "hourglass") this.clock = Math.min(HARD[this.level].most, this.clock + SAND);
    }
  }
  /** A heart takes a blow for the arms. */
  private spared(): boolean {
    if (this.held.heart <= 0) return false;
    this.held.heart = 0, this.events.push("empty");
    return true;
  }
  /** Seconds a delivery puts on the clock. */
  private gives = (i: number): number => this.tasks[i] ? Math.ceil(this.tasks[i].par * HARD[this.level].times * (RAMP.first - RAMP.less * (this.place.age - 1))) : 0;
  enter(): void {
    this.reset();
    const { x, y } = this.gates.in;
    this.hero = { x, y, look: Math.PI / 2, arms: [], goes: 0, muddy: false };
    if (!this.own.bare) this.begin();
  }
  private get task(): Task | undefined { return this.tasks[this.done]; }

  /** The drops of the beat show up. */
  private begin(): void {
    this.shows(this.task!.beats[this.beat].drops);
    this.hazards.begins(this.drops);
  }
  /** These parcels show up, in place of those of before. */
  shows(drops: Drop[]): void {
    this.drops = drops, this.aim = null, this.events.push("spawn");
    for (const d of drops) this.flash("spawn", d.item, d.from, d.from, 0.7);
    // (not where one has to choose first; never more than the drone has time for: one)
    if (this.drone && !this.choosing && drops.reduce((n, d) => n + d.n, 0) > 1) this.drone.drop = drops[0], this.drone.full = false, drops[0].left--;
  }

  /** Two are offered and none is begun. */
  get choosing(): boolean { return !!this.task?.beats[this.beat]?.choice && this.drops.length > 1 && this.drops.every((d) => d.left === d.n); }

  /** A blow: all in the arms falls there, to be taken again; nothing is lost. */
  spill({ x, y }: { x: number; y: number }): void {
    const { hero } = this;
    if (!hero?.arms.length || this.spared()) return;
    const here = this.spot("in", "Colis tombé", x, y);
    const fallen = new Map<Drop, number>();
    for (const d of hero.arms) fallen.set(d, (fallen.get(d) ?? 0) + 1);
    for (const [d, n] of fallen) {
      d.n -= n;
      this.drops.push({ ...d, from: here, n, left: n, got: 0 });
      this.flash("moves", d.item, hero, here, 0.3);
    }
    hero.arms = [];
  }

  /** A patrol light: the last parcel goes back to where it lay. */
  takesBack(): void {
    if (this.hero?.arms.length && this.spared()) return;
    const d = this.hero?.arms.pop();
    if (!d) return;
    d.left++, this.aim = null, this.flash("moves", d.item, this.hero!, d.from, 0.6), this.events.push("empty");
  }
  /** The current is back. */
  mends(): void { this.broken = this.does = this.aim = null, this.events.push("fix"); }
  /** A spot of the ground one may be led to. */
  spot(sort: Sort, name: string, x: number, y: number): Site {
    const z = this.ground(x, y), s: Site = { sort, kind: "ground", name, x, y, z, roof: { x, y, z: z + 1.2 } };
    this.fields.set(s, fieldTo(this.grid, x, y));
    return s;
  }
  pops(kind: Flash["kind"], at: { x: number; y: number }): void { this.flash(kind, "", at, at, 0.6); }

  /** What the button does here; null: nothing. What one brings comes first. */
  can(): { act: Act; site: Site; n: number } | null {
    const { hero } = this;
    if (!hero || this.won || this.lost) return null;
    const near = (s: Site) => Math.hypot(s.x - hero.x, s.y - hero.y) < PAD * this.scale;
    // (with posts to light there is no button: one runs over them)
    if (this.broken) return !this.hazards.posts.length && near(this.broken) ? { act: "fix", site: this.broken, n: 1 } : null;
    const put = hero.arms.find((d) => near(d.to));
    if (put) return { act: "put", site: put.to, n: hero.arms.filter((d) => d.to === put.to).length };
    const take = hero.arms.length < ARMS ? this.drops.find((d) => d.left > 0 && near(d.from)) : undefined;
    return take ? { act: "take", site: take.from, n: this.drops.reduce((n, d) => n + (d.from === take.from ? d.left : 0), 0) } : null;
  }

  /** The places that matter now, each with what lies there or is waited for. Never many. */
  marks(): { site: Site; act: Act; items: { id: string; n: number; gold: boolean }[] }[] {
    if (this.broken) return (this.hazards.posts.length ? this.hazards.open : [this.broken]).map((site) => ({ site, act: "fix" as const, items: [] }));
    const all = new Map<Site, { site: Site; act: Act; items: { id: string; n: number; gold: boolean }[] }>();
    const add = (site: Site, act: Act, { item, gold }: Drop, n: number) => {
      const own = all.get(site) ?? { site, act, items: [] };
      if (own.act !== act) return;
      const same = own.items.find((i) => i.id === item);
      if (same) same.n += n; else own.items.push({ id: item, n, gold });
      all.set(site, own);
    };
    for (const d of this.hero?.arms ?? []) add(d.to, "put", d, 1);
    if ((this.hero?.arms.length ?? 0) < ARMS) for (const d of this.drops) if (d.left > 0) add(d.from, "take", d, d.left);
    return [...all.values()];
  }
  /** Where the way leads: all is taken first, then brought, the nearest one before; it does not change its mind on the way for a little. */
  goal(): { site: Site; act: Act } | null {
    const { hero } = this;
    if (!hero || this.won || this.lost) return null;
    const all = this.marks(), takes = all.filter((m) => m.act === "take"), left = takes.length ? takes : all;
    if (!left.length) return this.aim = null;
    const best = left.reduce((a, b) => this.far(b.site, hero) < this.far(a.site, hero) ? b : a), kept = left.find((m) => m.site === this.aim);
    const to = kept && this.far(kept.site, hero) < this.far(best.site, hero) + 3 ? kept : best;
    return this.aim = to.site, to;
  }
  /** The points of the way from there to a place, half a tile apart. */
  way(site: Site, from: { x: number; y: number }): { x: number; y: number }[] {
    const f = this.fields.get(site)!, all: { x: number; y: number }[] = [];
    let { x, y } = from;
    for (let n = 0; n < 240 && Math.hypot(site.x - x, site.y - y) > 0.6; n++) {
      const to = follow(this.grid, f, x, y) ?? site, d = Math.hypot(to.x - x, to.y - y), k = Math.min(1, 0.5 / Math.max(d, 0.01));
      x += (to.x - x) * k, y += (to.y - y) * k;
      all.push({ x, y });
    }
    return all;
  }

  update(dt: number, input: Input | null): void {
    for (const f of this.flashes) f.age += dt;
    this.flashes = this.flashes.filter((f) => f.age < f.long);
    const { hero } = this;
    if (!hero || !input || this.won || this.lost) { if (hero) this.time += dt; return; }
    if (this.own.bare) return void (this.time += dt, this.walks(hero, input, dt), this.hands(hero, input, dt), this.flies(dt), this.cools(dt), this.hazards.update(dt));
    const low = this.clock > 10;
    this.time += dt, this.clock -= dt, this.spent += dt, this.fast = Math.max(0, this.fast - dt);
    if (low && this.clock <= 10) this.events.push("low");
    this.walks(hero, input, dt);
    this.hands(hero, input, dt);
    this.picks(hero, dt);
    this.hazards.update(dt);
    this.flies(dt);
    this.cools(dt);
    if (this.hero && this.spent > (this.task?.par ?? 0) * PERFECT) this.breaks(hero, BREAKS.slow * dt);
    this.goes(dt);
    if (this.clock <= 0 && !this.won) this.clock = 0, this.lost = true, this.events.push("lost");
  }

  private cools(dt: number): void {
    for (const d of this.drops) if (d.left < d.n) d.warm = Math.max(0, d.warm - dt);
  }

  private walks(hero: NonNullable<Round["hero"]>, { dx, dy }: Input, dt: number): void {
    const go = Math.min(1, Math.hypot(dx, dy)), i = tileAt(this.grid, hero.x, hero.y), { hazards } = this;
    hero.muddy = this.place.twist === "mud" && (!this.streets.has(i) || hazards.wet(hero)) && !hazards.dry(hero) && !this.sites.some((s) => Math.hypot(s.x - hero.x, s.y - hero.y) < 2.6 * this.scale);
    const own = SPEED * this.scale * (this.fast > 0 ? FAST.pace : 1) * (this.held.back > 0 ? 1 : LOAD[hero.arms.length]) * (hero.muddy ? MUD : 1), was = { x: hero.x, y: hero.y };
    if (go > 0.05) {
      const to = stroll(this.grid, hero, dx * own * dt, dy * own * dt, SLIM * this.scale);
      hero.x = to.x, hero.y = to.y, hero.look = Math.atan2(dy, dx);
    }
    hero.goes = Math.hypot(hero.x - was.x, hero.y - was.y) / dt;
    // against a wall: what is fragile suffers
    if (go > 0.3 && hero.goes < own * go * 0.5) this.breaks(hero, BREAKS.wall * dt);
  }
  private breaks(hero: NonNullable<Round["hero"]>, share: number): void {
    for (const d of new Set(hero.arms)) if (d.care !== undefined) d.care = Math.max(0, d.care - share);
  }

  /** One press takes or leaves all there is to take or to leave, one after the other; a press a bit early is not lost. */
  private hands(hero: NonNullable<Round["hero"]>, { held, press }: Input, dt: number): void {
    const can = this.can();
    this.wait -= dt, this.wish = press ? KEEPS : this.wish - dt;
    if (this.does && (can?.site !== this.does.site || can.act !== this.does.act)) this.does = null;
    if (!this.does) {
      if (can && (held || this.wish > 0)) this.does = can, this.wish = 0;
      else if (press && !can) this.events.push("empty");
    }
    if (!this.does || this.wait > 0) return;
    const { act, site } = this.does;
    this.wait = HAND;
    if (act === "fix") return this.mends(), this.flash("made", "", site, site, 0.8);
    if (act === "take") {
      const d = this.drops.find((d) => d.left > 0 && d.from === site)!;
      if (this.choosing) this.chooses(d);
      d.left--, hero.arms.push(d), this.flash("moves", d.item, site, hero, 0.2), this.events.push("take");
      this.keeps("take", site);
      return;
    }
    const i = hero.arms.findLastIndex((d) => d.to === site), [d] = hero.arms.splice(i, 1);
    this.flash("moves", d.item, hero, site, 0.24), this.keeps("put", site), this.brings(d);
  }
  /** The first begun is the one that counts: the other goes away. */
  private chooses(d: Drop): void {
    const task = this.task!, own = task.beats[this.beat].choice!;
    task.par = own[task.beats[this.beat].drops.indexOf(d)] * (SLOWS[this.place.twist] ?? 1);
    this.drops = [d], this.aim = null;
  }
  /** The order that is worth gold is whole: all of this delivery turns to gold. */
  private keeps(act: "take" | "put", site: Site): void {
    if (this.hazards.handled(act, site)) for (const d of this.drops) if (d.tag === this.hazards.tag) d.gold = true;
  }
  private brings(d: Drop): void {
    d.got++, this.score += Math.round(10 * (d.gold ? 3 : 1) * (d.warm > 0 ? 2 : 1) * (1 + (d.care ?? 0))), this.events.push("put"), this.flash("lands", d.item, d.to, d.to, 0.6);
  }
  private flash(kind: Flash["kind"], item: string, from: { x: number; y: number }, to: { x: number; y: number }, long: number): void {
    this.flashes.push({ kind, item, x: from.x, y: from.y, z: this.ground(from.x, from.y) + 0.6, tx: to.x, ty: to.y, tz: this.ground(to.x, to.y) + 0.6, age: 0, long });
  }

  /** What comes next: the workshop works, what it made shows up, the delivery is whole, another one begins. */
  private goes(dt: number): void {
    if (this.rest > 0) { if ((this.rest -= dt) <= 0) this.begin(); return; }
    if (this.makes) {
      if (this.broken || (this.makes.done += dt / MAKES) < 1) return;
      this.flash("made", this.makes.item, this.makes.site, this.makes.site, 0.8), this.events.push("made");
      this.makes = null, this.beat++;
      return this.begin();
    }
    const task = this.task!, { makes, breaks } = task.beats[this.beat];
    if (this.drops.some((d) => d.got < d.n)) return;
    if (makes) {
      this.makes = { ...makes, done: 0 }, this.drops = [];
      if (breaks) this.broken = this.sites.find((s) => s.sort === "power")!, this.hazards.fails(this.broken, this.done >= 5), this.events.push("cut");
      else this.events.push("make");
      return;
    }
    if (this.beat + 1 < task.beats.length) return this.beat++, this.begin();
    this.ends(task);
  }
  private ends({ par, beats }: Task): void {
    // what was done of the last beat: what is there now (of a choice the one taken; what fell is in two)
    const done = this.drops, way = this.hazards.reward();
    const pace = this.spent / par, says = pace < PERFECT ? "Parfait !" : pace < QUICK ? "Rapide !" : "Livré !", last = done[0], care = Math.min(...done.map((d) => d.care ?? 0));
    if (pace < QUICK) this.row++; else this.row = 0, this.slow++;
    this.longest = Math.max(this.longest, this.row);
    const n = [...beats.slice(0, -1).flatMap((b) => b.drops), ...done].reduce((n, d) => n + d.n, 0), final = this.done + 1 === this.count.goal, points = Math.round(50 * n * (1 + care)) * timesOf(this.row) * (last.gold ? 2 : 1) * (final ? 2 : 1) + way.points;
    this.score += points, this.done++, this.beat = 0, this.spent = 0, this.fast = FAST.lasts;
    // (never less than the next one takes)
    const next = this.gives(this.done), was = this.clock, full = Math.max(HARD[this.level].most, next * 1.15), seconds = final ? 0 : Math.max(0, Math.round(Math.min(full, was + next + (last.warm > 0 ? EXTRA.warm : 0) + (last.gold ? EXTRA.gold : 0) + Math.round(EXTRA.fragile * care) + way.seconds) - was));
    this.clock += seconds, this.prize = { points, seconds, says: last.gold ? "Livraison d’or !" : last.warm > 0 ? "Encore chaud !" : care >= 0.99 ? "Pas une rayure !" : says, at: this.time };
    this.flash("done", last.item, last.to, last.to, 1.3), this.events.push(pace < PERFECT ? "perfect" : pace < QUICK ? "quick" : "done");
    this.drops = [];
    if (this.done < this.count.goal) return void (this.rest = REST);
    this.won = true, this.bonus = Math.round(this.clock) * 10, this.score += this.bonus, this.events.push("won");
  }
  /** 1: it is done; one more for time to spare, one for never being slow. */
  get stars(): number { return 1 + (this.clock >= aheadOf(this.level) ? 1 : 0) + (this.slow ? 0 : 1); }

  /** The drone brings one parcel of its own when there are several. */
  private flies(dt: number): void {
    const { drone: d } = this;
    if (!d) return;
    const to = d.drop ? d.full ? d.drop.to : d.drop.from : this.hero!, dx = to.x + (d.drop ? 0 : 1.2) - d.x, dy = to.y - d.y, far = Math.hypot(dx, dy), go = Math.min(far, DRONE * this.scale * dt);
    if (far > 0.05) d.x += dx / far * go, d.y += dy / far * go;
    d.z += (this.ground(d.x, d.y) + 3 - d.z) * (1 - Math.exp(-3 * dt));
    if (far > 0.1 || !d.drop) return;
    if (!d.full) return void (d.full = true);
    this.flash("moves", d.drop.item, d, d.drop.to, 0.3), this.brings(d.drop), d.drop = null, d.full = false;
  }
}
