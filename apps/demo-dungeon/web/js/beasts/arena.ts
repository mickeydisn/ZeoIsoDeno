/**
 * The beasts of a dungeon at play: where they stand, what they throw, what they raise from the ground, and the blows the
 * player takes. What each decides is in minds.ts; nothing is drawn here. Pure but for its own clock.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/dungeonScene.ts";
import { type Boost, BOOSTS } from "@iso-engine/generator/voxelBuilding/dungeonDressing.ts";
import { type Packed, RISE, SPREAD } from "../pack.ts";
import { type Grid, HALF, levelAt, open, walk } from "../walk.ts";
import { FOLK, type Folk, GROUPS, type Kind, type Role } from "./catalog.ts";
import { FAR, type Field, fieldTo, middle, roomAbout, sees, tileAt, wayLeft } from "./field.ts";
import { BACK, Hero, HERO_LIFE, type Level, LEVELS, LIFE, STRONGER, TAKE, type Weapon, WEAPONS } from "./hero.ts";
import { think } from "./minds.ts";

export interface Spot {
  x: number;
  y: number;
}
export interface Beast extends Spot {
  id: number;
  role: Role;
  kind: Kind;
  /** The beasts it came with. */
  group: number;
  home: Spot;
  /** The height of its feet over 0, and over the ground when it leaps. */
  z: number;
  lift: number;
  /** Where it looks, radians from x. */
  heading: number;
  half: number;
  /** What it is doing, for how long, and how long until it may strike again. */
  state: string;
  clock: number;
  cool: number;
  /** The animation, and where in its four frames. */
  pose: { name: string; at: number };
  emoji: string;
  /** Seconds the emoji still shows. */
  said: number;
  /** Where it is going or striking, and where from. */
  aim: Spot;
  from: Spot;
  /** Seconds the player has been out of its reach. */
  lost: number;
  /** A boss: 1 or 2, how long the fight lasts, how many blows since its last breath. */
  phase: number;
  fight: number;
  blows: number;
  /** When it appears, on the clock of the dungeon. */
  born: number;
  /** Of the move it makes (moves.ts): its part, its animation, the way it turns, whether a blow does not stop it; the last one made. */
  step: number;
  anim: string;
  spin: number;
  firm: boolean;
  last: string;
  /** Seconds it is stunned for, it is slowed for. */
  daze: number;
  slow: number;
  /** It fell once already, and was raised. */
  risen: boolean;
  /** What it has left of its life, out of `whole`; seconds since it was last struck. */
  life: number;
  whole: number;
  struck: number;
  /** The way that blow pushed it, radians. */
  knock: number;
  /** To the player: straight, and by the way there. */
  near: number;
  way: number;
}
/** Something thrown: it flies straight until it meets the player, a wall or the ground. */
export interface Shot extends Spot {
  h: number;
  vx: number;
  vy: number;
  vh: number;
  size: number;
  age: number;
  harm: number;
  /** What pulls it down; more than 0: it is lobbed, over all, and does no harm itself. */
  fall: number;
  /** Thrown by the player, at the beasts: with what, whom it met, whether it is on its way back; a bomb: its harm. */
  mine: { held: Weapon; met: Set<number>; back: boolean; harm?: number } | null;
}
/** A piece of ground that is marked, then rises: the same rise as the buildings when the dungeon appears. */
export interface Zone {
  cells: { x: number; y: number; z: number; when: number; tall: number }[];
  age: number;
  /** Seconds it is marked before it rises, and until all of it has sunk again. */
  delay: number;
  end: number;
  /** Seconds each piece stays up; more than STAY: bad ground, it hurts all that time. */
  stay: number;
  /** How hard it throws the player, and what it takes from its life; null: only a mark. */
  hurts: Hurts | null;
  from: Spot;
  /** The beast that raised it, or -1: the player, and with what. */
  by: number;
  held: Weapon;
}
export type Hurts = readonly [power: number, harm: number];
/** A boost in its court; `away`: seconds before it is back, then less than 0: since it is. */
export interface Gift extends Spot {
  boost: Boost;
  z: number;
  away: number;
}
/** A cube of dust or light. */
export interface Bit extends Spot {
  h: number;
  vx: number;
  vy: number;
  vh: number;
  age: number;
  life: number;
  size: number;
  light: boolean;
  /** Its colour, or that of the dungeon. */
  tint?: string;
}
/** A blow that landed: where, what it took, on whom. */
export interface Hit extends Spot {
  h: number;
  harm: number;
  age: number;
  on: "hero" | "boss" | "beast";
}
export interface Prey extends Spot {
  z: number;
  /** Tiles a second. */
  vx: number;
  vy: number;
}
export type Shape = (dx: number, dy: number) => boolean;
export const cone = (a: number, r: number, open: number): Shape => (x, y) => {
  const off = Math.atan2(y, x) - a;
  return x * x + y * y <= r * r && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < open / 2;
};

export const lane = (a: number, long: number, wide: number): Shape => (x, y) => {
  const u = x * Math.cos(a) + y * Math.sin(a), v = y * Math.cos(a) - x * Math.sin(a);
  return u > 0.4 && u < long && Math.abs(v) < wide / 2;
};

/** The angle between two ways. */
const gap = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** It can be touched: it lives, and is not under the ground. */
const there = (b: Beast): boolean => b.life > 0 && b.lift > -0.5;
const SHIELD = 0.1, GRAVITY = 14;

/** The colour of the blood of the player, and of a blow on a beast. */
export const RED = "#ff3b3b", SPARK = "#fff1b8";
/** Seconds a blow is still told of, and a boost is there before it can be taken: one sees it come. */
export const TOLD = 0.8, COMING = 0.35;
/** Seconds nothing touches the player after a blow. */
const SAFE = 1;
/** Seconds the ground stays up once risen. */
export const STAY = 0.55;
/** Seconds between two throws of the field while the player moves. */
const REFRESH = 0.1;
const HALVES: Record<Role, number> = { hunter: 0.3, brute: 0.38, caster: 0.3, boss: 0.45 };
/** The room each takes from the others. */
const WIDTH: Record<Role, number> = { hunter: 0.45, brute: 0.6, caster: 0.45, boss: 0.95 };

export class Arena {
  readonly folk: Folk;
  readonly grid: Grid;
  beasts: Beast[] = [];
  shots: Shot[] = [];
  zones: Zone[] = [];
  bits: Bit[] = [];
  gifts: Gift[] = [];
  hits: Hit[] = [];
  hero = new Hero();
  /** All fell, the boss too. */
  won = false;
  time = 0;
  prey: Prey | null = null;
  /** The next leap each group is allowed. */
  readonly turns = new Map<number, number>();
  /** What draws the player this moment, tiles a second, for who moves it. */
  readonly pull = { x: 0, y: 0 };
  /** The blow the player just took, for who moves it. */
  private blow: { x: number; y: number } | null = null;
  private safe = 0;
  private field: Field | null = null;
  private fieldAt = -1;
  private fieldWhen = -1;
  private homes = new Map<string, Field>();
  readonly rng: () => number;

  constructor(private made: Pick<Packed, "id" | "seed" | "size" | "grid" | "start" | "boosts">, private level: Level = "normal") {
    this.folk = FOLK[made.id], this.grid = made.grid;
    this.rng = subRng(made.seed, `beasts ${made.id}`);
    this.gifts = made.boosts.map((b) => ({ boost: b.boost, x: b.x + 0.5, y: b.y + 0.5, z: this.ground(b.x + 0.5, b.y + 0.5), away: this.far(b) / SPREAD + RISE }));
    this.settle();
  }

  private far = (at: Spot): number => Math.hypot(at.x - this.made.start.x, at.y - this.made.start.y);
  /** Everybody goes home at once: each back where it lives, asleep to the player. */
  reset(): void {
    this.shots = [], this.zones = [], this.bits = [], this.hits = [], this.prey = null, this.blow = null, this.safe = 0, this.field = null, this.fieldAt = -1;
    this.turns.clear();
    this.hero = new Hero(), this.won = false;
    for (const g of this.gifts) g.away = 0.3 + this.far(g) * 0.03;
    for (const b of this.beasts) Object.assign(b, this.fresh(), { life: b.whole, x: b.home.x, y: b.home.y, z: this.ground(b.home.x, b.home.y) });
  }
  private fresh = () => ({ lift: 0, state: "rest", clock: 0, cool: 0, pose: { name: "Idle", at: this.rng() * 4 }, emoji: "", said: 0, lost: 0, phase: 1, fight: 0, blows: 0, step: 0, anim: "Idle", spin: 1, firm: false, last: "", daze: 0, slow: 0, risen: false, struck: 9, knock: 0, near: Infinity, way: Infinity });

  /** Where they live: the boss on the widest ground, far in; the others on open ground, far from the gate and each other. */
  private settle(): void {
    const { grid, made: { start, size } } = this, way = fieldTo(grid, start.x, start.y), room = roomAbout(grid, 6);
    const free: number[] = [];
    way.forEach((c, i) => c < FAR && c > 130 && room[i] >= 1 && free.push(i));
    const best = (value: (i: number) => number, from = free) => from.reduce((a, b) => value(b) > value(a) ? b : a, from[0]);
    if (!free.length) return;
    const lair = middle(grid, best((i) => room[i] * 12 + Math.min(500, way[i]) / 10)), taken = [lair];
    this.add("boss", lair, 0);
    GROUPS[size].forEach((roles, n) => {
      const roomy = free.filter((i) => room[i] >= 2), from = roomy.length ? roomy : free;
      const camp = middle(grid, best((i) => {
        const at = middle(grid, i);
        // no farther than needed: the dungeon is lived in, not only its edges
        return Math.min(16, ...taken.map((t) => Math.hypot(t.x - at.x, t.y - at.y))) + this.rng() * 4;
      }, from));
      taken.push(camp);
      roles.forEach((role, k) => {
        const a = k / roles.length * 2 * Math.PI, d = roles.length > 1 ? 1.1 : 0;
        this.add(role, walk(grid, camp, Math.cos(a) * d, Math.sin(a) * d, HALVES[role]), n + 1);
      });
    });
  }
  add(role: Role, at: Spot, group: number): Beast {
    const { start } = this.made, whole = LIFE[role] * LEVELS[this.level].life * (this.folk[role].life ?? 1);
    const b: Beast = {
      ...this.fresh(), id: this.beasts.length, role, kind: this.folk[role], group, home: { ...at }, x: at.x, y: at.y, z: this.ground(at.x, at.y), heading: this.rng() * 6.28,
      life: whole, whole, half: HALVES[role], aim: { ...at }, from: { ...at }, born: Math.hypot(at.x - start.x, at.y - start.y) / SPREAD + RISE,
    };
    this.beasts.push(b);
    return b;
  }

  ground = (x: number, y: number): number => Math.max(0, levelAt(this.grid, x, y)) * LEVEL_Z;
  /** The field to the player, the same for all. */
  get toPrey(): Field | null {
    return this.field;
  }
  toHome(b: Beast): Field {
    const k = `${b.home.x},${b.home.y}`, had = this.homes.get(k) ?? fieldTo(this.grid, b.home.x, b.home.y);
    this.homes.set(k, had);
    return had;
  }
  sees = (b: Beast): boolean => !!this.prey && sees(this.grid, b, b.z + 0.6, this.prey, this.prey.z + 0.6);

  say(b: Beast, n: number, seconds = 1.1): void {
    b.emoji = b.kind.emojis[n], b.said = seconds;
  }
  turnTo(b: Beast, at: Spot, dt: number, fast = 12): void {
    const to = Math.atan2(at.y - b.y, at.x - b.x), off = Math.atan2(Math.sin(to - b.heading), Math.cos(to - b.heading));
    b.heading += off * (1 - Math.exp(-fast * dt));
  }
  /** How fast it turns about: one with a shield is slow. */
  turning = (b: Beast): number => b.kind.shield ? 2.4 : 12;
  /** One step toward a place, looking there; how much of the step was made, 0 to 1. */
  go(b: Beast, at: Spot, speed: number, dt: number): number {
    const dx = at.x - b.x, dy = at.y - b.y, d = Math.hypot(dx, dy), long = Math.min(d, speed * dt);
    if (d < 0.02) return 1;
    const to = walk(this.grid, b, dx / d * long, dy / d * long, b.half), done = Math.hypot(to.x - b.x, to.y - b.y) / long;
    this.turnTo(b, at, dt, this.turning(b));
    b.x = to.x, b.y = to.y;
    return done;
  }

  /** `shots` thrown from the chest of the beast, fanned over `fan` radians about `angle`; `slope`: the rise a tile. */
  shoot(b: Beast, harm: number, angle: number, shots: number, fan: number, speed: number, slope = 0, size = 0.24): void {
    for (let i = 0; i < shots; i++) {
      const a = angle + (shots > 1 ? (i / (shots - 1) - 0.5) * fan : 0), c = Math.cos(a), s = Math.sin(a);
      this.shots.push({ x: b.x + c * 0.5, y: b.y + s * 0.5, h: b.z + 0.62, vx: c * speed, vy: s * speed, vh: slope * speed, size, age: 0, harm, fall: 0, mine: null });
    }
  }
  /** The rise a tile of a shot from the beast to the player. */
  slope = (b: Beast): number => this.prey ? (this.prey.z - b.z - 0.2) / Math.max(1, b.near) : 0;
  /** Something thrown high, that falls there after `time`: only seen, but for a bomb of the player. */
  lob(from: Spot & { z: number }, to: Spot, time: number, size: number, mine: Shot["mine"] = null): void {
    const rise = this.ground(to.x, to.y) - from.z - 0.7;
    this.shots.push({ x: from.x, y: from.y, h: from.z + 0.7, vx: (to.x - from.x) / time, vy: (to.y - from.y) / time, vh: rise / time + GRAVITY * time / 2, size, age: 0, harm: 0, fall: GRAVITY, mine });
  }
  /** Something that falls from the sky there. */
  fall(to: Spot, time: number, size: number): void {
    this.shots.push({ ...to, h: this.ground(to.x, to.y) + GRAVITY * time * time / 2 + time * 4, vx: 0, vy: 0, vh: -4, size, age: 0, harm: 0, fall: GRAVITY, mine: null });
  }
  /** Marks the ground about `from` where `inside` says so, for a beast (null: the player); it rises after `delay`, `speed` tiles a second outward (0: at once). */
  raise(b: Beast | null, from: Spot, reach: number, inside: Shape, delay: number, hurts: Hurts | null, speed = 0, tall = 0.7, stay = STAY): void {
    const cells: Zone["cells"] = [], { grid } = this;
    // half tiles, set on the tiles
    for (let x = Math.floor((from.x - reach) * 2) / 2 + 0.25; x < from.x + reach; x += 0.5) {
      for (let y = Math.floor((from.y - reach) * 2) / 2 + 0.25; y < from.y + reach; y += 0.5) {
        const dx = x - from.x, dy = y - from.y;
        if (!inside(dx, dy) || !open(grid, x, y)) continue;
        cells.push({ x, y, z: this.ground(x, y), when: delay + (speed ? Math.hypot(dx, dy) / speed : 0), tall: tall * (0.6 + this.rng() * 0.6) });
      }
    }
    if (cells.length) this.zones.push({ cells, age: 0, delay, end: Math.max(...cells.map((c) => c.when)) + stay, stay, hurts, from: { ...from }, by: b?.id ?? -1, held: this.hero.held });
  }
  puff(at: Spot, h: number, n: number, speed: number, light = false, tint?: string): void {
    for (let i = 0; i < n && this.bits.length < 400; i++) {
      const a = this.rng() * 6.283, v = speed * (0.4 + this.rng() * 0.6);
      this.bits.push({ x: at.x, y: at.y, h, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: speed * (0.3 + this.rng() * 0.7), age: 0, life: 0.35 + this.rng() * 0.4, size: 0.07 + this.rng() * 0.1, light, tint });
    }
  }
  /** The player is struck from there, unless it just was. */
  strike(from: Spot, [power, harm]: Hurts): boolean {
    const { prey } = this;
    if (!prey || this.safe > 0 || this.hero.dead) return false;
    const lost = this.hero.suffer(harm * LEVELS[this.level].harm);
    this.hits.push({ x: prey.x, y: prey.y, h: prey.z + 0.5, harm: lost, age: 0, on: "hero" });
    const dx = prey.x - from.x, dy = prey.y - from.y, d = Math.hypot(dx, dy) || 1;
    this.blow = { x: dx / d * power, y: dy / d * power }, this.safe = SAFE;
    this.puff(prey, prey.z + 0.5, 22, 3.4, false, RED);
    return true;
  }
  /** The player strikes, that way, or at the beast it nearly faces; false: not yet, or no more. */
  swing(heading: number): boolean {
    const { hero, prey } = this;
    if (hero.swing !== null || hero.dead || !prey) return false;
    hero.swing = 0, hero.angle = heading, hero.held = hero.weapon;
    // from afar, what it looks at counts for more than what is near
    const { reach } = WEAPONS[hero.held], close = reach < 3, turn = close ? 0.5 : 2;
    let best = reach + 1.3;
    for (const b of this.beasts) {
      const d = Math.hypot(b.x - prey.x, b.y - prey.y) - b.half, a = Math.atan2(b.y - prey.y, b.x - prey.x), off = gap(a, heading);
      if (there(b) && d < reach + (close ? 0.8 : 0) && d + off * turn < best && (close || this.reaches(prey, b))) best = d + off * turn, hero.angle = a;
    }
    return true;
  }
  /** Nothing stands between the player and that beast. */
  private reaches = (prey: Prey, b: Beast): boolean => sees(this.grid, prey, prey.z + 0.6, b, b.z + 0.6);
  /** The beasts before the player, the nearest first. */
  private before = (prey: Prey, angle: number, far: number, open: number): Beast[] =>
    this.beasts.filter((b) => there(b) && b.near < far + b.half && gap(Math.atan2(b.y - prey.y, b.x - prey.x), angle) < open && this.reaches(prey, b)).sort((a, b) => a.near - b.near);
  /** The blow of the player lands: on all that is in its shape, or it leaves its hand. */
  private cut(): void {
    const { prey, hero } = this;
    if (!prey) return;
    const { held, angle } = hero, { harm, reach, shape } = WEAPONS[held], strong = hero.has("damage"), full = harm * (strong ? STRONGER : 1), c = Math.cos(angle), s = Math.sin(angle);
    if ("throws" in shape) {
      const { throws: n, speed, fan = 0, back = false } = shape, mark = this.before(prey, angle, reach, 0.12)[0];
      // at the height of the one it is thrown at
      const slope = mark ? (mark.z + mark.lift - prey.z) / Math.max(1, mark.near) : 0;
      for (let i = 0; i < n; i++) {
        const a = angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), u = Math.cos(a), v = Math.sin(a);
        this.shots.push({ x: prey.x + u * 0.4, y: prey.y + v * 0.4, h: prey.z + 0.62, vx: u * speed, vy: v * speed, vh: slope * speed, size: (n > 1 ? 0.16 : back ? 0.3 : 0.24) * (strong ? 1.4 : 1), age: 0, harm: full, fall: 0, mine: { held, met: new Set(), back: false } });
      }
      return;
    }
    if ("blast" in shape) {
      const mark = this.before(prey, angle, reach, 0.5)[0], long = mark ? mark.near : this.clear(prey, angle, 4.5), at = mark ? { x: mark.x, y: mark.y } : { x: prey.x + c * long, y: prey.y + s * long };
      this.lob(prey, at, 0.55, strong ? 0.42 : 0.32, { held, met: new Set(), back: false, harm: full });
      return;
    }
    if ("links" in shape) {
      const met: Beast[] = [], sword = WEAPONS.sword;
      for (let from: Spot & { z: number } = prey, n = 0; n < shape.links; n++) {
        const to = n ? this.beasts.filter((b) => there(b) && !met.includes(b) && Math.hypot(b.x - from.x, b.y - from.y) < 4.5).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0] : this.before(prey, angle, reach, 0.9)[0];
        if (!to) break;
        this.bolt(from, to, BOOSTS[held as Boost]), met.push(to), from = to;
      }
      // with nobody near it still cracks before the player
      if (!met.length) this.bolt(prey, { x: prey.x + c * sword.reach, y: prey.y + s * sword.reach, z: prey.z }, BOOSTS[held as Boost]);
      met.forEach((b, n) => this.wound(b, full * 0.75 ** n, held));
      return;
    }
    // the line stops at a wall, and at a ground too high
    const line = "wide" in shape, inside = line ? lane(angle, this.clear(prey, angle, reach), shape.wide) : cone(angle, reach, shape.open);
    this.raise(null, prey, reach, (x, y) => inside(x, y) && Math.hypot(x, y) > 0.6, 0, null, line ? 30 : 14, (strong ? 1.6 : 1) * (line || harm > 15 ? 0.42 : 0.28));
    for (const b of this.beasts) {
      const dx = b.x - prey.x, dy = b.y - prey.y, d = Math.hypot(dx, dy) || 1, k = Math.max(0, d - b.half) / d;
      if (there(b) && b.lift < 1 && (line ? this.reaches(prey, b) : Math.abs(b.z - prey.z) < 1.2) && (inside(dx * k, dy * k) || (line && d < 0.9 && dx * c + dy * s > 0))) this.wound(b, full, held);
    }
  }
  /** A line of light from one to the other, broken as lightning is. */
  private bolt(from: Spot & { z: number }, to: Spot & { z: number }, tint: string): void {
    const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.16);
    for (let i = 0; i <= n; i++) {
      const t = i / n, off = () => (this.rng() - 0.5) * 0.35 * Math.sin(t * Math.PI);
      this.bits.push({ x: from.x + (to.x - from.x) * t + off(), y: from.y + (to.y - from.y) * t + off(), h: from.z + (to.z - from.z) * t + 0.7 + off(), vx: 0, vy: 0, vh: 0.8, age: 0, life: 0.28, size: 0.15, light: true, tint });
    }
  }
  /** What bursts there strikes all beasts about it but one. */
  burst(at: Spot, reach: number, harm: number, but: Beast | null, held: Weapon | null = null): void {
    for (const b of this.beasts) if (b !== but && there(b) && b.lift < 1 && Math.hypot(b.x - at.x, b.y - at.y) < reach + b.half) this.wound(b, harm, held);
  }
  /** How far a line goes from there before a wall, or a ground too high. */
  clear(from: Spot, angle: number, far: number): number {
    const c = Math.cos(angle), s = Math.sin(angle), z = this.ground(from.x, from.y);
    let long = 0.5;
    while (long < far && open(this.grid, from.x + c * long, from.y + s * long) && this.ground(from.x + c * long, from.y + s * long) < z + 0.4 + long * LEVEL_Z) long += 0.25;
    return long;
  }
  /** One that fell stands again, with half its life; once. */
  wake(b: Beast): void {
    Object.assign(b, { life: b.whole / 2, risen: true, state: "alert", clock: 0, struck: 9, lift: 0, lost: 0 });
    this.puff(b, b.z + 0.2, 26, 3.4, true);
  }
  /** A beast loses life; it wakes, a light one is stopped in what it did. */
  wound(b: Beast, harm: number, held: Weapon | null = null): void {
    if (b.life <= 0) return;
    // stunned or out of breath is the moment to strike
    const { prey, hero } = this, boss = b.role === "boss", weak = b.state === "stunned" || b.state === "breath", with_ = held && WEAPONS[held];
    const stopped = !!b.kind.shield && !!with_ && !with_.breaks && !weak && !!prey && gap(Math.atan2(prey.y - b.y, prey.x - b.x), b.heading) < 1.15;
    const lost = harm * (weak ? 1.5 : stopped ? SHIELD : 1);
    if (with_?.slows) b.slow = with_.slows;
    if (with_?.drains && !stopped) hero.heal(with_.drains);
    b.life = Math.max(0, b.life - lost), b.struck = 0;
    // where it was touched: on the side of the player
    if (prey) b.knock = Math.atan2(b.y - prey.y, b.x - prey.x);
    const at = { x: b.x - Math.cos(b.knock) * b.half, y: b.y - Math.sin(b.knock) * b.half }, h = b.z + b.lift + (boss ? 0.8 : 0.5);
    this.hits.push({ ...at, h, harm: lost, age: 0, on: boss ? "boss" : "beast" });
    this.puff(at, h, boss ? 14 : 8, boss ? 3.4 : 2.6, true, SPARK), this.puff(at, h, boss ? 8 : 4, 2.4);
    const drop = () => (this.zones = this.zones.filter((z) => z.by !== b.id || z.age >= z.delay));
    if (b.life <= 0) {
      drop(), this.puff(b, b.z + 0.4, 20, 3);
      Object.assign(b, { state: "dead", clock: 0, lift: 0, said: 0 });
      if (boss) this.puff(b, b.z + 0.8, 50, 4.5, true, SPARK);
      if (this.beasts.every((o) => o.life <= 0)) this.won = true, this.shots = [];
      return;
    }
    const stuns = !boss && !b.firm && !stopped && with_ ? with_.stuns ?? 0 : 0;
    if (stuns && b.state !== "stunned") {
      drop();
      Object.assign(b, { state: "stunned", clock: 0, lift: 0, daze: stuns });
    } else if (!boss && b.role !== "brute" && !b.firm && !weak) {
      drop();
      Object.assign(b, { state: "hurt", clock: 0, lift: 0 });
    } else if (["rest", "home", "alert"].includes(b.state)) Object.assign(b, { state: "fight", clock: 0, lost: 0 });
    for (const o of this.beasts) if (o !== b && o.group === b.group && ["rest", "home"].includes(o.state) && Math.hypot(o.x - b.x, o.y - b.y) < 8) Object.assign(o, { state: "alert", clock: 0 });
  }
  /** The blow taken since last asked, tiles a second. */
  taken(): { x: number; y: number } | null {
    const { blow } = this;
    this.blow = null;
    return blow;
  }

  update(step: number, at: Prey | null): void {
    const { grid, hero } = this, prey = hero.dead ? null : at, haste = LEVELS[this.level].haste;
    this.time += step, this.safe -= step, this.prey = prey, this.pull.x = this.pull.y = 0;
    const before = hero.swing;
    hero.update(step);
    this.hits = this.hits.filter((k) => (k.age += step) < TOLD);
    const { lands } = WEAPONS[hero.held];
    if (before !== null && before < lands && (hero.swing ?? 9) >= lands) this.cut();
    for (const g of this.gifts) {
      const gone = g.away > 0;
      g.away -= step;
      if (gone && g.away <= 0) this.puff(g, g.z + 0.3, 16, 3, true, BOOSTS[g.boost]);
      if (!prey || g.away > -COMING || Math.hypot(prey.x - g.x, prey.y - g.y) > TAKE || (g.boost === "life" && hero.life >= HERO_LIFE)) continue;
      hero.give(g.boost), g.away = BACK[g.boost];
      this.puff(g, g.z + 0.6, 28, 3.4, true, BOOSTS[g.boost]);
    }
    if (prey) {
      const at = tileAt(grid, prey.x, prey.y);
      if (!this.field || (at !== this.fieldAt && this.time - this.fieldWhen > REFRESH)) this.field = fieldTo(grid, prey.x, prey.y), this.fieldAt = at, this.fieldWhen = this.time;
    } else this.field = null;
    for (const b of this.beasts) {
      b.near = prey ? Math.hypot(prey.x - b.x, prey.y - b.y) : Infinity;
      b.way = this.field ? wayLeft(grid, this.field, b.x, b.y) : Infinity;
      b.slow -= step;
      // the cold slows all it does, but not one that fell
      const slow = b.slow > 0 && b.life > 0, dt = slow ? step * 0.45 : step;
      b.clock += dt, b.cool -= dt * haste, b.said -= dt, b.struck += step;
      if (slow && this.rng() < step * 14) this.puff(b, b.z + 0.7, 1, 0.8, true, BOOSTS.frost);
      if (b.state === "dead") {
        b.pose = { name: "Die", at: Math.min(3, b.clock * 5) };
        continue;
      }
      if (b.state === "hurt") {
        b.pose = { name: "Hurt", at: Math.min(3, b.clock * 10) };
        // thrown back a little, out of the blows
        if (prey) Object.assign(b, walk(grid, b, (b.x - prey.x) / Math.max(0.1, b.near) * 3.5 * dt, (b.y - prey.y) / Math.max(0.1, b.near) * 3.5 * dt, b.half));
        if (b.clock > 0.3) Object.assign(b, { state: "fight", clock: 0, lost: 0 });
        continue;
      }
      // left alone, it mends
      if ((b.state === "rest" || b.state === "home") && b.life < b.whole) b.life = Math.min(b.whole, b.life + b.whole * 0.08 * dt);
      think(b, this, dt);
      b.z += (this.ground(b.x, b.y) - b.z) * (1 - Math.exp(-14 * dt));
    }
    this.part(step);
    this.fly(step);
    this.rise(step);
    this.bits = this.bits.filter((p) => {
      p.age += step, p.vh -= 7 * step, p.x += p.vx * step, p.y += p.vy * step, p.h = Math.max(this.ground(p.x, p.y) + 0.03, p.h + p.vh * step);
      return p.age < p.life;
    });
  }

  /** Nobody stands in another. */
  private part(dt: number): void {
    const { beasts } = this;
    beasts.forEach((a, i) => {
      if (a.lift !== 0 || a.life <= 0) return;
      for (let k = i + 1; k < beasts.length; k++) {
        const b = beasts[k], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), room = WIDTH[a.role] + WIDTH[b.role];
        if (b.lift !== 0 || b.life <= 0 || d >= room) continue;
        const push = Math.min(room - d, 3 * dt) / 2, [ux, uy] = d > 0.01 ? [dx / d, dy / d] : [1, 0];
        if (a.role !== "boss") Object.assign(a, walk(this.grid, a, -ux * push, -uy * push, a.half));
        if (b.role !== "boss") Object.assign(b, walk(this.grid, b, ux * push, uy * push, b.half));
      }
    });
  }
  private fly(dt: number): void {
    const { prey, grid } = this;
    this.shots = this.shots.filter((s) => {
      s.age += dt, s.vh -= s.fall * dt, s.x += s.vx * dt, s.y += s.vy * dt, s.h += s.vh * dt;
      if (s.fall) {
        if (s.h > this.ground(s.x, s.y) + 0.05 && s.age < 3) return true;
        this.puff(s, s.h + 0.1, 8, 2.4);
        const w = s.mine && WEAPONS[s.mine.held].shape;
        if (w && "blast" in w) {
          this.raise(null, s, w.blast, (x, y) => Math.hypot(x, y) < w.blast, 0, null, 12, 0.7);
          this.puff(s, s.h + 0.3, 24, 4, true, BOOSTS.bomb), this.burst(s, w.blast, s.mine!.harm!, null, "bomb");
        }
        return false;
      }
      if (s.mine) return this.mine(s, s.mine, dt);
      const hit = !!prey && Math.hypot(prey.x - s.x, prey.y - s.y) < HALF + s.size * 0.7 && Math.abs(prey.z + 0.4 - s.h) < 0.65;
      if (hit) this.strike({ x: s.x - s.vx, y: s.y - s.vy }, [5, s.harm]);
      if (!hit && s.age < 3 && open(grid, s.x, s.y) && this.ground(s.x, s.y) < s.h) return true;
      this.puff(s, s.h, 6, 1.8, true);
      return false;
    });
    if (this.won) this.shots = [];
  }
  /** What the player threw goes on; false: it is over. */
  private mine(s: Shot, { held, met }: NonNullable<Shot["mine"]>, dt: number): boolean {
    const { shape, reach } = WEAPONS[held], { prey, grid } = this, speed = Math.hypot(s.vx, s.vy), returns = "back" in shape && shape.back;
    const on = this.beasts.find((b) => there(b) && !met.has(b.id) && Math.hypot(b.x - s.x, b.y - s.y) < b.half + s.size * 0.6 + (returns ? 0.2 : 0) && Math.abs(b.z + b.lift + 0.6 - s.h) < 1);
    if (on) met.add(on.id), this.wound(on, s.harm, held);
    if (s.mine!.back) {
      // to the hand again, over walls and all
      if (!prey) return false;
      const dx = prey.x - s.x, dy = prey.y - s.y, d = Math.hypot(dx, dy);
      s.vx = dx / d * speed, s.vy = dy / d * speed, s.vh = 0, s.h += (prey.z + 0.62 - s.h) * Math.min(1, 6 * dt);
      return d > 0.4 && s.age < 3;
    }
    const goes = s.age < reach / speed && open(grid, s.x, s.y) && this.ground(s.x, s.y) < s.h;
    if (returns && !goes) return met.clear(), s.mine!.back = true;
    if (goes && (!on || returns)) return true;
    this.puff(s, s.h, 7, 2, true, BOOSTS[held as Boost]);
    return false;
  }
  private rise(dt: number): void {
    const { prey } = this;
    this.zones = this.zones.filter((z) => {
      z.age += dt;
      if (z.hurts && prey) {
        // one is struck by the ground under one's feet, as it comes up
        for (const c of z.cells) {
          if (z.age < c.when || z.age > c.when + (z.stay > STAY ? z.stay - 0.2 : 0.22) || Math.abs(c.x - prey.x) > 0.25 + HALF * 0.6 || Math.abs(c.y - prey.y) > 0.25 + HALF * 0.6) continue;
          this.strike(z.from, z.hurts);
          break;
        }
      }
      return z.age < z.end;
    });
  }
}
