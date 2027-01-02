/**
 * What each map of « Livraison chrono » puts in the way, or offers, on top of its twist; a new way to play on every map:
 * 1 a good way to follow, 2 puddles and dry planks, 3 hearths in a row for what is warm, 4 an order that is worth gold,
 * 5 steam jets on the streets, 6 posts to light again in the order they blink, 7 patrol lights. All is seen coming and
 * nothing ever closes a way. From a random stream of its own: the same seed lays the same things. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { FAR, fieldTo, tileAt } from "../beasts/field.ts";
import type { Drop, Round, Site } from "./round.ts";

export type Point = { x: number; y: number };
/** Of the puddles: how many, their largest size, seconds to spread and dry. */
const PUDDLES = { n: 7, r: 2.4, every: 9 };
/** Of the jets: how many, their size, seconds of one beat, those it blows, those it is announced before. */
export const JETS = { n: 4, r: 1.1, every: 3.6, blows: 0.9, warns: 1 };
/** Of the patrol lights: how many, their size, tiles a second, seconds they leave one alone after a catch. */
export const PATROLS = { n: 2, r: 1.2, speed: 2.2, rest: 8 };
/** Seconds each post blinks, and the dark after the last one. */
const BLINK = 0.55, DARK = 0.8;
/** Tiles off a dotted way or a plank that still are on it. */
const ON = 1.3;
/** What the good way gives: share of the carrying that must be on it, points, seconds. */
const TRAIL = { share: 0.7, points: 60, seconds: 2 };

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export class Hazards {
  /** 1: the good way of this delivery. 2: the dry planks. */
  trail: Point[] = [];
  planks: Point[] = [];
  puddles: (Point & { phase: number })[] = [];
  /** 3: the hearths, in their order, and how many are passed. */
  hearths: Point[] = [];
  lit = 0;
  /** 4: the places in the order that is worth gold, and how many are done in order; -1: missed. */
  order: Site[] = [];
  step = 0;
  /** Whose parcels they are, for who shows several at once. */
  tag: number | undefined;
  jets: (Point & { phase: number })[] = [];
  /** 6: the posts, in the order they blink; how many are lit, those tried for the next one. */
  posts: Site[] = [];
  relit = 0;
  tried = new Set<Site>();
  patrols: { way: Point[]; phase: number }[] = [];
  private readonly rng: () => number;
  private readonly kind: number;
  private on = 0;
  private carried = 0;
  private warmth = 0;
  private from = 0;
  private free = 0;
  private touched: Site | null = null;
  private hit = new Map<number, number>();
  private takes = false;

  constructor(private readonly round: Round) {
    this.kind = round.place.age, this.rng = subRng(round.made.seed, `haul ${this.kind} hazards`);
    if (this.kind === 2) this.puddles = this.spots(PUDDLES.n, 5, 3).map((p) => ({ ...p, phase: this.rng() * PUDDLES.every }));
    if (this.kind === 5) this.jets = this.spots(JETS.n, 7, 4).map((p, i) => ({ ...p, phase: i * JETS.every / JETS.n }));
    if (this.kind === 7) this.patrols = this.rounds(PATROLS.n);
  }

  /** Points of the streets that are walked between two places, far from all of them and from each other. */
  private spots(n: number, apart: number, clear: number): Point[] {
    const { sites } = this.round, all: Point[] = [];
    for (const a of sites) for (const b of sites) if (a !== b) all.push(...this.round.way(b, a));
    const free = all.filter((p) => sites.every((s) => dist(s, p) > clear)), out: Point[] = [];
    while (out.length < n && free.length) {
      const [p] = free.splice(Math.floor(this.rng() * free.length), 1);
      if (out.every((o) => dist(o, p) > apart)) out.push(p);
    }
    return out;
  }
  /** Ways a light goes to and fro: the longest ones between places, their ends left out. */
  private rounds(n: number): Hazards["patrols"] {
    const { sites } = this.round, out: Hazards["patrols"] = [];
    const pairs = sites.flatMap((a, i) => sites.slice(i + 1).map((b) => ({ a, b, key: this.rng() })));
    for (const { a, b } of pairs.sort((x, y) => x.key - y.key)) {
      const way = this.round.way(b, a).slice(6, -6);
      if (way.length > 14 && out.every((o) => o.way.every((p) => dist(p, way[way.length >> 1]) > 4))) out.push({ way, phase: this.rng() * 60 });
      if (out.length === n) break;
    }
    return out;
  }

  /** New parcels show up: what belongs to them is laid. */
  begins(drops: Drop[]): void {
    const { round: r } = this, [d] = drops;
    this.tag = d.tag, this.trail = [], this.planks = [], this.hearths = [], this.order = [], this.lit = this.step = 0;
    if (this.kind === 1) this.trail = r.way(d.to, d.from);
    if (this.kind === 2) {
      // the planks do not go straight: by another place, and another one each time
      const by = r.sites.filter((s) => s !== d.from && s !== d.to), via = by[Math.floor(this.rng() * by.length)];
      this.planks = via ? [...r.way(via, d.from), ...r.way(d.to, via)] : r.way(d.to, d.from);
    }
    const hot = drops.find((o) => o.warm > 0);
    if (this.kind === 3 && hot) {
      const way = r.way(hot.to, hot.from), n = way.length > 44 ? 3 : 2;
      this.hearths = Array.from({ length: n }, (_, i) => way[Math.floor(way.length * (i + 1) / (n + 1))]).filter(Boolean);
      // (it cools fast: just time enough to the next hearth)
      this.warmth = hot.warm / (this.hearths.length + 1) + 2.5;
      for (const o of drops) if (o.warm > 0) o.warm = this.warmth;
    }
    if (this.kind === 4 && drops.length > 1 && !r.choosing) {
      this.takes = new Set(drops.map((o) => o.from)).size > 1;
      const all = [...new Set(drops.map((o) => this.takes ? o.from : o.to))];
      if (all.length > 1) this.order = all.map((s) => ({ s, k: this.rng() })).sort((a, b) => a.k - b.k).map((o) => o.s).slice(0, 3);
    }
  }

  /** A parcel was taken or left there: does it keep to the order? True: the order is whole. */
  handled(act: "take" | "put", site: Site): boolean {
    if (this.step < 0 || act !== (this.takes ? "take" : "put") || !this.order.includes(site)) return false;
    const at = this.order.indexOf(site);
    // (done with a place: all its parcels of that order went through)
    if (at === this.step - 1) return false;
    if (at !== this.step) return this.step = -1, false;
    return ++this.step === this.order.length;
  }

  /** Whether that ground is mud (2): a puddle of the moment; a plank keeps one dry. */
  sizeOf = (p: { phase: number }): number => PUDDLES.r * this.round.scale * Math.max(0, Math.sin((this.round.time + p.phase) / PUDDLES.every * 2 * Math.PI));
  dry = (at: Point): boolean => this.planks.some((p) => dist(p, at) < ON * this.round.scale);
  wet = (at: Point): boolean => this.puddles.some((p) => dist(p, at) < this.sizeOf(p));

  /** 0 to 1 while it is announced, 2 while it blows, -1 at rest. */
  jet(j: { phase: number }): number {
    const t = (this.round.time + j.phase) % JETS.every, rest = JETS.every - JETS.blows - JETS.warns;
    return t < rest ? -1 : t < rest + JETS.warns ? (t - rest) / JETS.warns : 2;
  }
  /** Where a patrol light is now. */
  light({ way, phase }: Hazards["patrols"][number]): Point {
    const n = way.length - 1, u = ((this.round.time + phase) * PATROLS.speed * this.round.scale * 2) % (2 * n), i = u < n ? u : 2 * n - u, k = Math.floor(i), a = way[k], b = way[Math.min(n, k + 1)];
    return { x: a.x + (b.x - a.x) * (i - k), y: a.y + (b.y - a.y) * (i - k) };
  }

  /** 6: the current fails: posts about the breaker to light again. False: no room for them, the breaker will do. */
  fails(at: Site, hard: boolean): boolean {
    const { round: r } = this, g = r.grid, field = fieldTo(g, at.x, at.y), free: Point[] = [];
    for (const i of r.made.haul!.ways) {
      const p = { x: g.x + i % g.w + 0.5, y: g.y + Math.floor(i / g.w) + 0.5 }, far = dist(p, at);
      if (!g.solid[i] && field[tileAt(g, p.x, p.y)] < FAR && far > 3 && far < 11 && !r.hidden(p.x, p.y)) free.push(p);
    }
    const spots: Point[] = [];
    while (spots.length < (hard ? 4 : 3) && free.length) {
      const [p] = free.splice(Math.floor(this.rng() * free.length), 1);
      if (spots.every((o) => dist(o, p) > 3.5) && (!r.hero || dist(r.hero, p) > 2)) spots.push(p);
    }
    if (spots.length < 2) return false;
    this.posts = spots.map((p, i) => r.spot("power", `Poteau ${i + 1}`, p.x, p.y)), this.relit = 0, this.tried.clear(), this.from = r.time, this.touched = null;
    return true;
  }
  /** The post that blinks now, -1: the dark between two shows. */
  get blinks(): number {
    const n = this.posts.length, i = Math.floor((this.round.time - this.from) % (n * BLINK + DARK) / BLINK);
    return i < n ? i : -1;
  }
  /** The posts still to try for the next one. */
  get open(): Site[] { return this.posts.filter((p, i) => i >= this.relit && !this.tried.has(p)); }

  update(dt: number): void {
    const { round: r } = this, hero = r.hero!, loaded = hero.arms.length > 0;
    if (this.trail.length && loaded && hero.goes > 1) this.carried += dt, this.on += this.trail.some((p) => dist(p, hero) < ON * r.scale) ? dt : 0;
    const next = this.hearths[this.lit];
    if (next && dist(next, hero) < 1.8 * r.scale && hero.arms.some((d) => d.warm > 0)) {
      for (const d of r.drops) if (d.warm > 0) d.warm = this.warmth;
      this.lit++, r.pops("made", next);
    }
    // (a jammer puts the jets and the lights out)
    const jammed = r.held.jammer > 0;
    this.jets.forEach((j, i) => {
      const beat = Math.floor((r.time + j.phase) / JETS.every);
      if (!loaded || jammed || this.jet(j) !== 2 || dist(j, hero) > JETS.r * r.scale || this.hit.get(i) === beat) return;
      this.hit.set(i, beat), r.spill(hero), r.events.push("empty");
    });
    this.free -= dt;
    // (not on the doorsteps: there one is safe)
    if (loaded && !jammed && this.free <= 0 && !r.sites.some((s) => dist(s, hero) < 2 * r.scale) && this.patrols.some((p) => dist(this.light(p), hero) < PATROLS.r * r.scale)) {
      this.free = PATROLS.rest, r.takesBack();
    }
    if (this.posts.length) this.relights();
  }
  private relights(): void {
    const { round: r } = this, hero = r.hero!, at = this.posts.find((p, i) => i >= this.relit && dist(p, hero) < 1.2 * r.scale) ?? null;
    if (at === this.touched) return;
    this.touched = at;
    if (!at) return;
    if (at === this.posts[this.relit]) {
      this.relit++, this.tried.clear(), r.pops("made", at), r.events.push("take");
      if (this.relit === this.posts.length) this.posts = [], r.mends();
    } else this.tried.add(at), this.from = r.time, r.events.push("empty");
  }

  /** At the end of a delivery: what the good way gives. */
  reward(): { points: number; seconds: number } {
    const won = this.carried > 1 && this.on / this.carried >= TRAIL.share;
    this.on = this.carried = 0;
    return won ? { points: TRAIL.points, seconds: TRAIL.seconds } : { points: 0, seconds: 0 };
  }
}
