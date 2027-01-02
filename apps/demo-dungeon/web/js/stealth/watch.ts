/**
 * A mission: one takes what lies about a trading place and goes back out by its gate, past the animals that keep it. Where
 * they are, what they notice, what they do about it. The player walks here too: the scene only draws. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import type { Spot } from "../beasts/arena.ts";
import { FAR, type Field, fieldTo, middle, roomAbout, tileAt, wayLeft } from "../beasts/field.ts";
import type { Level } from "../beasts/hero.ts";
import type { Packed } from "../pack.ts";
import { BOOTS, type FindId, FINDS, holding } from "../shared/finds.ts";
import { type Grid, levelAt, open, SLIM, stroll, walk } from "../walk.ts";
import { COUNTS, DAY, type Guard, HARD, MORE, PACE, PEBBLE, POSTS, type Post, RAMP, SCENT, type Sense, SENSES, SNEAK, STEPS, DEEDS } from "./guards.ts";
import { route } from "./route.ts";
import { land, lasting, smoked, type Spell, type Tool } from "./tools.ts";
import { beam } from "./sight.ts";
import { act, between, EYE, far, HALF, WING } from "./keepers.ts";
import { type Light, lightOf, litAt } from "./light.ts";
import { cracks, deaf, hidden, patchesOf, sight, sparked, twist, type TwistId, type Twisting, twisting } from "./twists.ts";

export { SWEEP } from "./keepers.ts";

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
  /** Seconds it is still held in a net, sees nothing. */
  held: number;
  blind: number;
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
/** Something that helps, lying there; `got`: taken. */
export interface Lying extends Spot { id: FindId; z: number; got: boolean }
export interface Dart extends Spot {
  h: number;
  vx: number;
  vy: number;
  age: number;
  /** A net: it slows, and takes no life. */
  net?: boolean;
}
/** What was thrown, in the air, then where it landed. */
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
  /** Seconds it still goes slowly (a net), stands in a light (a look-out). */
  slow: number;
  marked: number;
}
export interface Asks {
  dx: number;
  dy: number;
  sneaks: boolean;
  throws: boolean;
  /** Who calls already moved the player: how strong its step was, and which way. */
  moved?: { strong: number; facing: number };
}
export type Kept = Pick<Packed, "seed" | "size" | "grid" | "start"> & { mission: NonNullable<Packed["mission"]>; built?: number };

/** Seconds nothing does after one is caught. */
export const SAFE = 2.4;
/** Seconds between the moment one is caught and the gate. */
const BACK = 0.9;
/** Tiles a look-out sees over its own post. */
const OUT = 0.75;
/** Tiles about the gate nobody keeps. */
const QUIET = 7;

export class Watch {
  readonly post: Post;
  readonly grid: Grid;
  readonly level: (typeof HARD)[Level];
  /** `scale`: 1, or THIRD_SCALE in 3D: the figures, their speeds, radii, reaches and what they see and hear are that much smaller. */
  /** Its place among the others. */
  readonly rank: number;
  /** How many one starts with. */
  readonly lives: number;
  keepers: Keeper[] = [];
  loot: Loot[] = [];
  lamps: Spot[] = [];
  light: Light;
  darts: Dart[] = [];
  finds: Lying[] = [];
  /** Seconds what was found still holds. */
  held = holding();
  pebble: Pebble | null = null;
  /** What the button throws, and what goes on where it landed. */
  readonly tool: Tool;
  spell: Spell | null = null;
  /** The tiles a thrown wall stops for now. */
  walled: number[] = [];
  /** What the twist of the place remembers (twists.ts). */
  twisting: Twisting;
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
  /** Something hides the player from all that see (smoke). */
  veiled = false;
  /** Seconds after a catch during which nobody notices the player, for who does not put it back at the gate. */
  grace = 0;
  private fields = new Map<number, Field>();
  /** The tiles the lines of the rounds go over. */
  private used = new Set<number>();
  private rng: () => number;

  /** `twist`: the rule of its own, that of the place if not said; null: none. `plan`: puts guards and things in place of the mission, which then is never won. */
  constructor(private made: Kept, level: Level = "normal", readonly night = true, readonly twist: TwistId | null = POSTS[made.mission.people].twist.id, private plan?: (w: Watch) => void, readonly scale = 1) {
    this.post = POSTS[made.mission.people], this.rank = Object.keys(POSTS).indexOf(made.mission.people), this.level = { ...HARD[level], sharp: HARD[level].sharp * RAMP.sharp(this.rank) }, this.lives = this.level.lives + MORE[made.size];
    this.tool = scale === 1 ? this.post.tool : { ...this.post.tool, radius: this.post.tool.radius * scale };
    this.grid = { ...made.grid, solid: made.grid.solid.slice() };
    this.rng = subRng(made.seed, `watch ${made.mission.people}`);
    if (plan) plan(this);
    else this.settle();
    this.light = lightOf(this.grid, this.lamps);
    this.twisting = twisting(made.seed, patchesOf(this, made.seed, made.mission.inside));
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
  reach = (k: Keeper): number => k.blind > 0 && k.sense.sees ? 0 : k.sense.reach * this.scale * (this.night || !k.sense.sees ? 1 : DAY) * sight(this, k.sense.sees);
  /** The height what it covers lies at: low, so that one sees whether one stands in it. */
  eye = (k: Keeper): number => k.z + EYE;
  /** How far it sees or feels that way. */
  beam = (k: Keeper, angle: number, reach = this.reach(k)): number => Math.min(beam(this.grid, k, this.eye(k), angle, reach, k.guard ? 0 : OUT), k.sense.sees ? smoked(this, k, angle) : Infinity);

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
      outs.push(p), shut(p), this.keeper(null, this.post.lookout, p, Math.round(Math.atan2(kept.y - p.y, kept.x - p.x) * 4 / Math.PI) * Math.PI / 4);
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
    // what helps, last, so that all above stays where it was: away from the gate and from what is taken
    for (const id of this.post.finds) {
      const p = best(inner.filter((i) => !grid.solid[i]), (q) => Math.min(apart(q, this.loot, 8), apart(q, this.finds, 8)) + this.rng() * 3);
      if (p) this.finds.push({ ...p, id, z: this.ground(p.x, p.y), got: false });
    }
  }
  /** A round: places some tiles from each other, past the things to take, and the ways between them, back to the first, at right angles. */
  round(home: Spot, from: number[], flies: boolean): Corner[] {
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
  openest(p: Spot): number[] {
    const ways = Array.from({ length: 4 }, (_, k) => {
      const a = k * Math.PI / 2;
      let d = 0.5;
      while (d < 7 && open(this.grid, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d)) d += 0.5;
      return { a, d };
    });
    return ways.sort((v, w) => w.d - v.d).slice(0, 3).map((v) => v.a).sort((v, w) => v - w);
  }
  keeper(guard: Guard | null, sense: Sense, p: Spot, look: number): Keeper {
    const k: Keeper = {
      guard, sense, x: p.x, y: p.y, z: this.ground(p.x, p.y), lift: guard?.gait === "fly" ? WING : 0, look, ahead: look, mood: "calm", clock: 0, heat: 0, spot: p, lost: 9,
      round: [{ ...p, stop: true }], at: 0, pause: 1, rail: true, turns: [look], turned: 0, asleep: false, held: 0, blind: 0, cool: 0, stuck: 0, goes: 0, emoji: "", said: 0,
    };
    this.keepers.push(k);
    return k;
  }

  /** The thrown wall goes up, or falls. */
  wall(up: boolean): void {
    for (const i of this.walled) this.grid.solid[i] = up ? 1 : 0;
    if (!up) this.walled = [];
    this.fields.clear();
  }

  /** Somebody comes in by the gate: all is as it was first. */
  enter(): void {
    const { start } = this.made;
    this.hero = { ...start, lives: this.lives, struck: 9, push: { x: 0, y: 0 }, sneaks: false, moves: false, lit: false, noise: 0, facing: Math.PI / 2, cool: 0, slow: 0, marked: 0 };
    this.wall(false);
    // the same each time: one learns their rounds
    this.time = 0, this.darts = [], this.pebble = this.spell = null, this.trail = [], this.spent = this.alarms = this.back = 0, this.won = false;
    for (const l of this.loot) l.got = 0;
    for (const f of this.finds) f.got = false;
    this.held = holding();
    this.twisting = twisting(this.made.seed, this.twisting.patches);
    for (const k of this.keepers) Object.assign(k, { x: k.round[0].x, y: k.round[0].y, clock: 0, turned: 0, z: this.ground(k.round[0].x, k.round[0].y), lift: k.guard?.gait === "fly" ? WING : 0, look: k.turns[0], ahead: k.turns[0], mood: "calm", heat: 0, lost: 9, at: 0, pause: 1, rail: true, asleep: false, held: 0, blind: 0, said: 0, stuck: 0, cool: 0 });
  }

  // ---- what is noticed

  /** How fast it gets sure of the player, a second; 0: it notices nothing. */
  notices(k: Keeper): number {
    return this.senses(k) * (this.held.coat > 0 ? 0.5 : 1);
  }
  private senses(k: Keeper): number {
    if (k.held > 0 || (this.grace && this.hero && this.hero.struck < this.grace)) return 0;
    const { hero } = this, { sense } = k;
    if (!hero || hero.lives <= 0 || this.back > 0) return 0;
    // (one who coughs in the pepper notices nothing)
    if (this.tool.id === "pepper" && this.spell && far(k, this.spell) < this.tool.radius) return 0;
    const d = far(k, hero), heard = d < hero.noise && !deaf(this, false) ? 1.3 : 0;
    // whoever bumps into it wakes it, unless it flies over
    if (d < 0.65 * this.scale && k.lift < 1) return 6;
    if (deaf(this, sense.sees)) return 0;
    if (k.asleep || (this.veiled && sense.sees) || hidden(this, sense.sees)) return heard;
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
  scent(k: Keeper): Spot & { when: number } | undefined {
    if (k.sense !== SENSES.nose || (k.mood === "curious" && k.clock < 1.6)) return;
    return this.trail.findLast((p) => far(p, k) < SCENT.near * this.scale && this.time - p.when > 0.8);
  }
  /** All that hear something there go and look, unless they are after the player. */
  hear(at: Spot, reach: number): void {
    for (const k of this.keepers) if (far(k, at) < reach * (k.sense === SENSES.ears ? 1.5 : 1) && k.mood !== "chase" && k.mood !== "rest") this.wonder(k, at);
  }
  wonder(k: Keeper, at: Spot): void {
    if (k.mood !== "curious") this.say(k, "❓");
    this.set(k, "curious"), k.spot = { x: at.x, y: at.y }, k.asleep = false, k.stuck = 0;
  }
  say(k: Keeper, emoji: string, seconds = 1.4): void {
    k.emoji = emoji, k.said = seconds;
  }
  set(k: Keeper, mood: Mood): void {
    if (k.mood !== mood) k.clock = 0;
    k.mood = mood;
    if (mood !== "calm") k.rail = false;
  }

  // ---- what they do

  fieldAt(p: Spot): Field {
    const i = tileAt(this.grid, p.x, p.y), had = this.fields.get(i) ?? fieldTo(this.grid, p.x, p.y);
    if (this.fields.size > 90) this.fields.clear();
    this.fields.set(i, had);
    return had;
  }
  catches(k: Keeper | null, hero: Intruder, way?: Spot): void {
    if (hero.struck < Math.max(SAFE, this.grace)) return;
    const a = way ? Math.atan2(way.y, way.x) : Math.atan2(hero.y - k!.y, hero.x - k!.x);
    hero.lives--, hero.struck = 0, hero.push = { x: Math.cos(a) * 9, y: Math.sin(a) * 9 };
    if (k) this.set(k, "rest");
    if (hero.lives > 0) this.back = BACK;
  }
  /** Caught: out before the gate, with what it took; all calm down. */
  private freed(hero: Intruder): void {
    this.wall(false);
    Object.assign(hero, this.made.start, { push: { x: 0, y: 0 }, facing: Math.PI / 2 });
    this.trail = [], this.darts = [], this.pebble = this.spell = null, hero.slow = hero.marked = 0;
    for (const k of this.keepers) this.set(k, "calm"), k.held = k.blind = 0, k.heat = 0, k.lost = 9, k.stuck = 0;
  }

  // ---- one step of all

  update(dt: number, asks: Asks | null): void {
    this.time += dt;
    const { hero, grid } = this;
    if (hero && asks && dt > 0) this.walks(hero, asks, dt);
    for (const k of this.keepers) {
      act(this, k, dt);
      if (!k.guard) continue;
      const high = levelAt(grid, k.x, k.y);
      if (high >= 0) k.z += (high * LEVEL_Z - k.z) * (1 - Math.exp(-14 * dt));
    }
    // two do not stand on each other
    for (const [i, a] of this.keepers.entries()) for (const b of this.keepers.slice(i + 1)) {
      const d = far(a, b);
      if (!a.guard || !b.guard || a.rail || b.rail || a.guard.gait === "fly" || b.guard.gait === "fly" || d > 0.55 * this.scale || d < 1e-3) continue;
      const dx = (a.x - b.x) / d * dt, dy = (a.y - b.y) / d * dt;
      Object.assign(a, walk(grid, a, dx, dy, HALF * this.scale)), Object.assign(b, walk(grid, b, -dx, -dy, HALF * this.scale));
    }
    this.darts = this.darts.filter((d) => {
      d.x += d.vx * dt, d.y += d.vy * dt, d.age += dt;
      if (hero && hero.lives > 0 && far(d, hero) < 0.42 * this.scale) {
        if (d.net) hero.slow = DEEDS.slowed;
        else this.catches(null, hero, { x: d.vx, y: d.vy });
        return false;
      }
      return d.age < 1.6 && open(grid, d.x, d.y) && this.ground(d.x, d.y) < d.h;
    });
  }
  private walks(hero: Intruder, { dx, dy, sneaks, throws, moved }: Asks, dt: number): void {
    hero.struck += dt, hero.cool -= dt, hero.slow -= dt, hero.marked -= dt;
    if (this.back > 0 && (this.back -= dt) <= 0) this.freed(hero);
    const { grid } = this, up = hero.lives > 0 && !this.won && this.back <= 0, strong = moved ? moved.strong : Math.min(1, Math.hypot(dx, dy)), pace = (up ? sneaks ? SNEAK : PACE : 0) * this.scale * (hero.slow > 0 ? DEEDS.slow : 1) * (this.held.boots > 0 ? BOOTS : 1), thrown = Math.max(0, 1 - hero.struck / 0.3);
    const to = moved ? hero : walk(grid, stroll(grid, hero, dx * pace * dt, dy * pace * dt), hero.push.x * thrown * dt, hero.push.y * thrown * dt, SLIM * this.scale);
    hero.x = to.x, hero.y = to.y, hero.sneaks = sneaks, hero.moves = up && strong > 0.05;
    hero.noise = hero.moves && this.held.felt <= 0 && (!sneaks || cracks(this, hero)) ? STEPS * this.scale * strong : 0;
    hero.lit = (this.night && litAt(this.light, hero.x, hero.y) > 0.35) || sparked(this, hero) || hero.marked > 0;
    if (strong > 0.05) hero.facing = moved ? moved.facing : Math.atan2(dy, dx);
    if (!up) return;
    this.spent += dt;
    const last = this.trail.at(-1);
    if (!last || far(last, hero) > 0.5) this.trail.push({ x: hero.x, y: hero.y, when: this.time });
    while (this.trail.length && this.time - this.trail[0].when > SCENT.stays) this.trail.shift();
    twist(this, dt);
    for (const id of ["boots", "felt", "coat"] as const) this.held[id] = Math.max(0, this.held[id] - dt);
    for (const f of this.finds) {
      if (f.got || far(f, hero) >= 0.95 * this.scale) continue;
      f.got = true, this.held[f.id] = FINDS[f.id].lasts;
      if (f.id === "chance") hero.lives++;
    }
    if (throws && hero.cool <= 0) {
      // over the walls, onto the farthest open ground before it
      let d = PEBBLE.throws * this.scale;
      const at = (n: number) => ({ x: hero.x + Math.cos(hero.facing) * n, y: hero.y + Math.sin(hero.facing) * n });
      // (a grapnel only holds where one could have walked)
      while (d > 1 && (!open(grid, at(d).x, at(d).y) || this.tool.id === "grapnel" && !this.reached(at(d)))) d -= 0.25;
      this.pebble = { from: { x: hero.x, y: hero.y }, to: at(d), z: this.ground(at(d).x, at(d).y), age: 0 }, hero.cool = this.tool.rest;
    }
    if (this.pebble) {
      const was = this.pebble.age;
      this.pebble.age += dt;
      if (was < PEBBLE.flies && this.pebble.age >= PEBBLE.flies) land(this, this.pebble.to, hero.facing);
      if (this.pebble.age > PEBBLE.flies + 0.7) this.pebble = null;
    }
    lasting(this, dt);
    for (const l of this.loot) if (l.got < 1) l.got = far(l, hero) < 0.95 * this.scale ? Math.min(1, l.got + dt / 0.6) : 0;
    if (!this.plan && this.loot.every((l) => l.got >= 1) && far(hero, this.made.start) < 1.6 * this.scale) this.won = true;
  }
  /** How the whole place is: the worst of all. */
  get mood(): "calm" | "curious" | "alarm" {
    return this.keepers.some((k) => k.mood === "chase" || k.mood === "rest") ? "alarm" : this.keepers.some((k) => k.mood !== "calm") ? "curious" : "calm";
  }
  /** Whether one comes from the gate to there. */
  reached = (p: Spot): boolean => wayLeft(this.grid, this.fieldAt(this.made.start), p.x, p.y) < Infinity;
}
