/**
 * A mission: one takes what lies about a trading place and goes back out by its gate, past the animals that keep it. Where
 * they are, what they notice, what they do about it. The player walks here too: the scene only draws. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/dungeonScene.ts";
import type { Spot } from "../beasts/arena.ts";
import { FAR, type Field, fieldTo, follow, middle, roomAbout, straight, tileAt, wayLeft } from "../beasts/field.ts";
import type { Level } from "../beasts/hero.ts";
import type { Packed } from "../pack.ts";
import { type Grid, levelAt, open, SLIM, stroll, walk } from "../walk.ts";
import { COUNTS, DAY, type Guard, HARD, MORE, PACE, PEBBLE, POSTS, type Post, RUN, SCENT, type Sense, SENSES, SLOW, SNEAK, STEPS, TURRET, RAMP, WARY } from "./guards.ts";
import { route } from "./route.ts";
import { beam } from "./sight.ts";
import { type Light, lightOf, litAt } from "./light.ts";

/** `calm`: on its round; `curious`: it goes and looks; `sniff`: along the scent; `chase`: it is sure; `search`: it lost the player; `rest`: it just caught it. */
export type Mood = "calm" | "curious" | "sniff" | "chase" | "search" | "rest";
/** A corner of a round; `stop`: it stands there a while and looks about. */
export type Corner = Spot & { stop: boolean };
export interface Keeper extends Spot {
  /** The animal, or null: a look-out. */
  guard: Guard | null;
  sense: Sense;
  z: number;
  /** Over the ground: one that flies. */
  lift: number;
  /** The way it looks, radians. */
  look: number;
  /** The way it looks first: a look-out turns about it. */
  ahead: number;
  mood: Mood;
  /** Seconds in this mood. */
  clock: number;
  /** How sure it is that somebody is there, 0 to 1. */
  heat: number;
  /** Where it goes and looks. */
  spot: Spot;
  /** Seconds since it last noticed the player. */
  lost: number;
  /** Its round, always the same, straight from a corner to the next; the one it goes to, seconds it stops there. */
  round: Corner[];
  at: number;
  pause: number;
  /** It is on the line of its round, and keeps to it. */
  rail: boolean;
  /** The ways it looks one after the other, when it stays on the spot; which one now. */
  turns: number[];
  turned: number;
  asleep: boolean;
  /** Seconds until it shoots again; it could not move for so many. */
  cool: number;
  stuck: number;
  /** Tiles a second just now. */
  goes: number;
  emoji: string;
  said: number;
}
export interface Loot extends Spot {
  z: number;
  /** How much of it is picked up; 1: taken. */
  got: number;
}
export interface Dart extends Spot {
  h: number;
  vx: number;
  vy: number;
  age: number;
}
/** A pebble in the air, then where it was heard. */
export interface Pebble {
  from: Spot;
  to: Spot;
  z: number;
  age: number;
}
export interface Intruder extends Spot {
  lives: number;
  /** Seconds since it was last caught, and what threw it then. */
  struck: number;
  push: Spot;
  sneaks: boolean;
  moves: boolean;
  /** By night, in the light of a lamp. */
  lit: boolean;
  /** Tiles it is heard from. */
  noise: number;
  facing: number;
  /** Seconds until it may throw again. */
  cool: number;
}
export interface Asks {
  dx: number;
  dy: number;
  sneaks: boolean;
  throws: boolean;
}
export type Kept = Pick<Packed, "seed" | "size" | "grid" | "start"> & { mission: NonNullable<Packed["mission"]>; built?: number };

/** From how sure on it goes and looks. */
const DOUBT = 0.4;
/** Half the width of an animal; tiles from which it catches the player; seconds nothing does after. */
const HALF = 0.24, GRAB = 0.7;
export const SAFE = 2.4;
/** Seconds between the moment one is caught and the gate. */
const BACK = 0.9;
/** Seconds without a sign of the player before it only searches, and it searches. */
const LOSES = 0.9, SEARCHES = 3.5;
/** Tiles from which the others hear one that calls. */
const CALL = 7;
/** How high one flies, and looks from. */
const WING = 1.7, EYE = 0.5;
/** Tiles a look-out sees over its own post. */
const OUT = 0.75;
/** How far a look-out turns its head to each side, radians. */
export const SWEEP = 1.15;
/** Tiles about the gate nobody keeps. */
const QUIET = 7;
const between = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);

export class Watch {
  readonly post: Post;
  readonly grid: Grid;
  readonly level: (typeof HARD)[Level];
  /** Its place among the others. */
  readonly rank: number;
  /** How many one starts with. */
  readonly lives: number;
  keepers: Keeper[] = [];
  loot: Loot[] = [];
  lamps: Spot[] = [];
  light: Light;
  darts: Dart[] = [];
  pebble: Pebble | null = null;
  /** Where the player was, the newest last. */
  trail: (Spot & { when: number })[] = [];
  hero: Intruder | null = null;
  time = 0;
  /** Seconds since it came in; how often it was found out. */
  spent = 0;
  alarms = 0;
  /** Seconds until one who was caught is put back before the gate. */
  back = 0;
  won = false;
  private fields = new Map<number, Field>();
  /** The tiles the lines of the rounds go over. */
  private used = new Set<number>();
  private rng: () => number;

  constructor(private made: Kept, level: Level = "normal", readonly night = true) {
    this.post = POSTS[made.mission.people], this.rank = Object.keys(POSTS).indexOf(made.mission.people), this.level = { ...HARD[level], sharp: HARD[level].sharp * RAMP.sharp(this.rank) }, this.lives = this.level.lives + MORE[made.size];
    this.grid = { ...made.grid, solid: made.grid.solid.slice() };
    this.rng = subRng(made.seed, `watch ${made.mission.people}`);
    this.settle();
    this.light = lightOf(this.grid, this.lamps);
  }

  /** Where one comes in, and goes out. */
  get way(): Spot {
    return this.made.start;
  }
  get dead(): boolean {
    return !!this.hero && this.hero.lives <= 0;
  }
  ground = (x: number, y: number): number => Math.max(0, levelAt(this.grid, x, y)) * LEVEL_Z;
  /** The share of the things that is taken. */
  get taken(): number {
    return this.loot.filter((l) => l.got >= 1).length / Math.max(1, this.loot.length);
  }
  /** What it covers now: farther by day; nothing asleep. */
  reach = (k: Keeper): number => k.sense.reach * (this.night || !k.sense.sees ? 1 : DAY);
  /** The height what it covers lies at: low, so that one sees whether one stands in it. */
  eye = (k: Keeper): number => k.z + EYE;
  /** How far it sees or feels that way. */
  beam = (k: Keeper, angle: number, reach = this.reach(k)): number => beam(this.grid, k, this.eye(k), angle, reach, k.guard ? 0 : OUT);

  // ---- who is where

  private settle(): void {
    const { grid, made: { start, mission, size } } = this, n = COUNTS[size], way = fieldTo(grid, start.x, start.y), room = roomAbout(grid, 4);
    const free = mission.inside.filter((i) => !grid.solid[i] && way[i] < FAR), at = (i: number) => middle(grid, i);
    const best = (from: number[], value: (p: Spot, i: number) => number): Spot | null => {
      let found: Spot | null = null, most = -Infinity;
      for (const i of from) {
        const p = at(i), v = value(p, i);
        if (v > most) most = v, found = p;
      }
      return found;
    };
    const apart = (p: Spot, l: readonly Spot[], cap: number) => Math.min(cap, ...l.map((q) => far(p, q)));
    // what is to be taken: all about the place, as far as can be from each other and from the gate
    for (let k = 0; k < n.loot; k++) {
      const p = best(free, (q) => Math.min(far(q, start) * 0.8, apart(q, this.loot, 99)) + this.rng() * 2);
      if (p) this.loot.push({ ...p, z: this.ground(p.x, p.y), got: 0 });
    }
    const inner = free.filter((i) => far(at(i), start) > QUIET), wide = inner.filter((i) => room[i] >= 1 && apart(at(i), this.loot, 9) >= 2);
    const shut = (p: Spot) => (grid.solid[tileAt(grid, p.x, p.y)] = 1, wide.splice(0, wide.length, ...wide.filter((i) => far(at(i), p) > 1.5)));
    // a look-out sees a thing to take, from a few tiles; one walks round it, and round a lamp
    const outs: Spot[] = [];
    for (let k = 0; k < n.turrets; k++) {
      const kept = this.loot[(k * 2 + 1) % this.loot.length], p = best(wide, (q) => {
        const d = far(q, kept);
        return (beam(grid, q, this.ground(q.x, q.y) + EYE, Math.atan2(kept.y - q.y, kept.x - q.x), d) >= d - 0.05 ? 8 : 0) - Math.abs(d - 4) + apart(q, outs, 8);
      });
      if (!p) break;
      outs.push(p), shut(p), this.keeper(null, TURRET, p, Math.round(Math.atan2(kept.y - p.y, kept.x - p.x) * 4 / Math.PI) * Math.PI / 4);
    }
    if (this.night) for (let k = 0; k < n.lamps; k++) {
      const p = best(wide, (q) => apart(q, this.lamps, 9) + this.rng() * 2);
      if (!p) break;
      this.lamps.push(p), shut(p);
    }
    // (their rounds keep off the gate, where one comes in)
    for (const i of free) if (far(at(i), start) < QUIET + 1) this.used.add(i);
    // the animals, spread over the place, each kind in turn; those that stay on the spot near a thing to take
    const posts: Spot[] = [], open = inner.filter((i) => !grid.solid[i]), from = open.length ? open : free;
    for (let k = 0; k < n.guards + RAMP.guards[this.rank]; k++) {
      const guard = this.post.guards[k % 3], still = guard.gait === "stand" || guard.gait === "doze";
      const p = best(from, (q) => apart(q, posts, 9) + this.rng() * 3 - (still ? Math.abs(apart(q, this.loot, 9) - 2.5) : 0));
      if (!p) break;
      posts.push(p);
      const keeper = this.keeper(guard, SENSES[guard.sense], p, this.openest(p)[0]);
      if (still) keeper.turns = this.openest(p);
      else keeper.round = this.round(p, from, guard.gait === "fly");
    }
  }
  /** A round: places some tiles from each other, past the things to take, and the ways between them, back to the first, at right angles. */
  private round(home: Spot, from: number[], flies: boolean): Corner[] {
    const round = [home], n = 3;
    for (let k = 1; k < n; k++) {
      let best = home, most = -Infinity;
      for (let i = 0; i < 24; i++) {
        const p = middle(this.grid, from[Math.floor(this.rng() * from.length)]), d = far(p, round[k - 1]);
        const v = -Math.abs(d - 6) + Math.min(5, ...round.map((q) => far(p, q))) - Math.min(4, ...this.loot.map((l) => far(p, l))) * 0.7;
        if (v > most && far(p, this.made.start) > QUIET) most = v, best = p;
      }
      if (best !== home) round.push(best);
    }
    const tiles = new Set<number>(), out: Corner[] = [];
    round.forEach((p, k) => {
      out.push({ ...p, stop: true });
      const to = round[(k + 1) % round.length];
      // one that flies: one turn
      if (flies) return void (p.x !== to.x && p.y !== to.y && out.push(k % 2 ? { x: p.x, y: to.y, stop: false } : { x: to.x, y: p.y, stop: false }));
      const way = route(this.grid, p, to, HALF, new Set([...tiles, ...this.used]));
      way.forEach((i, n) => {
        tiles.add(i);
        if (n && n < way.length - 1 && way[n + 1] - i !== i - way[n - 1]) out.push({ ...middle(this.grid, i), stop: false });
      });
    });
    for (const i of tiles) this.used.add(i);
    return out;
  }
  /** The three ways one sees the farthest from there, in turn. */
  private openest(p: Spot): number[] {
    const ways = Array.from({ length: 4 }, (_, k) => {
      const a = k * Math.PI / 2;
      let d = 0.5;
      while (d < 7 && open(this.grid, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d)) d += 0.5;
      return { a, d };
    });
    return ways.sort((v, w) => w.d - v.d).slice(0, 3).map((v) => v.a).sort((v, w) => v - w);
  }
  private keeper(guard: Guard | null, sense: Sense, p: Spot, look: number): Keeper {
    const k: Keeper = {
      guard, sense, x: p.x, y: p.y, z: this.ground(p.x, p.y), lift: guard?.gait === "fly" ? WING : 0, look, ahead: look, mood: "calm", clock: 0, heat: 0, spot: p, lost: 9,
      round: [{ ...p, stop: true }], at: 0, pause: 1, rail: true, turns: [look], turned: 0, asleep: false, cool: 0, stuck: 0, goes: 0, emoji: "", said: 0,
    };
    this.keepers.push(k);
    return k;
  }

  /** Somebody comes in by the gate: all is as it was first. */
  enter(): void {
    const { start } = this.made;
    this.hero = { ...start, lives: this.lives, struck: 9, push: { x: 0, y: 0 }, sneaks: false, moves: false, lit: false, noise: 0, facing: Math.PI / 2, cool: 0 };
    // the same each time: one learns their rounds
    this.time = 0, this.darts = [], this.pebble = null, this.trail = [], this.spent = this.alarms = this.back = 0, this.won = false;
    for (const l of this.loot) l.got = 0;
    for (const k of this.keepers) Object.assign(k, { x: k.round[0].x, y: k.round[0].y, clock: 0, turned: 0, z: this.ground(k.round[0].x, k.round[0].y), lift: k.guard?.gait === "fly" ? WING : 0, look: k.turns[0], ahead: k.turns[0], mood: "calm", heat: 0, lost: 9, at: 0, pause: 1, rail: true, asleep: false, said: 0, stuck: 0, cool: 0 });
  }

  // ---- what is noticed

  /** How fast it gets sure of the player, a second; 0: it notices nothing. */
  notices(k: Keeper): number {
    const { hero } = this, { sense } = k;
    if (!hero || hero.lives <= 0 || this.back > 0) return 0;
    const d = far(k, hero), heard = d < hero.noise ? 1.3 : 0;
    // whoever bumps into it wakes it, unless it flies over
    if (d < 0.65 && k.lift < 1) return 6;
    if (k.asleep) return heard;
    const reach = this.reach(k);
    if (d > reach) return heard;
    const way = Math.atan2(hero.y - k.y, hero.x - k.x);
    if (this.beam(k, way, d) < d - 0.05) return heard;
    if (!sense.sees) {
      const felt = sense === SENSES.ears ? hero.noise > 0 ? 2 : 0 : !hero.moves ? 0 : hero.sneaks ? 0.55 : 2.2;
      return Math.max(heard, felt * (1.2 - 0.6 * d / reach));
    }
    if (Math.abs(between(way, k.look)) > sense.open / 2) return heard;
    if (d <= reach * sense.near) return 3.4 - 1.4 * d / (reach * sense.near);
    // far: only one who stands up, or is in the light
    return Math.max(heard, hero.lit ? 1.7 : hero.sneaks ? 0 : this.night ? 0.8 : 1.3);
  }
  /** The newest scent near it. */
  private scent(k: Keeper): Spot & { when: number } | undefined {
    if (k.sense !== SENSES.nose || (k.mood === "curious" && k.clock < 1.6)) return;
    return this.trail.findLast((p) => far(p, k) < SCENT.near && this.time - p.when > 0.8);
  }
  /** All that hear something there go and look, unless they are after the player. */
  private hear(at: Spot, reach: number): void {
    for (const k of this.keepers) if (far(k, at) < reach * (k.sense === SENSES.ears ? 1.5 : 1) && k.mood !== "chase" && k.mood !== "rest") this.wonder(k, at);
  }
  private wonder(k: Keeper, at: Spot): void {
    if (k.mood !== "curious") this.say(k, "❓");
    this.set(k, "curious"), k.spot = { x: at.x, y: at.y }, k.asleep = false, k.stuck = 0;
  }
  private say(k: Keeper, emoji: string, seconds = 1.4): void {
    k.emoji = emoji, k.said = seconds;
  }
  private set(k: Keeper, mood: Mood): void {
    if (k.mood !== mood) k.clock = 0;
    k.mood = mood;
    if (mood !== "calm") k.rail = false;
  }

  // ---- what they do

  private turn(k: Keeper, to: number, dt: number, fast: number): void {
    const off = between(to, k.look);
    k.look += Math.sign(off) * Math.min(Math.abs(off), fast * dt);
  }
  private fieldAt(p: Spot): Field {
    const i = tileAt(this.grid, p.x, p.y), had = this.fields.get(i) ?? fieldTo(this.grid, p.x, p.y);
    if (this.fields.size > 90) this.fields.clear();
    this.fields.set(i, had);
    return had;
  }
  /** One step toward a place; true: it is there, or comes no nearer. */
  private go(k: Keeper, to: Spot, pace: number, dt: number): boolean {
    const speed = pace * SLOW * (k.mood === "calm" ? 1 + WARY.pace * this.taken : 1);
    const d = far(k, to);
    if (!k.guard || d < 0.12) return true;
    const flies = k.guard.gait === "fly";
    const next = flies || k.rail || k.stuck < 0.15 && straight(this.grid, k, to, HALF).whole ? to : follow(this.grid, this.fieldAt(to), k.x, k.y);
    if (!next) return true;
    const a = Math.atan2(next.y - k.y, next.x - k.x), off = Math.abs(between(a, k.look));
    this.turn(k, a, dt, k.mood === "calm" ? 3.5 : 9);
    // it turns about before it goes
    const long = Math.min(far(k, next), speed * dt * (off > 1.2 ? 0.15 : 1)), free = flies || k.rail, dx = Math.cos(a) * long, dy = Math.sin(a) * long;
    const there = free ? { x: k.x + dx, y: k.y + dy } : walk(this.grid, k, dx, dy, HALF), done = far(k, there);
    k.x = there.x, k.y = there.y, k.goes = done / dt;
    k.stuck = done < speed * dt * 0.1 ? k.stuck + dt : 0;
    return k.stuck > 1.2;
  }
  private glance(k: Keeper, dt: number, wide: number): void {
    this.turn(k, k.ahead + Math.sin(k.clock * 1.9) * wide, dt, 2.6);
  }

  private act(k: Keeper, dt: number): void {
    const { hero } = this, run = RUN * this.level.run * (k.guard?.gait === "fly" ? 0.85 : 1);
    k.clock += dt, k.said -= dt, k.cool -= dt, k.lost += dt, k.goes = 0;
    const sure = this.notices(k) * this.level.sharp * (1 + WARY.sharp * this.taken), prey = hero && hero.lives > 0 && !this.won && this.back <= 0 ? hero : null;
    if (sure > 0 && prey) k.lost = 0, k.heat = Math.min(1, k.heat + sure * dt);
    else k.heat = Math.max(k.mood === "chase" ? 1 : 0, k.heat - 0.22 * dt);
    if (k.heat >= 1 && prey && !["chase", "rest"].includes(k.mood)) {
      this.alarms += this.keepers.some((o) => o.mood === "chase") ? 0 : 1;
      this.set(k, "chase"), k.asleep = false, k.spot = { x: prey.x, y: prey.y }, this.say(k, "❗");
      for (const o of this.keepers) if (o !== k && o.guard && far(o, k) < CALL && o.mood === "calm") this.wonder(o, prey);
    } else if (k.lost === 0 && k.heat > DOUBT && prey && !["chase", "rest"].includes(k.mood)) this.wonder(k, prey);

    if (k.mood === "calm" || k.mood === "curious") {
      const smell = prey && this.scent(k);
      if (smell) this.set(k, "sniff"), k.spot = smell, this.say(k, "👃");
    }
    switch (k.mood) {
      case "calm":
        return this.keep(k, dt);
      case "curious":
        // it looks there first, then goes
        if (k.clock < 0.5 || !k.guard) this.turn(k, Math.atan2(k.spot.y - k.y, k.spot.x - k.x), dt, 4), k.ahead = k.guard ? k.look : k.ahead;
        else if (!this.go(k, k.spot, 1.9, dt)) k.clock = 0.6, k.ahead = k.look;
        else this.glance(k, dt, 1.1);
        if (k.clock > 3.4) this.set(k, "calm"), k.pause = 0;
        return;
      case "sniff": {
        // from one place the player was at to the next
        if (far(k, k.spot) < 0.5) {
          const next = this.trail.find((p) => p.when > (k.spot as { when?: number }).when!);
          if (!next) return this.wonder(k, k.spot);
          k.spot = next;
        }
        if (this.time - ((k.spot as { when?: number }).when ?? 0) > SCENT.stays || this.go(k, k.spot, 2.5, dt)) this.wonder(k, k.spot);
        return;
      }
      case "chase":
        if (!prey) return;
        if (k.lost < LOSES) k.spot = { x: prey.x, y: prey.y };
        if (!k.guard) {
          this.turn(k, Math.atan2(k.spot.y - k.y, k.spot.x - k.x), dt, 2.2);
          if (k.lost < 0.2 && k.cool <= 0 && k.clock > 0.5) k.cool = 1.1, this.darts.push({ x: k.x + Math.cos(k.look) * 0.8, y: k.y + Math.sin(k.look) * 0.8, h: k.z + 0.9, vx: Math.cos(k.look) * 7.5, vy: Math.sin(k.look) * 7.5, age: 0 });
          if (k.lost > LOSES + 1) this.set(k, "calm"), k.heat = 0.3;
          return;
        }
        if (k.guard.gait === "fly") k.lift += ((far(k, prey) < 2.2 ? 0.25 : WING) - k.lift) * Math.min(1, dt * 4);
        if (this.go(k, k.spot, run, dt) && k.lost >= LOSES || k.lost > 6) this.set(k, "search"), k.ahead = k.look, this.say(k, "❓");
        if (far(k, prey) < GRAB && k.lift < 0.8 && Math.abs(k.z - this.ground(prey.x, prey.y)) < 0.7) this.catches(k, prey);
        return;
      case "search":
        this.glance(k, dt, 1.6);
        if (k.clock > SEARCHES) this.set(k, "calm"), k.heat = 0.3, k.pause = 0;
        return;
      case "rest":
        if (k.clock > 2) this.set(k, k.lost < LOSES ? "chase" : "search"), k.ahead = k.look;
    }
  }
  /** Its round, while nothing is the matter. */
  private keep(k: Keeper, dt: number): void {
    const { guard } = k;
    if (guard?.gait === "fly") k.lift += (WING - k.lift) * Math.min(1, dt * 2);
    if (!guard) return this.turn(k, k.ahead + Math.sin(k.clock * 0.55) * SWEEP, dt, 1.4);
    const to = k.round[k.at], still = k.round.length === 1;
    if (still && far(k, to) > 0.3 && !this.go(k, to, guard.speed, dt)) return;
    if (still) k.ahead = k.turns[k.turned];
    if (guard.gait === "doze") {
      // asleep, then awake, looking another way each time
      const sleeps = this.time % 9 < 5;
      if (sleeps !== k.asleep) k.asleep = sleeps, k.clock = 0, sleeps || this.next(k);
      if (sleeps) k.emoji = "💤", k.said = 0.3;
      else this.glance(k, dt, 0.7);
      return;
    }
    if (k.pause > 0) {
      k.pause -= dt, this.glance(k, dt, still ? 0.25 : 0.8);
      if (k.pause <= 0 && still) this.next(k), k.pause = 2.6;
      return;
    }
    if (still) k.pause = 2.6;
    else if (this.go(k, to, guard.speed, dt)) {
      // from its corner exactly along its line
      if (far(k, to) < 0.2) k.x = to.x, k.y = to.y, k.rail = true;
      if (to.stop) k.pause = 1.7 / (1 + WARY.pace * this.taken), k.clock = 0, k.ahead = k.look;
      k.stuck = 0, k.at = (k.at + 1) % k.round.length;
    }
  }
  private next(k: Keeper): void {
    k.turned = (k.turned + 1) % k.turns.length, k.ahead = k.turns[k.turned];
  }
  private catches(k: Keeper | null, hero: Intruder, way?: Spot): void {
    if (hero.struck < SAFE) return;
    const a = way ? Math.atan2(way.y, way.x) : Math.atan2(hero.y - k!.y, hero.x - k!.x);
    hero.lives--, hero.struck = 0, hero.push = { x: Math.cos(a) * 9, y: Math.sin(a) * 9 };
    if (k) this.set(k, "rest");
    if (hero.lives > 0) this.back = BACK;
  }
  /** Caught: out before the gate, with what it took; all calm down. */
  private freed(hero: Intruder): void {
    Object.assign(hero, this.made.start, { push: { x: 0, y: 0 }, facing: Math.PI / 2 });
    this.trail = [], this.darts = [], this.pebble = null;
    for (const k of this.keepers) this.set(k, "calm"), k.heat = 0, k.lost = 9, k.stuck = 0;
  }

  // ---- one step of all

  update(dt: number, asks: Asks | null): void {
    this.time += dt;
    const { hero, grid } = this;
    if (hero && asks && dt > 0) this.walks(hero, asks, dt);
    for (const k of this.keepers) {
      this.act(k, dt);
      if (!k.guard) continue;
      const high = levelAt(grid, k.x, k.y);
      if (high >= 0) k.z += (high * LEVEL_Z - k.z) * (1 - Math.exp(-14 * dt));
    }
    // two do not stand on each other
    for (const [i, a] of this.keepers.entries()) for (const b of this.keepers.slice(i + 1)) {
      const d = far(a, b);
      if (!a.guard || !b.guard || a.rail || b.rail || a.guard.gait === "fly" || b.guard.gait === "fly" || d > 0.55 || d < 1e-3) continue;
      const dx = (a.x - b.x) / d * dt, dy = (a.y - b.y) / d * dt;
      Object.assign(a, walk(grid, a, dx, dy, HALF)), Object.assign(b, walk(grid, b, -dx, -dy, HALF));
    }
    this.darts = this.darts.filter((d) => {
      d.x += d.vx * dt, d.y += d.vy * dt, d.age += dt;
      if (hero && hero.lives > 0 && far(d, hero) < 0.42) return this.catches(null, hero, { x: d.vx, y: d.vy }), false;
      return d.age < 1.6 && open(grid, d.x, d.y) && this.ground(d.x, d.y) < d.h;
    });
  }
  private walks(hero: Intruder, { dx, dy, sneaks, throws }: Asks, dt: number): void {
    hero.struck += dt, hero.cool -= dt;
    if (this.back > 0 && (this.back -= dt) <= 0) this.freed(hero);
    const { grid } = this, up = hero.lives > 0 && !this.won && this.back <= 0, strong = Math.min(1, Math.hypot(dx, dy)), pace = up ? sneaks ? SNEAK : PACE : 0, thrown = Math.max(0, 1 - hero.struck / 0.3);
    const to = walk(grid, stroll(grid, hero, dx * pace * dt, dy * pace * dt), hero.push.x * thrown * dt, hero.push.y * thrown * dt, SLIM);
    hero.x = to.x, hero.y = to.y, hero.sneaks = sneaks, hero.moves = up && strong > 0.05;
    hero.noise = hero.moves && !sneaks ? STEPS * strong : 0;
    hero.lit = this.night && litAt(this.light, hero.x, hero.y) > 0.35;
    if (strong > 0.05) hero.facing = Math.atan2(dy, dx);
    if (!up) return;
    this.spent += dt;
    const last = this.trail.at(-1);
    if (!last || far(last, hero) > 0.5) this.trail.push({ x: hero.x, y: hero.y, when: this.time });
    while (this.trail.length && this.time - this.trail[0].when > SCENT.stays) this.trail.shift();
    if (throws && hero.cool <= 0) {
      // over the walls, onto the farthest open ground before it
      let d = PEBBLE.throws;
      const at = (n: number) => ({ x: hero.x + Math.cos(hero.facing) * n, y: hero.y + Math.sin(hero.facing) * n });
      while (d > 1 && !open(grid, at(d).x, at(d).y)) d -= 0.25;
      this.pebble = { from: { x: hero.x, y: hero.y }, to: at(d), z: this.ground(at(d).x, at(d).y), age: 0 }, hero.cool = PEBBLE.rest;
    }
    if (this.pebble) {
      const was = this.pebble.age;
      this.pebble.age += dt;
      if (was < PEBBLE.flies && this.pebble.age >= PEBBLE.flies) this.hear(this.pebble.to, PEBBLE.heard);
      if (this.pebble.age > PEBBLE.flies + 0.7) this.pebble = null;
    }
    for (const l of this.loot) if (l.got < 1) l.got = far(l, hero) < 0.95 ? Math.min(1, l.got + dt / 0.6) : 0;
    if (this.loot.every((l) => l.got >= 1) && far(hero, this.made.start) < 1.6) this.won = true;
  }
  /** How the whole place is: the worst of all. */
  get mood(): "calm" | "curious" | "alarm" {
    return this.keepers.some((k) => k.mood === "chase" || k.mood === "rest") ? "alarm" : this.keepers.some((k) => k.mood !== "calm") ? "curious" : "calm";
  }
  /** Whether one comes from the gate to there. */
  reached = (p: Spot): boolean => wayLeft(this.grid, this.fieldAt(this.made.start), p.x, p.y) < Infinity;
}
