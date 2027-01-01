/**
 * The beasts of a dungeon at play: where they stand, what they throw, what they raise from the ground, and the blows the
 * player takes. What each decides is in minds.ts; nothing is drawn here. Pure but for its own clock.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { type Boost, BOOSTS } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import type { DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { Packed } from "../pack.ts";
import { type Grid, HALF, levelAt, open, stands, walk } from "../walk.ts";
import { FOLK, type Folk, type Role } from "./catalog.ts";
import { type Field, fieldTo, sees, tileAt, wayLeft } from "./field.ts";
import { armory, BACK, type Blow, CHARGED, DODGE, HEAVY, Hero, HIT, type Level, LEVELS, LIFE, ROW, STRONGER, TAKE, type Weapon, WARDS } from "./hero.ts";
import { think } from "./minds.ts";
import { fell, masked, MASKED_TURN, quick, twist, type TwistId, type Twisting, twisting } from "./twists.ts";
import { kindle, type Seal, watchSeals } from "./seals.ts";
import { settle } from "./settle.ts";
import {
  AWAY, type Beast, type Bit, CAUGHT, CAUGHT_BOSS, COMING, cone, ELITE, gap, type Gift, GRAVITY, HALVES, type Hit, type Hurts, KEPT, lane, type Prey, RED, REFRESH, SAFE, type Shape,
  SHIELD, type Shot, SPARK, type Spot, STAY, there, TOLD, WARY, WIDTH, type Zone,
} from "./arenaTypes.ts";

export * from "./arenaTypes.ts";

/** What a fight asks of a dungeon. */
export type Fought = Pick<Packed, "seed" | "size" | "grid" | "start" | "boosts"> & { id: DungeonId; built?: number };

/** Tiles beyond its reach a near blow still goes for a beast. */
const LUNGE = 1.3;

export class Arena {
  readonly folk: Folk;
  readonly grid: Grid;
  beasts: Beast[] = [];
  shots: Shot[] = [];
  zones: Zone[] = [];
  bits: Bit[] = [];
  gifts: Gift[] = [];
  /** The boost taken in this very step. */
  got: Boost | null = null;
  hits: Hit[] = [];
  /** What keeps the boss shut in (seals.ts). */
  seals: Seal[] = [];
  /** What the twist of the place remembers (twists.ts). */
  twisting: Twisting = twisting();
  hero!: Hero;
  /** Embers of the player on the ground; blows its spikes give back, at the end of the step. */
  patches: { x: number; y: number; reach: number; left: number }[] = [];
  private thorns: [Beast, number][] = [];
  /** The boss fell. */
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
  /** Seconds a strike asked for is kept until the one before is over. */
  private asked = 0;
  private sure = false;
  /** Where the dodge began, whether it already was a fine one, and the beast it made a fool of (-1: none). */
  private left: Spot = { x: 0, y: 0 };
  private fine = false;
  private fooled: number | null = null;
  /** A blow was dodged at the last moment, in this very step. */
  evaded = false;
  /** The one the blow is for, if it was given one (`foeOf`); the one a blow just touched (`touched`). */
  aimed: Beast | null = null;
  private met: Beast | null = null;
  /** Beasts a charged blow ended. */
  smashed = 0;
  private wary = 0;
  private field: Field | null = null;
  private fieldAt = -1;
  private fieldWhen = -1;
  private homes = new Map<string, Field>();
  readonly rng: () => number;

  /** `twist`: the rule of its own, that of the place if not said; null: none. `settles`: who is put there when it opens. */
  /** `scale`: 1, or THIRD_SCALE in a 3D game: the beasts' speed, collision radius and the reach of the blows are multiplied by it. */
  constructor(private made: Fought, private level: Level = "normal", readonly twist: TwistId | null = FOLK[made.id].twist.id, settles: (w: Arena, made: Fought) => void = settle, readonly scale = 1) {
    this.folk = FOLK[made.id], this.grid = made.grid;
    this.hero = this.newHero();
    this.rng = subRng(made.seed, `beasts ${made.id}`);
    this.gifts = made.boosts.map((b) => ({ boost: b.boost, x: b.x + 0.5, y: b.y + 0.5, z: this.ground(b.x + 0.5, b.y + 0.5), away: this.first(b) }));
    settles(this, made);
  }

  private newHero = (): Hero => new Hero(this.folk.ward.id, armory(this.folk));
  /** All is built: what is not of the ground shows. */
  get ready(): boolean {
    return this.time >= (this.made.built ?? 0);
  }
  /** When what is at that place first comes: once all is built, from the gate on. */
  private first = (at: Spot): number => (this.made.built ?? 0) + 0.2 * Math.min(1, this.far(at) / 60);
  private far = (at: Spot): number => Math.hypot(at.x - this.made.start.x, at.y - this.made.start.y);
  /** Everybody goes home at once: each back where it lives, asleep to the player. */
  reset(): void {
    this.shots = [], this.zones = [], this.bits = [], this.hits = [], this.prey = null, this.blow = null, this.safe = 0, this.field = null, this.fieldAt = -1;
    this.twisting = twisting();
    this.turns.clear(), this.time = Math.max(this.time, this.made.built ?? 0), this.asked = this.wary = 0, this.fooled = this.aimed = this.met = null;
    this.smashed = 0;
    for (const s of this.seals) {
      s.done = false, s.share = s.waves = s.left = 0, Object.assign(s, s.first);
      if (s.kind === "torches") for (const t of s.spots) t.time = 0;
    }
    this.hero = this.newHero(), this.won = false, this.patches = [], this.thorns = [];
    for (const g of this.gifts) g.away = 0.3 + this.far(g) * 0.03;
    for (const b of this.beasts) Object.assign(b, this.fresh(), { life: b.whole, x: b.home.x, y: b.home.y, z: this.ground(b.home.x, b.home.y), ...(b.wave && AWAY), shut: b.role === "boss" && this.seals.length > 0 });
  }
  private fresh = () => ({ lift: 0, state: "rest", clock: 0, cool: 0, pose: { name: "Idle", at: this.rng() * 4 }, emoji: "", said: 0, lost: 0, phase: 1, fight: 0, blows: 0, step: 0, anim: "Idle", spin: 1, firm: false, last: "", daze: 0, slow: 0, risen: false, struck: 9, knock: 0, burn: 0, near: Infinity, way: Infinity });

  /** One that waited, or fell, comes anew at that place, whole. */
  call(b: Beast, at: Spot): void {
    Object.assign(b, this.fresh(), { life: b.whole, home: { ...at }, x: at.x, y: at.y, z: this.ground(at.x, at.y), born: 0, wave: false, shut: false, state: "alert" });
    this.puff(b, b.z + 0.2, 26, 3.4, true);
  }
  /** One that waits, unseen, for the wave it comes with. */
  addWave(role: Role, at: Spot, group: number): void {
    Object.assign(this.add(role, at, group), { wave: true, ...AWAY });
  }
  /** Larger, tougher, and with a move of the boss. */
  crown(b: Beast): void {
    const { boss } = this.folk, more = boss.moves.find(([id]) => !b.kind.moves.some((m) => m[0] === id));
    b.kind = { ...b.kind, moves: [...b.kind.moves, ...(more ? [more] : [])] };
    b.size = ELITE.size, b.half = HALVES.boss * this.scale, b.life = b.whole *= ELITE.life;
  }
  add(role: Role, at: Spot, group: number): Beast {
    const whole = LIFE[role] * LEVELS[this.level].life * (this.folk[role].life ?? 1);
    const b: Beast = {
      ...this.fresh(), id: this.beasts.length, role, kind: this.folk[role], group, home: { ...at }, x: at.x, y: at.y, z: this.ground(at.x, at.y), heading: this.rng() * 6.28,
      life: whole, whole, half: HALVES[role] * this.scale, aim: { ...at }, from: { ...at }, born: this.first(at), size: 1, wave: false, shut: false,
    };
    // one of each group wears the mask, but for those that have a shield already
    b.masked = this.twist === "masks" && role !== "boss" && !b.kind.shield && !this.beasts.some((o) => o.group === group && o.masked);
    this.beasts.push(b);
    return b;
  }

  /** How much faster than usual all goes at that level. */
  get haste(): number {
    return LEVELS[this.level].haste;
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
    b.heading += off * (1 - Math.exp(-(b.masked ? Math.min(fast, MASKED_TURN) : fast) * dt));
  }
  /** How fast it turns about: one with a shield is slow. */
  turning = (b: Beast): number => b.kind.shield ? 2.4 : 12;
  /** One step toward a place, looking there; how much of the step was made, 0 to 1. */
  go(b: Beast, at: Spot, speed: number, dt: number): number {
    const dx = at.x - b.x, dy = at.y - b.y, d = Math.hypot(dx, dy), long = Math.min(d, speed * this.scale * dt);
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
      this.shots.push({ x: b.x + c * 0.5, y: b.y + s * 0.5, h: b.z + 0.62, vx: c * speed, vy: s * speed, vh: slope * speed, size, age: 0, harm, fall: 0, by: b.id, mine: null });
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
  /** The player rolls that way; false: not yet. */
  dodge(way: number): boolean {
    const { hero, prey } = this;
    if (!prey || hero.dead || hero.carrying || hero.dodge < hero.rest) return false;
    hero.dodge = hero.charge = 0, hero.way = hero.faces = way, hero.swing = null;
    this.left = { x: prey.x, y: prey.y }, this.fine = false;
    this.puff(prey, prey.z + 0.1, 8, 2);
    return true;
  }
  /** A blow met only air (`by`: the beast that made it, if it is near enough to fall for it): once a dodge. */
  private evade(by = -1): void {
    if (!this.fine) this.fine = true, this.fooled = by;
  }
  /** What a fine dodge gives: the next one at once, and the one that struck is open to blows. */
  private reward(by: number): void {
    const { hero, prey } = this, b = this.beasts.find((o) => o.id === by), boss = b?.role === "boss";
    this.evaded = true, hero.dodge = Math.max(hero.dodge, DODGE.ghost), hero.dodge += DODGE.rest;
    if (prey) this.puff(prey, prey.z + 0.6, 26, 4, true, SPARK);
    if (!b || !there(b) || b.near > (b.role === "caster" ? 11 : 6) || (boss && this.wary > 0) || !stands(this.grid, b, b.x, b.y, b.half)) return;
    if (boss) this.wary = WARY;
    this.zones = this.zones.filter((z) => z.by !== b.id || z.age >= z.delay);
    Object.assign(b, { state: "stunned", clock: 0, lift: 0, firm: false, daze: boss ? CAUGHT_BOSS : CAUGHT });
  }
  /** The strike as it is asked for: `once` at each press, `held` as long as it is held. A blow at each press; held on, it gathers strength, and lets it go in a charged one. `foe`: whom it is for. */
  hold(held: boolean, once: boolean, heading: number, dt: number, foe: Beast | null = null): void {
    const { hero } = this;
    // (one that is for a beast waits for the whole blow before it, and goes at nobody else once it is gone)
    if (once) this.asked = KEPT, this.sure = !!foe;
    else if (!this.sure || hero.swing === null) this.asked -= dt;
    if (this.sure && !foe && hero.swing === null) this.asked = 0;
    if (this.asked > 0 && hero.swing === null && !hero.ghost && this.swing(heading, false, foe)) this.asked = 0;
    if (hero.dead || hero.ghost || hero.swing !== null) return;
    if (held) {
      const before = hero.charge;
      hero.charge += dt;
      if (before < CHARGED && hero.charge >= CHARGED && this.prey) this.puff(this.prey, this.prey.z + 0.6, 14, 2.4, true, SPARK);
    } else {
      if (hero.charge >= CHARGED) this.swing(heading, true, foe);
      hero.charge = 0;
    }
  }
  /** The player is struck from there, unless it just was, or rolls. */
  strike(from: Spot, [power, harm]: Hurts, by?: number): boolean {
    const { prey } = this;
    if (!prey || this.safe > 0 || this.hero.dead) return false;
    if (this.hero.ghost) return this.evade(by), false;
    if (this.hero.swallows()) {
      this.safe = SAFE, this.puff(prey, prey.z + 0.6, 26, 3.4, true, BOOSTS.armor);
      return false;
    }
    const full = harm * LEVELS[this.level].harm * this.folk.harm, away = Math.hypot(from.x - prey.x, from.y - prey.y);
    const lost = this.hero.suffer(full, away > 0.3 ? Math.atan2(from.y - prey.y, from.x - prey.x) : undefined);
    const who = this.hero.warded("spikes") && this.beasts.find((o) => o.id === by);
    if (who && there(who) && Math.hypot(who.x - prey.x, who.y - prey.y) < WARDS.spikes.near) this.thorns.push([who, full * WARDS.spikes.thorns]);
    this.hits.push({ x: prey.x, y: prey.y, h: prey.z + 0.5, harm: lost, age: 0, on: "hero" });
    const dx = prey.x - from.x, dy = prey.y - from.y, d = Math.hypot(dx, dy) || 1;
    this.blow = { x: dx / d * power, y: dy / d * power }, this.safe = SAFE;
    this.puff(prey, prey.z + 0.5, 22, 3.4, false, RED);
    return true;
  }
  /** The player strikes, that way, or at the beast it nearly faces; false: not yet, or no more. */
  swing(heading: number, heavy = false, foe: Beast | null = null): boolean {
    const { hero, prey } = this;
    if (hero.swing !== null || hero.dead || !prey) return false;
    hero.swing = 0, hero.angle = heading, hero.held = hero.weapon, hero.heavy = heavy;
    hero.row = hero.held === "sword" && !heavy ? (hero.rested < ROW ? hero.row + 1 : 1) : 0;
    // from afar, what it looks at counts for more than what is near
    const base = hero.blows[hero.held].reach, close = base < 3, turn = close ? 0.5 : 2, reach = base * this.scale;
    this.aimed = foe;
    let best = reach + LUNGE;
    if (foe) hero.angle = Math.atan2(foe.y - prey.y, foe.x - prey.x);
    else for (const b of this.beasts) {
      const d = Math.hypot(b.x - prey.x, b.y - prey.y) - b.half, a = Math.atan2(b.y - prey.y, b.x - prey.x), off = gap(a, heading);
      if (there(b) && d < reach + (close ? 0.8 : 0) && d + off * turn < best && (close || this.reaches(prey, b))) best = d + off * turn, hero.angle = a;
    }
    hero.faces = hero.angle;
    return true;
  }
  /** The one a blow struck now can touch, a leap of LUNGE tiles with it: near, and rather where one looks (radians); the last one first. */
  foeOf(look: number): Beast | null {
    const { hero, prey } = this;
    if (!prey) return null;
    const base = hero.blows[hero.weapon].reach, close = base < 3, reach = base * this.scale;
    let best = Infinity, foe: Beast | null = null;
    for (const b of this.beasts) {
      if (!there(b) || b.shut) continue;
      const d = Math.hypot(b.x - prey.x, b.y - prey.y) - b.half, off = gap(Math.atan2(b.y - prey.y, b.x - prey.x), look), worth = d + off * (close ? 0.5 : 2) - (b === this.aimed ? 0.6 : 0);
      if (worth >= best || (close ? d > reach + LUNGE || b.lift >= 1 || Math.abs(b.z - prey.z) >= 1.2 : d > reach || (d > 3 && off > 1.2)) || !this.reaches(prey, b)) continue;
      best = worth, foe = b;
    }
    return foe;
  }
  /** The leap toward the one the blow is for, before it lands: tiles a second, for who moves the player. */
  get leap(): { x: number; y: number } {
    const { hero, prey, aimed: b } = this, { lands, reach } = hero.blows[hero.held];
    if (!b || !prey || hero.swing === null || hero.swing >= lands || reach >= 3) return { x: 0, y: 0 };
    const dx = b.x - prey.x, dy = b.y - prey.y, d = Math.hypot(dx, dy) || 1, pace = Math.min(16, Math.max(0, d - b.half - reach * 0.7) / Math.max(0.03, lands - hero.swing));
    return { x: dx / d * pace, y: dy / d * pace };
  }
  /** The beast a blow of the player touched since last asked. */
  touched(): Beast | null {
    const { met } = this;
    this.met = null;
    return met;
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
    if (hero.heavy && this.prey) kindle(this, this.prey);
    const { held, angle, heavy } = hero, used = hero.blows[held], { harm, shape } = used, strong = hero.has("damage") || heavy, reach = used.reach * (heavy ? HEAVY.reach : 1) * this.scale;
    // a charged blow of the blade takes the same everywhere, however heavy the blade
    const base = heavy && held === "sword" ? HIT : harm, row = used.combo && hero.row && hero.row % 3 === 0 ? used.combo : 1;
    const full = base * row * (hero.has("damage") ? STRONGER : 1) * (heavy ? HEAVY.harm : 1), c = Math.cos(angle), s = Math.sin(angle);
    if ("throws" in shape) {
      const { throws: n, speed, fan = 0, back = false } = shape, mark = this.before(prey, angle, reach, 0.12)[0];
      // at the height of the one it is thrown at
      const slope = mark ? (mark.z + mark.lift - prey.z) / Math.max(1, mark.near) : 0;
      for (let i = 0; i < n; i++) {
        const a = angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), u = Math.cos(a), v = Math.sin(a);
        this.shots.push({ x: prey.x + u * 0.4, y: prey.y + v * 0.4, h: prey.z + 0.62, vx: u * speed, vy: v * speed, vh: slope * speed, size: (n > 1 ? 0.16 : back ? 0.3 : 0.24) * (strong ? 1.4 : 1), age: 0, harm: full, fall: 0, mine: { held, met: new Set(), back: false, heavy } });
      }
      return;
    }
    if ("blast" in shape) {
      const mark = this.before(prey, angle, reach, 0.5)[0], long = mark ? mark.near : this.clear(prey, angle, 4.5), at = mark ? { x: mark.x, y: mark.y } : { x: prey.x + c * long, y: prey.y + s * long };
      this.lob(prey, at, 0.55, strong ? 0.42 : 0.32, { held, met: new Set(), back: false, harm: full, heavy });
      return;
    }
    if ("links" in shape) {
      const met: Beast[] = [], sword = hero.blows.sword;
      for (let from: Spot & { z: number } = prey, n = 0; n < shape.links; n++) {
        const to = n ? this.beasts.filter((b) => there(b) && !met.includes(b) && Math.hypot(b.x - from.x, b.y - from.y) < 4.5).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0] : this.before(prey, angle, reach, 0.9)[0];
        if (!to) break;
        this.bolt(from, to, BOOSTS[held as Boost]), met.push(to), from = to;
      }
      // with nobody near it still cracks before the player
      if (!met.length) this.bolt(prey, { x: prey.x + c * sword.reach, y: prey.y + s * sword.reach, z: prey.z }, BOOSTS[held as Boost]);
      met.forEach((b, n) => this.wound(b, full * 0.75 ** n, held, heavy));
      return;
    }
    // the line stops at a wall, and at a ground too high
    const line = "wide" in shape && !(heavy && held === "sword"), inside = line ? lane(angle, this.clear(prey, angle, reach), shape.wide) : cone(angle, reach, heavy || !("open" in shape) ? 7 : shape.open);
    this.raise(null, prey, reach, (x, y) => inside(x, y) && Math.hypot(x, y) > 0.6, 0, null, line ? 30 : 14, (strong ? 1.6 : 1) * (line || harm > 15 ? 0.42 : 0.28));
    const met: Beast[] = [];
    for (const b of this.beasts) {
      const dx = b.x - prey.x, dy = b.y - prey.y, d = Math.hypot(dx, dy) || 1, k = Math.max(0, d - b.half) / d;
      if (there(b) && b.lift < 1 && (line ? this.reaches(prey, b) : Math.abs(b.z - prey.z) < 1.2) && (inside(dx * k, dy * k) || (line && d < 0.9 && dx * c + dy * s > 0))) met.push(b), this.wound(b, full, held, heavy);
    }
    const [first] = met;
    if (used.jumps && first) {
      const next = this.beasts.filter((b) => there(b) && !met.includes(b) && Math.hypot(b.x - first.x, b.y - first.y) < 2.5).sort((a, b) => Math.hypot(a.x - first.x, a.y - first.y) - Math.hypot(b.x - first.x, b.y - first.y))[0];
      if (next) this.bolt(first, next, BOOSTS.chain), this.wound(next, full * used.jumps);
    }
    if (used.parries) {
      for (const shot of this.shots) if (!shot.mine && !shot.fall && inside(shot.x - prey.x, shot.y - prey.y)) this.sendBack(shot);
    }
    if (used.embers) {
      const at = { x: prey.x + c * 1.2, y: prey.y + s * 1.2 };
      this.patches.push({ ...at, reach: 1.4, left: used.embers });
      this.raise(null, at, 1.4, (x, y) => Math.hypot(x, y) < 1.4, 0, null, 0, 0.16, used.embers);
    }
  }
  /** A shot goes back to who threw it. */
  private sendBack(s: Shot): void {
    const who = this.beasts.find((o) => o.id === s.by), back = who && there(who), speed = Math.max(9, Math.hypot(s.vx, s.vy));
    const dx = back ? who.x - s.x : -s.vx, dy = back ? who.y - s.y : -s.vy, d = Math.hypot(dx, dy) || 1;
    s.vx = dx / d * speed, s.vy = dy / d * speed, s.vh = back ? (who.z + 0.6 - s.h) / d * speed : 0, s.age = 0, s.harm = HIT;
    s.mine = { held: "sword", met: new Set(), back: false, returned: true };
    this.puff(s, s.h, 8, 2.4, true, SPARK);
  }
  /** What burns takes its life bit by bit, and stops nobody. */
  private burn(dt: number): void {
    this.patches = this.patches.filter((p) => (p.left -= dt) > 0);
    for (const b of this.beasts) {
      if (!there(b)) continue;
      for (const p of this.patches) if (Math.hypot(b.x - p.x, b.y - p.y) < p.reach + b.half) b.burn = (b.burn ?? 0) + 3 * dt;
      if (!b.burn) continue;
      const lost = Math.min(b.burn, 6 * dt);
      b.burn -= lost;
      if (lost >= b.life) this.wound(b, lost);
      else b.life -= lost;
      if (this.rng() < dt * 12) this.puff(b, b.z + 0.6, 1, 0.8, true, BOOSTS.bomb);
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
  burst(at: Spot, reach: number, harm: number, but: Beast | null, held: Weapon | null = null, heavy = false): void {
    for (const b of this.beasts) if (b !== but && there(b) && b.lift < 1 && Math.hypot(b.x - at.x, b.y - at.y) < reach + b.half) this.wound(b, harm, held, heavy);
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
  wound(b: Beast, harm: number, held: Weapon | null = null, heavy = false): void {
    if (b.life <= 0 || b.shut) return;
    // stunned or out of breath is the moment to strike
    const { prey, hero } = this, boss = b.role === "boss", weak = b.state === "stunned" || b.state === "breath", with_ = held && hero.blows[held];
    const stopped = !!with_ && !heavy && !weak && !!prey && ((!!b.kind.shield && !with_.breaks && gap(Math.atan2(prey.y - b.y, prey.x - b.x), b.heading) < 1.15) || masked(b, prey));
    if (held && (b === this.aimed || !this.met)) this.met = b;
    if (stopped && b.masked) b.emoji = "🛡️", b.said = 0.8;
    const lost = harm * (weak ? 1.5 : stopped ? SHIELD : 1);
    if (with_?.slows) b.slow = with_.slows;
    if (with_?.drains && !stopped) hero.heal(with_.drains);
    b.life = Math.max(0, b.life - lost), b.struck = 0;
    if (with_?.burns && !stopped) b.burn = (b.burn ?? 0) + with_.burns * (hero.has("damage") ? STRONGER : 1);
    if (with_?.pushes && !boss && !stopped && prey) {
      const a = Math.atan2(b.y - prey.y, b.x - prey.x);
      Object.assign(b, walk(this.grid, b, Math.cos(a) * with_.pushes, Math.sin(a) * with_.pushes, b.half));
    }
    // where it was touched: on the side of the player
    if (prey) b.knock = Math.atan2(b.y - prey.y, b.x - prey.x);
    const at = { x: b.x - Math.cos(b.knock) * b.half, y: b.y - Math.sin(b.knock) * b.half }, h = b.z + b.lift + (boss ? 0.8 : 0.5);
    this.hits.push({ ...at, h, harm: lost, age: 0, on: boss ? "boss" : "beast" });
    this.puff(at, h, boss ? 14 : 8, boss ? 3.4 : 2.6, true, SPARK), this.puff(at, h, boss ? 8 : 4, 2.4);
    const drop = () => (this.zones = this.zones.filter((z) => z.by !== b.id || z.age >= z.delay));
    if (b.life <= 0) {
      if (heavy) this.smashed++;
      drop(), this.puff(b, b.z + 0.4, 20, 3);
      Object.assign(b, { state: "dead", clock: 0, lift: 0, said: 0 });
      if (!boss) fell(this, b, heavy);
      if (boss) this.puff(b, b.z + 0.8, 50, 4.5, true, SPARK);
      // the boss was all that held them
      if (boss) {
        this.won = true, this.shots = [], this.zones = [];
        for (const o of this.beasts) if (o.life > 0) o.lift > -0.5 && this.puff(o, o.z + 0.4, 12, 3), Object.assign(o, { life: 0, state: "dead", clock: 0, lift: 0, said: 0 });
      }
      return;
    }
    const stuns = !boss && !b.firm && !stopped && with_ ? Math.max(with_.stuns ?? 0, heavy ? HEAVY.stuns : 0) : 0;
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
    this.time += step, this.safe -= step, this.wary -= step, this.evaded = false, this.got = null, this.prey = prey, this.pull.x = this.pull.y = 0;
    const before = hero.swing;
    hero.update(step);
    this.hits = this.hits.filter((k) => (k.age += step) < TOLD);
    const { lands } = hero.blows[hero.held];
    if (prey && Math.hypot(prey.vx, prey.vy) > 0.5 && hero.swing === null) hero.faces = Math.atan2(prey.vy, prey.vx);
    // a blow that is for one follows it until it lands
    const { aimed } = this;
    if (prey && aimed && there(aimed) && before !== null && before < lands) hero.angle = hero.faces = Math.atan2(aimed.y - prey.y, aimed.x - prey.x);
    if (before !== null && before < lands && (hero.swing ?? 9) >= lands) this.cut();
    if (hero.dodge < DODGE.time && prey) this.bits.push({ x: prey.x, y: prey.y, h: prey.z + 0.3 + this.rng() * 0.4, vx: 0, vy: 0, vh: 1, age: 0, life: 0.3, size: 0.16, light: true, tint: "#eaf6ff" });
    for (const g of this.gifts) {
      const gone = g.away > 0;
      g.away -= step;
      if (gone && g.away <= 0) this.puff(g, g.z + 0.3, 16, 3, true, BOOSTS[g.boost]);
      if (!prey || g.away > -COMING || Math.hypot(prey.x - g.x, prey.y - g.y) > TAKE || (g.boost === "life" && hero.life >= hero.whole) || (g.lasts === Infinity && hero.has(g.boost))) continue;
      hero.give(g.boost, g.lasts), g.away = g.once ? Infinity : BACK[g.boost], this.got = g.boost;
      this.puff(g, g.z + 0.6, 28, 3.4, true, BOOSTS[g.boost]);
    }
    if (this.gifts.some((g) => g.away === Infinity)) this.gifts = this.gifts.filter((g) => g.away !== Infinity);
    if (prey) {
      const at = tileAt(grid, prey.x, prey.y);
      if (!this.field || (at !== this.fieldAt && this.time - this.fieldWhen > REFRESH)) this.field = fieldTo(grid, prey.x, prey.y), this.fieldAt = at, this.fieldWhen = this.time;
    } else this.field = null;
    for (const b of this.beasts) {
      b.near = prey ? Math.hypot(prey.x - b.x, prey.y - b.y) : Infinity;
      b.way = this.field ? wayLeft(grid, this.field, b.x, b.y) : Infinity;
      b.slow -= step;
      // the cold slows all it does, but not one that fell
      const slow = b.slow > 0 && b.life > 0, dt = (slow ? step * (b.role === "boss" ? 0.75 : 0.45) : step) * quick(this, b);
      b.clock += dt, b.cool -= dt * haste, b.said -= dt, b.struck += step;
      if (slow && this.rng() < step * 14) this.puff(b, b.z + 0.7, 1, 0.8, true, BOOSTS.frost);
      if (b.state === "away") continue;
      if (b.shut) {
        b.pose = { name: "Idle", at: this.time * 1.2 % 4 };
        continue;
      }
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
    if (prey && this.ready && !this.won) twist(this, step);
    for (const [b, harm] of this.thorns) if (there(b)) this.wound(b, harm);
    this.thorns = [];
    this.burn(step);
    this.part(step);
    this.fly(step);
    this.rise(step);
    if (this.fooled !== null) this.reward(this.fooled), this.fooled = null;
    if (prey && this.ready && !this.won) watchSeals(this, step);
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
        const w = s.mine && this.hero.blows[s.mine.held].shape;
        if (w && "blast" in w) {
          this.raise(null, s, w.blast, (x, y) => Math.hypot(x, y) < w.blast, 0, null, 12, 0.7);
          this.puff(s, s.h + 0.3, 24, 4, true, BOOSTS.bomb), this.burst(s, w.blast, s.mine!.harm!, null, "bomb", s.mine!.heavy);
        }
        return false;
      }
      if (s.mine?.returned) {
        const on = this.beasts.find((b) => there(b) && Math.hypot(b.x - s.x, b.y - s.y) < b.half + s.size && Math.abs(b.z + b.lift + 0.6 - s.h) < 1);
        if (on) this.wound(on, s.harm);
        return !on && s.age < 3 && open(grid, s.x, s.y) && this.ground(s.x, s.y) < s.h;
      }
      if (s.mine) return this.mine(s, s.mine, dt);
      const hit = !!prey && Math.hypot(prey.x - s.x, prey.y - s.y) < HALF * this.scale + s.size * 0.7 && Math.abs(prey.z + 0.4 - s.h) < 0.65;
      if (hit && !this.hero.ghost && this.hero.warded("mirror")) return this.sendBack(s), true;
      if (hit) this.strike({ x: s.x - s.vx, y: s.y - s.vy }, [5, s.harm], s.by);
      // (it goes through one who rolls)
      if ((!hit || this.hero.ghost) && s.age < 3 && open(grid, s.x, s.y) && this.ground(s.x, s.y) < s.h) return true;
      this.puff(s, s.h, 6, 1.8, true);
      return false;
    });
    if (this.won) this.shots = [];
  }
  /** What the player threw goes on; false: it is over. */
  private mine(s: Shot, { held, met }: NonNullable<Shot["mine"]>, dt: number): boolean {
    const { shape, reach } = this.hero.blows[held], { prey, grid } = this, speed = Math.hypot(s.vx, s.vy), returns = "back" in shape && shape.back;
    const on = this.beasts.find((b) => there(b) && !met.has(b.id) && Math.hypot(b.x - s.x, b.y - s.y) < b.half + s.size * 0.6 + (returns ? 0.2 : 0) && Math.abs(b.z + b.lift + 0.6 - s.h) < 1);
    if (on) met.add(on.id), this.wound(on, s.harm, held, s.mine!.heavy);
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
        // (one who has just rolled out of it got away at the last moment)
        const quick = z.stay <= STAY, { hero, left } = this;
        if (quick && hero.ghost && !this.fine && z.cells.some((c) => z.age >= c.when && z.age - dt < c.when && Math.abs(c.x - left.x) < 0.4 && Math.abs(c.y - left.y) < 0.4)) this.evade(z.by);
        // one is struck by the ground under one's feet, as it comes up
        for (const c of z.cells) {
          if (z.age < c.when || z.age > c.when + (z.stay > STAY ? z.stay - 0.2 : 0.22) || Math.abs(c.x - prey.x) > 0.25 + HALF * this.scale * 0.6 || Math.abs(c.y - prey.y) > 0.25 + HALF * this.scale * 0.6) continue;
          if (quick || !hero.ghost) this.strike(z.from, z.hurts, z.by);
          break;
        }
      }
      return z.age < z.end;
    });
  }
}
