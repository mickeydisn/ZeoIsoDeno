/**
 * « La Grande Arène » without its picture (ARENAS.md 4): one game, all there from the first second. The games of the decks
 * of the arena run together, each with its own rules (their real classes), with one hero, one life, one button, one
 * night. The conductor moves the hero, gives its place to each game, and counts. Everything comes from the seed. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { Arena } from "../beasts/arena.ts";
import { FOLK } from "../beasts/catalog.ts";
import { CHARGED, DODGE, type Level } from "../beasts/hero.ts";
import { type ActionId, ACTIONS } from "../decks/types.ts";
import { Parade, type Event as FeastEvent } from "../feast/parade.ts";
import { CARPET, onCarpet } from "../feast/rules.ts";
import { Blaze } from "../fire/blaze.ts";
import type { Book } from "../haul/book.ts";
import type { HaulPlace } from "../haul/places.ts";
import { LOAD, MUD, Round, type Event as HaulEvent } from "../haul/round.ts";
import type { Packed } from "../pack.ts";
import { DEEDS, POSTS } from "../stealth/guards.ts";
import { Watch } from "../stealth/watch.ts";
import { levelAt, SLIM, stroll, walk } from "../walk.ts";
import { type Button, buttonOf } from "./button.ts";
import { type Find, findsOf, haste, type Lain, picked, strew } from "./finds.ts";
import { armsOf, bought, type Gain, lays, type Present, presentsOf, rewards } from "./gifts.ts";
import type { Look } from "../shared/guide.ts";
import { type Aim, aimOf, type Goal, goalsOf } from "./goals.ts";
import { type Grand, groundOf, type Spot } from "./ground.ts";
import * as links from "./links.ts";
import { askingOf, calms, grows, holds, type Night, nightOf } from "./night.ts";
import { Pace } from "./pace.ts";
import { type Plan, planOf } from "./plan.ts";
import { guarded, lurk } from "./setup.ts";
import { drive } from "./steps.ts";
import { burden, keeps, type Vault, vaultOf } from "./vault.ts";

export type { Aim, Goal } from "./goals.ts";
/** The stick; the button: held, just pressed; the other button: dodge. */
export interface Pressed { dx: number; dy: number; held: boolean; press: boolean; dodge?: boolean; /** Only in 3D: the way the camera looks, radians on the ground. */ view?: number }
export type GrandEvent = "hurt" | "thing" | "fire" | "ruin" | "cleansed" | "taken" | "hide" | "victory" | "defeat" | "lock" | "slab" | "prize" | "lever" | "told" | "open" | "brought" | "arrive" | HaulEvent | FeastEvent;
export interface Pop { points: number; x: number; y: number; z: number; age: number; big: boolean }
export interface Pose { name: string; at: number; stick?: number; angle?: number }
export interface Sum { score: number; won: boolean; by: Record<ActionId, number>; chain: number; links: number[]; goals: Goal[] }

/** A thing done, and its points; a guest at the square is one of its own. */
export const POINTS = { fire: 200, order: 300, loot: 200, nest: 200, boss: 1000, guest: 40, extra: 1, lock: 150, vault: 1000 };
/** The night: seconds, so many more for each block, at most; more where there is a vault. */
export const NIGHT = { least: 240, block: 4, most: 420, vault: 45 };
/** A surprise (thrown) has half of the night, as it has half of the goals. */
export const nightOfBlocks = (blocks: number, thrown = false): number => {
  const full = Math.min(NIGHT.most, NIGHT.least + NIGHT.block * blocks);
  return thrown ? Math.ceil(full / 2) : full;
};
/** What begins where in an arena, the same each time. */
export const plansOf = (g: Grand, seed: number): Plan => planOf(g, nightOfBlocks(g.blocks.length, g.thrown), subRng(seed, "grand plan"));
/** Seconds after a thing done within which the next one adds to the factor. */
const CHAIN = 30;
/** Tiles a second; seconds a blow throws the hero, and it shows it. */
const SPEED = 4.2 * 1.7, THROWN = 0.32, STRUCK = 0.5;
/** Seconds the guards let go of one they caught. */
const GRACE = 8;
/** What a level changes of the points. */
const LEVEL_POINTS: Record<Level, number> = { easy: 0.7, normal: 1, hard: 1.4 };

export class Contest {
  readonly grand: Grand;
  readonly plan: Plan;
  readonly arena: Arena;
  readonly watch: Watch;
  readonly blaze: Blaze;
  readonly haul: Round;
  readonly parade: Parade;
  /** The games that run: those of the decks. */
  readonly awake: Record<ActionId, boolean>;
  readonly hero: { x: number; y: number; z: number; look: number; life: number; pose?: Pose };
  readonly night: Night;
  /** The great vault, in an arena with no Donjon. */
  readonly vault: Vault | null;
  goals: Goal[] = [];
  /** The nearest goal, for the arrows. */
  aim: Aim | null = null;
  /** The game (or the vault) the player chose to be led to. */
  chosen: Look | null = null;
  /** What lies at the blocks to help; the weapons there are, how many the orders made; how many parties of guests gave life. */
  readonly presents: Present[];
  readonly arms: ReturnType<typeof armsOf>;
  made = 0;
  /** The things of the other games that lie at their buildings (finds.ts), as each game holds them. */
  readonly finds: Find[];
  readonly lain: Lain[];
  /** The clock of the parade as it was: a sandglass of a feast adds to the night. */
  fed = 0;
  parties = 0;
  /** Things had from the cart of a feast. */
  bought = 0;
  /** What helps the hero from this step on. */
  gains: Gain[] = [];
  /** What arrives one by one, and the words for the last one. */
  readonly pace: Pace;
  news = "";
  /** Seconds of night left. */
  clock: number;
  chain = 0;
  score = 0;
  over: "" | "won" | "lost" = "";
  /** What happened in this step, for the sounds. */
  events: GrandEvent[] = [];
  pops: Pop[] = [];
  button: Button;
  time = 0;
  /** The links that were seen. */
  readonly links = new Set<number>();
  /** The things that burnt with their block, by their place in `watch.loot`. */
  readonly lostLoot = new Set<number>();
  /** Monsters that burn, until when; those that stand; when one of fire may set a house alight again. */
  readonly alight = new Map<number, number>();
  readonly up = new Set<number>();
  readonly sparked = new Map<number, number>();
  readonly rng: () => number;
  private by: Record<ActionId, number> = { dungeon: 0, mission: 0, fire: 0, haul: 0, feast: 0 };
  private best = 0;
  /** The last parcel taken or left, for the pose of the hero. */
  handled: { takes: boolean; at: number } | null = null;
  private last: { game: ActionId; when: number } | null = null;
  private thrown = { x: 0, y: 0, since: 9 };
  private guests = 0;
  private extra = 0;
  private taken = 0;
  private slain = false;

  /** `book`: the recipes of the rules (haul/book.ts); without it the orders are simple goods. */
  constructor(made: Packed, readonly level: Level = "normal", seed: number = made.seed, book: Book = { items: {}, recipes: {} }, readonly scale = 1) {
    const g = this.grand = groundOf(made), runs = g.decks;
    this.rng = subRng(seed, "grand");
    this.clock = nightOfBlocks(g.blocks.length, g.thrown);
    const plan = this.plan = plansOf(g, seed);
    this.awake = Object.fromEntries(ACTIONS.map((a) => [a, !!runs[a]])) as Record<ActionId, boolean>;
    this.arena = new Arena(g.dungeon.fought, level, runs.dungeon ? FOLK[g.dungeon.id].twist.id : null, lurk(plan), scale);
    this.watch = new Watch(g.mission.kept, level, true, runs.mission ? POSTS[g.mission.people].twist.id : null, guarded(g, plan), scale);
    this.blaze = new Blaze(g.fire.made, level, { conf: g.fire.conf, bare: true, most: g.limits.fires, scale });
    this.haul = new Round(yard(g, plan, made, book), level, { place: place(g, plan, book), bare: true, scale });
    this.parade = new Parade(g.feast.made, level, { place: g.feast.place, bare: true, scale, where: { homes: plan.homes.map((h) => ({ x: h.x, y: h.y, cells: h.block.cells, top: h.block.top, lives: h.lives })), nooks: plan.nooks } });
    this.arms = armsOf(g), this.presents = presentsOf(g, subRng(seed, "grand gifts")), lays(this);
    this.finds = findsOf(g, this.presents);
    this.parade.bought = (at) => bought(this, at);
    this.watch.enter(), this.blaze.enter(), this.haul.enter(), this.parade.enter();
    this.lain = strew(this), this.fed = this.parade.clock;
    // (who is caught stays where it is: the guards let it go for a while)
    this.watch.hero!.lives = Infinity, this.watch.grace = GRACE;
    const { x, y } = made.start;
    this.hero = { x, y, z: this.ground(x, y), look: Math.PI / 2, life: 1 };
    this.night = nightOf(this);
    this.vault = vaultOf(this, subRng(seed, "grand vault"));
    if (this.vault) this.clock += g.thrown ? Math.ceil(NIGHT.vault / 2) : NIGHT.vault;
    this.pace = new Pace(this, subRng(seed, "grand pace"));
    this.button = buttonOf(this);
    this.goals = goalsOf(this);
    this.aim = aimOf(this, this.goals);
  }

  ground = (x: number, y: number): number => Math.max(0, levelAt(this.grand.made.grid, x, y)) * LEVEL_Z;
  /** How many things ask for the hero near it (never more than `limits.asking` strike). */
  get asking(): number {
    return askingOf(this).filter((a) => a.group === undefined || !this.held.has(a.group)).length;
  }
  /** The bands of monsters that hold their blows, there being too much. */
  readonly held = new Set<number>();

  /** Life taken, out of 100. */
  hurts(harm: number): void {
    const had = this.arena.hero.life;
    if (had <= 0) return;
    this.arena.hero.suffer(harm);
    if (had - this.arena.hero.life > 1) this.events.push("hurt");
  }
  /** A blow throws the hero, and what it carries falls. */
  blow(push: { x: number; y: number }): void {
    this.thrown = { x: push.x, y: push.y, since: 0 };
    this.events.push("hurt");
    links.drop(this);
  }
  /** A thing is done: its points, times the factor, which grows when one does the next soon, more of another game. */
  did(game: ActionId, what: keyof typeof POINTS, at: Spot, many = 1): void {
    const soon = this.last && this.time - this.last.when < CHAIN;
    this.chain = soon ? Math.min(5, this.chain + (this.last!.game !== game ? 2 : 1)) : 1;
    this.last = { game, when: this.time }, this.best = Math.max(this.best, this.chain);
    const points = Math.round(POINTS[what] * many * this.chain * (1 + this.grand.shine / 100) * LEVEL_POINTS[this.level]);
    this.score += points, this.by[game] += points, this.events.push("thing");
    this.pops.push({ points, x: at.x, y: at.y, z: this.ground(at.x, at.y) + 1.4, age: 0, big: true });
    if (what === "fire" || what === "order" || what === "guest") rewards(this, what, at);
  }

  step(dt: number, input: Pressed): void {
    this.events = [], this.gains = [];
    this.pops = this.pops.filter((p) => (p.age += dt) < 1.1);
    if (this.over || dt <= 0) return;
    this.time += dt, this.clock = Math.max(0, this.clock - dt);
    this.button = buttonOf(this);
    holds(this, dt);
    const was = { x: this.hero.x, y: this.hero.y }, strong = this.walks(dt, input);
    drive(this, dt, input, was, strong);
    picked(this, dt);
    for (const e of this.events) if (e === "take" || e === "put") this.handled = { takes: e === "take", at: this.time };
    this.follows();
    grows(this, dt);
    this.pace.step();
    keeps(this, dt);
    links.water(this, dt), links.falls(this), links.fight(this, dt), links.line(this, dt);
    links.smoke(this), links.buckets(this, dt);
    calms(this);
    this.goals = goalsOf(this);
    this.aim = aimOf(this, this.goals);
    this.judge();
    this.shows();
  }

  /** What the games just did: guests at the square, things taken, the boss down, houses woken. */
  private follows(): void {
    const { parade, watch, arena } = this;
    if (this.awake.feast) for (const f of parade.flashes) if (f.kind === "wake" && f.age === 0) links.wakes(this, f);
    // (with the « Points doubles » of the feast, they count twice)
    const twice = parade.prize.twice && parade.prize.at === parade.time ? 2 : 1;
    if (parade.guests > this.guests) this.did("feast", "guest", parade.square, (parade.guests - this.guests) * twice), this.guests = parade.guests;
    // (a riddle, couples, the music that spreads)
    if (parade.extra > this.extra) this.did("feast", "extra", this.hero, parade.extra - this.extra), this.extra = parade.extra;
    const taken = watch.loot.filter((l) => l.got >= 1);
    for (; this.taken < taken.length; this.taken++) {
      const l = taken.reduce((a, b) => Math.hypot(b.x - this.hero.x, b.y - this.hero.y) < Math.hypot(a.x - this.hero.x, a.y - this.hero.y) ? b : a);
      this.did("mission", "loot", l), this.events.push("taken");
      links.alert(this, l);
    }
    const boss = arena.beasts.find((b) => b.role === "boss");
    if (boss && boss.life <= 0 && !this.slain) this.slain = true, this.did("dungeon", "boss", boss);
  }

  /** The hero walks, as in a dungeon (scene.ts): how strong its step was. */
  private walks(dt: number, input: Pressed): number {
    const { hero, arena, thrown } = this, own = arena.hero, { grid } = this.grand.made;
    const long = Math.max(1, Math.hypot(input.dx, input.dy)), dx = input.dx / long, dy = input.dy / long, strong = Math.min(1, Math.hypot(dx, dy));
    const goes = strong > 0.05, left = Math.max(0, 1 - thrown.since / THROWN), free = thrown.since > THROWN, porter = this.haul.hero!;
    if (input.dodge && free) {
      arena.prey ??= { x: hero.x, y: hero.y, z: hero.z, vx: 0, vy: 0 };
      arena.dodge(goes ? Math.atan2(dy, dx) : hero.look);
    }
    const rolls = own.dodge < DODGE.time, sprays = this.blaze.hero!.sprays && this.button.does === "water" && input.held;
    const load = this.awake.haul ? (this.haul.held.back > 0 ? 1 : LOAD[porter.arms.length]) * (porter.muddy ? MUD : 1) : 1;
    const pace = !free || own.dead || rolls || sprays ? 0 : SPEED * this.scale * own.pace * load * haste(this) * burden(this) * (this.awake.mission && this.watch.hero!.slow > 0 ? DEEDS.slow : 1) * (this.awake.feast && onCarpet(this.parade, hero) ? CARPET.fast : 1) * (own.swing !== null ? 0.45 : own.charge > 0 ? 0.6 : 1), roll = rolls ? DODGE.speed * this.scale : 0;
    // (3D: the leap toward the one the blow is for)
    const leap = input.view === undefined ? { x: 0, y: 0 } : arena.leap;
    const pull = this.awake.dungeon ? arena.pull : { x: 0, y: 0 };
    const to = walk(grid, stroll(grid, hero, dx * pace * dt, dy * pace * dt), (Math.cos(own.way) * roll + thrown.x * left + pull.x + leap.x) * dt, (Math.sin(own.way) * roll + thrown.y * left + pull.y + leap.y) * dt, SLIM * this.scale);
    hero.x = to.x, hero.y = to.y, thrown.since += dt;
    hero.z += (this.ground(to.x, to.y) - hero.z) * (1 - Math.exp(-16 * dt));
    if (goes) hero.look = Math.atan2(dy, dx);
    return pace ? strong : 0;
  }

  /** Lost: no life, or more than half of the houses burnt. Won: all that is to be done, or at dawn half of each. */
  private judge(): void {
    const houses = this.grand.blocks.filter((b) => b.house), burnt = houses.filter((b) => this.night.gone.has(b.lot)).length, asked = this.goals.filter((g) => g.main);
    if (this.arena.hero.dead || burnt * 2 > houses.length) return this.ends("lost");
    if (asked.every((g) => g.done)) return this.ends("won");
    if (this.clock <= 0) this.ends(asked.every((g) => g.share >= 0.5) ? "won" : "lost");
  }
  private ends(how: "won" | "lost"): void {
    this.over = how, this.events.push(how === "won" ? "victory" : "defeat");
  }

  /** The life and the pose of the hero, for the page. */
  private shows(): void {
    const { hero } = this, own = this.arena.hero, man = this.blaze.hero!;
    hero.life = own.life / own.whole;
    const { lands, long, pose, stick } = own.blows[own.held];
    hero.pose = own.dead ? { name: "Die", at: 3 }
      : own.swing !== null ? { name: pose, stick, at: own.swing < lands ? own.swing / lands : 1 + (own.swing - lands) / (long - lands) * 2, angle: own.angle }
      : own.dodge < DODGE.time ? { name: "Roll", at: own.dodge / DODGE.time * 2.999, angle: own.way }
      : this.thrown.since < STRUCK ? { name: "Hurt", at: this.thrown.since / STRUCK * 3 }
      : man.sprays ? { name: "Aim", at: 1.5, stick: 0.8, angle: man.look }
      : own.charge > 0.12 ? { name: pose, stick, at: Math.min(0.95, own.charge / CHARGED) }
      : this.over === "won" ? { name: "Cheer", at: this.time * 4 % 3 }
      : undefined;
  }

  /** The card at the end. */
  sum(): Sum {
    return { score: this.score, won: this.over === "won", by: { ...this.by }, chain: this.best, links: [...this.links].sort((a, b) => a - b), goals: this.goals };
  }
}

/** The breaker of its deck, when the arena has one. */
const breaker = (g: Grand) => g.haul.place.breaker ? g.blocks.find((b) => b.target === g.haul.place.breaker) : undefined;
/** The deliveries of the arena: its stores keep, its workshops work. */
function place(g: Grand, plan: Plan, { recipes }: Book): HaulPlace {
  const stores = Object.fromEntries(plan.keeps.map(({ block }) => [block.target, block.name]));
  const works = Object.fromEntries(plan.makers.map(({ block }) => {
    // (a recipe made by hand has its own name in the book)
    const what = block.does.find((e) => e.id === "makes")!.what ?? "";
    return [block.target, recipes[what] ? what : `=${what}`];
  }));
  return { ...g.haul.place, breaker: breaker(g)?.target, stores, works };
}
function yard(g: Grand, plan: Plan, made: Packed, book: Book): Packed {
  const own = new Set([...plan.keeps, ...plan.makers].map((a) => a.block)), cut = breaker(g);
  if (cut) own.add(cut);
  const houses = [...own].map((b) => ({ kind: b.target, cells: b.cells, top: b.top }));
  return { ...made, haul: { id: g.haul.id, houses, ways: made.arena!.ways, out: made.arena!.out, book } };
}
