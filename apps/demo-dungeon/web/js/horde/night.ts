/**
 * The rules of « Sept âges, une nuit »: a town with nothing but its heart, that monsters come for from outside, by its two ways
 * in, in waves; the hero walks, and strikes when the button is pressed, gems bring levels, a level one more block that the town grows by itself
 * (`raise`); blocks never act: each gives a bonus or a turret on the ground beside it, for the hero to fetch (powers.ts); a boss ends each chapter and opens the next deck. The night is lost with the heart. No
 * picture and no clock here: the same seed, places and steps give the same night. The blocks and the ground come from the engine
 * (growing.ts). The ground is in ground.ts, who comes in waves.ts, the monsters in foes.ts, the
 * bonuses and turrets in powers.ts, the boss in boss.ts, what a block does in cards.ts.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { Level } from "../beasts/hero.ts";
import { stands, stroll } from "../walk.ts";
import { Boss } from "./boss.ts";
import { cardOf } from "./cards.ts";
import { Foes, RISES } from "./foes.ts";
import { HEAL, HIT, HURT, makeLists } from "./lists.ts";
import type { Plan, PowerId } from "./plan.ts";
import type { BonusKind } from "./table.ts";
import { Powers } from "./powers.ts";
import { BIG, BLOCKS, BONUS, BOSS, BRUTE, CASTER, ELITE, FIRST, FALL, HARDNESS, HEART, HEARTY, HERO, HIGHEST, NEAR, needOf, OPENS, PAIRS, PASSING, ROW, SCORE, SENSES, SMALL, type Stage, stageOf, TURRET, WALLS, WAVE } from "./table.ts";
import { type Cells, Ground, type Land, type Rect, rectOf, SLIDES } from "./ground.ts";
import { Waves } from "./waves.ts";

/** One block of the town. */
export interface Build {
  power: PowerId;
  target: string;
  name: string;
  cells: Cells;
  /** Its middle, half of what it takes on the ground, how high it is. */
  x: number;
  y: number;
  w: number;
  d: number;
  /** 1 to 5: one more for each block of its power near it. */
  level: number;
  /** 1: it has a neighbour it does something with. */
  paired: boolean;
  life: number;
  whole: number;
  /** Broken: it does nothing until it is whole again. */
  down: boolean;
  /** Seconds since it rose, since it was struck; until its next pickup is there. */
  since: number;
  hit: number;
  rest: number;
}
export type NightEvent = "hit" | "kill" | "hurt" | "gem" | "level" | "raise" | "fell" | "wave" | "rest" | "storm" | "surge" | "bolt" | "blast" | "tick" | "call" | "boss" | "mark" | "slam" | "age" | "passed" | "won" | "lost" | "row" | "rush" | "alarm" | "heal" | "warn" | "heart" | "fallen" | "stands" | "wider" | "bonus" | "take" | "drop" | "refused" | "broke" | BonusKind;

export class Night {
  readonly ground: Ground;
  readonly foes: Foes;
  readonly lists = makeLists();
  readonly powers: Powers;
  readonly boss: Boss;
  readonly waves: Waves;
  readonly hard: (typeof HARDNESS)[Level];
  readonly stages: Stage[];
  readonly hero = { x: 0, y: 0, vx: 0, vy: 0, look: 0, life: HERO.life, whole: HERO.life, struck: 9, swing: 9, aim: 0, rest: 0.4, down: 0, falls: 0, safe: 0 };
  /** Where the hero, caught in something solid, slides to, and the seconds left of it. */
  private slips = { x: 0, y: 0, t: 0 };
  /** What the night is about: all is lost with it. */
  readonly heart: { x: number; y: number; life: number; whole: number; hit: number };
  blocks: Build[] = [];
  /** What just happened, for the sounds and the shaking; the page empties it. */
  events: NightEvent[] = [];
  /** Which chapter, and its seconds; seconds since the last boss fell, -1: one plays. */
  age = 0;
  clock = 0;
  passing = -1;
  /** A big wave is over, the night waits for « Prêt »: the clock and the monsters stop. */
  hold = false;
  time = 0;
  level = 1;
  had = 0;
  /** Levels whose block has not risen yet: see `wants`. */
  due = 0;
  /** When the last block rose: the next one waits until it stands. */
  private took = -9;
  kills = 0;
  /** Kills in a row, seconds since the last, the best row. */
  row = 0;
  since = 9;
  best = 0;
  over: "" | "won" | "lost" = "";
  /** What was struck by a breaker just now. */
  alarmed: Build | null = null;
  /** The button of the blow is held; it was pressed since the last blow. */
  striking = false;
  pressed = false;
  /** The random numbers of the rules. */
  rng: () => number;
  /** What all that is built takes. */
  private built: Rect;

  /** `mark`: the tiles of the heart, `land`: the ground it stands on; `scale`: of a 3D game, the hero is that much slower. */
  constructor(readonly plan: Plan, mark: Cells, land: Land, readonly seed: number, level: Level = "normal", private scale = 1) {
    this.hard = HARDNESS[level], this.rng = subRng(seed, "horde");
    this.stages = plan.chapters.map((_, i) => stageOf(i, plan.chapters.length));
    this.ground = new Ground(), this.ground.set(land), this.foes = new Foes(this.ground), this.powers = new Powers(this), this.boss = new Boss(this), this.waves = new Waves(this);
    const r = this.ground.heart = rectOf(mark);
    this.built = { ...r }, this.ground.spread(NaN, NaN);
    this.heart = { x: (r.x0 + r.x1 + 1) / 2, y: (r.y0 + r.y1 + 1) / 2, life: this.stages[0].heart, whole: this.stages[0].heart, hit: 99 };
    this.ground.opens(this.waves.gate), Object.assign(this.hero, this.waves.start());
    this.settle();
    // the first block is wanted at once, a moment to see the town; the first ones are there
    this.due = 1, this.took = OPENS - WALLS.rises;
    for (let k = 0; k < WAVE.first; k++) this.waves.come(SMALL, this.waves.gate, 1 + k * 0.5);
  }
  get stage(): Stage {
    return this.stages[this.age];
  }
  /** The hero stands: monsters see it, it strikes. */
  get up(): boolean {
    return this.hero.down <= 0;
  }
  /** Seconds until the boss; 0: it is there. */
  get left(): number {
    return Math.max(0, this.stage.long - this.clock);
  }
  get score(): number {
    const { kills, level, age, hard } = this;
    return Math.round((kills * SCORE.kill + (level - 1) * SCORE.level + (age + (this.over === "won" ? 1 : 0)) * SCORE.age + (this.over === "won" ? SCORE.won + this.heart.life / this.heart.whole * 100 * SCORE.life : 0) + this.best * 4) * hard.score);
  }

  // ---- the town ----
  /** The ground changed: the ways are found anew (who is in something solid now slides out, step by step), the blocks count their neighbours. */
  private settle(): void {
    const { ground, hero, blocks } = this;
    ground.spread(NaN, NaN), ground.spread(hero.x, hero.y);
    for (const b of blocks) {
      b.level = Math.min(HIGHEST, 1 + blocks.filter((o) => o !== b && o.power === b.power && Math.hypot(o.x - b.x, o.y - b.y) <= NEAR).length);
      b.whole = WALLS.life + WALLS.more * (b.level - 1);
      b.paired = PAIRS.some(({ of }) => of.includes(b.power) && blocks.some((o) => o.power === of[1 - of.indexOf(b.power)] && Math.hypot(o.x - b.x, o.y - b.y) <= NEAR));
    }
  }
  /** The page is to make the town grow (growing.ts) and call `raise`, or `drop` if no room is to be had. */
  get wants(): boolean {
    return this.due > 0 && !this.over && this.passing < 0 && this.blocks.length < BLOCKS && this.time - this.took > WALLS.rises;
  }
  /** The town grew by the piece `target`: its tiles, and the ground as it now lies. */
  raise(cells: Cells, land: Land, target: string): boolean {
    if (this.due <= 0 || this.over) return false;
    const card = cardOf(this, target);
    this.due--, this.took = this.time;
    const r = rectOf(cells), was = this.built;
    this.ground.set(land);
    this.blocks.push({ power: card.power, target: card.target, name: card.name, cells, x: (r.x0 + r.x1 + 1) / 2, y: (r.y0 + r.y1 + 1) / 2, w: (r.x1 + 1 - r.x0) / 2, d: (r.y1 + 1 - r.y0) / 2, level: 1, paired: false, life: WALLS.life, whole: WALLS.life, down: false, since: 0, hit: 99, rest: FIRST });
    // the town is larger: its heart is stronger
    if (r.x0 < was.x0 || r.y0 < was.y0 || r.x1 > was.x1 || r.y1 > was.y1) {
      this.built = { x0: Math.min(was.x0, r.x0), y0: Math.min(was.y0, r.y0), x1: Math.max(was.x1, r.x1), y1: Math.max(was.y1, r.y1) };
      this.heart.whole += HEART.grows, this.mend(HEART.grows), this.events.push("wider");
    }
    if (card.power === "life") this.hero.whole += HEARTY, this.heal(HEARTY * 3);
    this.settle(), this.powers.settle();
    const own = this.blocks.at(-1)!;
    own.life = own.whole;
    this.events.push("raise");
    return true;
  }
  /** No room for one more: the level gives life. */
  drop(): void {
    if (this.due <= 0) return;
    this.due--, this.took = this.time, this.hero.whole += 6, this.heal(20), this.mend(this.heart.whole * 0.06);
  }
  // ---- what the hero has of the town (powers.ts) ----
  get pickups() {
    return this.powers.pickups;
  }
  get turrets() {
    return this.powers.turrets;
  }
  get carried() {
    return this.powers.carried;
  }
  get effects() {
    return this.powers.effects;
  }
  /** What `act` would do now. */
  get action() {
    return this.powers.action;
  }
  /** Drops the carried turret on the street under the hero, or takes back the one beside him. */
  act(): boolean {
    return this.powers.act();
  }
  /** The heart gets some of its life back. */
  mend(n: number): void {
    this.heart.life = Math.min(this.heart.whole, this.heart.life + n);
  }
  /** A monster, or the boss, strikes the heart. */
  strikes(harm: number): void {
    const { heart } = this;
    if (this.over || this.passing >= 0) return;
    if (heart.hit > 2.5) this.events.push("heart");
    heart.life -= harm * this.hard.harm * HEART.takes, heart.hit = 0;
    if (heart.life <= 0) heart.life = 0, this.over = "lost", this.burst(heart.x, heart.y, 5, 5), this.events.push("lost");
  }
  /** A breaker strikes a block: at the end of its life it stops until it is whole again. */
  private breaks(b: Build, harm: number): void {
    if (b.hit > 3) this.events.push("alarm");
    b.life -= harm, b.hit = 0, this.alarmed = b;
    if (b.life > 0) return;
    b.life = 0, b.down = true, this.events.push("fell"), this.burst(b.x, b.y, 3, 5);
  }

  // ---- blows ----
  heal(n: number): void {
    const { hero } = this, was = hero.life;
    hero.life = Math.min(hero.whole, hero.life + n);
    if (hero.life - was >= 3) this.pop(HEAL, hero.x, hero.y, 1.3, hero.life - was);
  }
  pop(what: number, x: number, y: number, z: number, n: number): void {
    const { pops } = this.lists, i = pops.take(1), at = pops.at;
    at.what[i] = what, at.x[i] = x, at.y[i] = y, at.z[i] = z, at.n[i] = n;
  }
  burst(x: number, y: number, size: number, hue: number, what = 0): void {
    const { bursts } = this.lists, i = bursts.take(1), at = bursts.at;
    at.what[i] = what, at.x[i] = x, at.y[i] = y, at.size[i] = size, at.hue[i] = hue;
  }
  private fall(i: number): void {
    const { foes } = this, kind = foes.kind[i], x = foes.x[i], y = foes.y[i];
    this.burst(x, y, foes.size[i], kind === BOSS ? 4 : kind);
    this.kills++, this.row++, this.since = 0, this.best = Math.max(this.best, this.row);
    if (ROW.told.includes(this.row)) this.events.push("row");
    this.events.push("kill");
    if (kind === BOSS) return foes.drop(i), this.passes();
    if (this.passing < 0 && !this.over) {
      this.gem(x, y, foes.elite[i] ? ELITE.gem * (this.age + 1) : this.stage.foes[kind].gem);
      if (foes.elite[i]) { const { hearts } = this.lists, h = hearts.take(60); hearts.at.x[h] = x, hearts.at.y[h] = y, hearts.at.age[h] = 0; }
    }
    foes.drop(i);
  }
  private gem(x: number, y: number, worth: number): void {
    const { gems } = this.lists, { at } = gems, i = gems.take(1), a = this.rng() * 6.283;
    at.x[i] = x, at.y[i] = y, at.vx[i] = Math.cos(a) * 1.8, at.vy[i] = Math.sin(a) * 1.8, at.worth[i] = worth, at.age[i] = 0, at.flies[i] = 0;
  }
  hurt(harm: number): void {
    const { hero } = this;
    if (!this.up || hero.safe > 0 || hero.struck < HERO.spared || this.passing >= 0 || this.over) return;
    const n = harm * this.hard.harm;
    hero.life -= n, hero.struck = 0, this.events.push("hurt"), this.pop(HURT, hero.x, hero.y, 1.2, n);
    if (hero.life <= 0) hero.life = 0, hero.vx = hero.vy = 0, hero.down = Math.min(FALL.most, FALL.long + FALL.more * hero.falls++), this.events.push("fallen");
  }

  /** The hero stands up again at the heart, and throws back who is there. */
  private stands(): void {
    const { hero, ground, heart } = this, g = ground.gates[this.waves.gate], d = Math.hypot(g.x, g.y) || 1, h = (ground.heart.x1 - ground.heart.x0) / 2 + 2;
    Object.assign(hero, ground.out(heart.x + g.x / d * h, heart.y + g.y / d * h, (x, y) => ground.within(x, y)));
    hero.down = 0, hero.life = hero.whole * FALL.back, hero.safe = 2;
    const { rings } = this.lists, k = rings.take(3), { at } = rings;
    at.x[k] = heart.x, at.y[k] = heart.y, at.r[k] = h, at.far[k] = 7, at.harm[k] = 8 * (1 + this.age * 2), at.push[k] = 10, at.level[k] = 0, at.shock[k] = 0;
    this.events.push("stands");
  }

  // ---- the chapters ----
  /** The boss fell: all others with it. */
  private passes(): void {
    this.boss.on = false, this.passing = 0, this.lists.shots.clear(), this.lists.marks.clear();
    this.heal(this.hero.whole * 0.5), this.events.push("passed");
    if (!this.up) this.stands();
    if (this.age === this.plan.chapters.length - 1) this.over = "won", this.events.push("won");
  }
  private pass(dt: number): void {
    const { foes, hero } = this;
    this.passing += dt;
    const r = this.passing * PASSING.wave;
    for (let i = foes.n - 1; i >= 0; i--) if (Math.hypot(foes.x[i] - hero.x, foes.y[i] - hero.y) < r) this.fall(i);
    if (this.over) return;
    const { at, left } = this.lists.gems;
    for (let i = 0; i < left.length; i++) if (left[i] > 0) at.flies[i] = 1;
    if (this.passing < PASSING.long) return;
    const more = this.stages[this.age + 1].heart - this.stage.heart;
    this.heart.whole += more, this.mend(more + this.heart.whole * HEART.passes);
    this.passing = -1, this.age++, this.clock = 0, this.waves.begins();
    this.events.push("age");
  }

  /** « Prêt »: the night goes on. */
  ready(): void {
    this.hold = false;
  }

  // ---- one step ----
  /** (dx, dy): the way asked for on the ground, 1 long at most. */
  step(dt: number, dx: number, dy: number): void {
    const { foes, hero } = this;
    this.time += dt, this.since += dt;
    if (this.since > ROW.rest) this.row = 0;
    if (hero.down > 0 && !this.over && (hero.down -= dt) <= 0) this.stands();
    if (this.over !== "lost" && this.up) this.walk(dt, dx, dy);
    hero.struck += dt, hero.swing += dt, hero.safe -= dt;
    this.ground.spread(hero.x, hero.y);
    this.heart.hit += dt;
    if (this.heart.hit > HEART.after) this.mend(HEART.mends * (1 + this.age) * dt);
    for (const b of this.blocks) {
      b.since += dt, b.hit += dt;
      if (b.hit > WALLS.after && b.life < b.whole) b.life = Math.min(b.whole, b.life + WALLS.mends * dt), b.down &&= b.life < b.whole;
    }
    if (this.passing >= 0) this.pass(dt);
    else if (!this.over) { if (!this.hold) this.clock += dt; this.waves.step(dt); }
    foes.sort();
    foes.move(dt, hero, this.up && !this.over && !this.hold, this.powers.pace, this.goal, this.heart);
    this.boss.step(dt);
    foes.sort();
    if (!this.over) this.powers.step(dt), this.up && this.blade(dt), this.touch(dt);
    if (!this.over && this.up) hero.life = Math.min(hero.whole, hero.life + HERO.mends * dt);
    this.powers.fly(dt), this.shoot(dt), this.gather(dt);
    // (the town is full: a level gives life)
    if (this.blocks.length >= BLOCKS) this.drop();
  }
  private walk(dt: number, dx: number, dy: number): void {
    const { hero, ground } = this, grid = ground.grid, long = Math.hypot(dx, dy), go = HERO.speed * (this.powers.effects.fury.left > 0 ? BONUS.fury.speed : 1) * this.scale / Math.max(1, long), x = hero.x, y = hero.y;
    if (this.unclips(dt, grid)) return;
    Object.assign(hero, stroll(grid, hero, dx * go * dt, dy * go * dt, HERO.half));
    hero.vx = (hero.x - x) / dt, hero.vy = (hero.y - y) / dt;
    if (long > 0.1) hero.look = Math.atan2(dy, dx);
  }
  /** A hero in something solid slides out of it, onto ground that lay already; true: he does not walk meanwhile. */
  private unclips(dt: number, grid: Ground["grid"]): boolean {
    const { hero, ground, slips } = this;
    if (slips.t <= 0) {
      if (ground.leads(hero.x, hero.y) && stands(grid, hero, hero.x, hero.y, HERO.half)) return false;
      const to = ground.escape(hero.x, hero.y, HERO.half, (x, y) => ground.lain(x, y));
      if (!to) return false;
      Object.assign(slips, to, { t: SLIDES });
    }
    const k = Math.min(1, dt / slips.t);
    hero.x += (slips.x - hero.x) * k, hero.y += (slips.y - hero.y) * k, slips.t -= dt, hero.vx = hero.vy = 0;
    return true;
  }
  private blade(dt: number): void {
    const { hero, foes } = this, f = BONUS.fury, raging = this.powers.effects.fury.left > 0;
    const blade = raging ? { ...HERO.blade, reach: HERO.blade.reach * f.reach, open: 6.3, rest: HERO.blade.rest * f.rest, harm: HERO.blade.harm * f.harm, push: HERO.blade.push * f.push } : HERO.blade;
    if ((hero.rest -= dt) > 0 || !(this.striking || this.pressed)) return;
    // (toward the nearest, else ahead)
    const i = foes.nearest(hero.x, hero.y, blade.reach + 0.2);
    this.pressed = false, hero.rest = blade.rest, hero.swing = 0, hero.aim = i < 0 ? hero.look : Math.atan2(foes.y[i] - hero.y, foes.x[i] - hero.x);
    let any = false;
    for (let k = foes.about(hero.x, hero.y, blade.reach) - 1, harm = blade.harm * (1 + blade.more * (this.level - 1)); k >= 0; k--) {
      const j = foes.found[k], a = Math.atan2(foes.y[j] - hero.y, foes.x[j] - hero.x);
      if (Math.abs(Math.atan2(Math.sin(a - hero.aim), Math.cos(a - hero.aim))) > blade.open / 2) continue;
      foes.life[j] > 0 && (foes.stun[j] = Math.max(foes.stun[j], 0.1), any = true, this.hits(j, harm, Math.cos(a) * blade.push, Math.sin(a) * blade.push));
    }
    this.sweep();
    if (any) this.events.push("hit");
  }
  /** Struck now, taken away by `sweep`: the places found do not change meanwhile. (dx, dy): how it is thrown, tiles a second. */
  hits(i: number, harm: number, dx = 0, dy = 0): void {
    const { foes } = this;
    if (foes.age[i] < RISES || foes.life[i] <= 0) return;
    const dealt = harm * (0.85 + this.rng() * 0.3), k = foes.kind[i] === BOSS ? 0 : foes.kind[i] === BRUTE || foes.elite[i] ? 0.35 : 1;
    foes.life[i] -= dealt, foes.struck[i] = 0, foes.tx[i] += dx * k, foes.ty[i] += dy * k;
    this.pop(HIT, foes.x[i], foes.y[i], 0.8 * foes.size[i], dealt);
  }
  sweep(): void {
    const { foes } = this, was = foes.n;
    for (let i = foes.n - 1; i >= 0; i--) if (foes.life[i] <= 0) this.fall(i);
    if (foes.n !== was) foes.sort();
  }
  /** Seconds of the step, for what wears. */
  private touched = 0;
  /** Those that touch the hero or stand at the heart, those that throw. */
  private touch(dt: number): void {
    this.touched = dt;
    const { hero, foes, stage, up, ground } = this;
    if (up) for (let k = foes.about(hero.x, hero.y, 0.62) - 1; k >= 0; k--) {
      const i = foes.found[k];
      if (foes.cool[i] > 0 || foes.age[i] < RISES || foes.stun[i] > 0 || foes.kind[i] === BOSS) continue;
      foes.cool[i] = 0.9, this.hurt(stage.foes[foes.kind[i]].harm * (foes.elite[i] ? 1.6 : 1));
    }
    for (let n = this.powers.turrets.length - 1; n >= 0; n--) {
      const t = this.powers.turrets[n];
      let harm = 0;
      for (let k = foes.about(t.x, t.y, 0.55) - 1; k >= 0; k--) {
        const i = foes.found[k];
        if (foes.age[i] >= RISES && foes.stun[i] <= 0) harm += stage.foes[foes.kind[i] === BOSS ? BRUTE : foes.kind[i]].harm;
      }
      if (harm) this.powers.harms(t, harm * TURRET.wears * this.hard.harm * this.touched);
    }
    for (let i = 0; i < foes.n; i++) {
      const kind = foes.kind[i];
      if (kind === BOSS || foes.cool[i] > 0 || foes.stun[i] > 0 || foes.age[i] < 1) continue;
      if (kind !== CASTER) {
        if (foes.hunts[i] || ground.fromHeart(foes.x[i], foes.y[i]) > foes.half[i] + 0.7) continue;
        foes.cool[i] = 1.2, this.strikes(stage.foes[kind].harm * (foes.elite[i] ? 1.6 : 1));
        continue;
      }
      const tx = foes.hunts[i] ? hero.x : this.heart.x, ty = foes.hunts[i] ? hero.y : this.heart.y, dx = tx - foes.x[i], dy = ty - foes.y[i], d = Math.hypot(dx, dy) || 1;
      if (d > 8.5) continue;
      foes.cool[i] = 3.4 + this.rng();
      this.shot(foes.x[i], foes.y[i], dx / d * 4.2, dy / d * 4.2, stage.foes[CASTER].harm);
    }
  }
  shot(x: number, y: number, vx: number, vy: number, harm: number): void {
    const { shots } = this.lists, i = shots.take(4), { at } = shots;
    at.x[i] = x, at.y[i] = y, at.vx[i] = vx, at.vy[i] = vy, at.harm[i] = harm;
  }
  private shoot(dt: number): void {
    const { at, left } = this.lists.shots, { hero } = this;
    for (let i = 0; i < left.length; i++) {
      if (left[i] <= 0) continue;
      const k = dt * this.powers.paceAt(at.x[i], at.y[i]);
      left[i] -= dt, at.x[i] += at.vx[i] * k, at.y[i] += at.vy[i] * k;
      if (!this.ground.free(at.x[i], at.y[i])) { left[i] = 0; if (this.ground.fromHeart(at.x[i], at.y[i]) < 0.1) this.strikes(at.harm[i]); }
      else if (this.up && Math.hypot(at.x[i] - hero.x, at.y[i] - hero.y) < 0.55) left[i] = 0, this.hurt(at.harm[i]);
    }
  }
  /** The nearest block or turret a breaker goes to, or the one it stands at: then it strikes. None near: 1e9 in `out`, it goes for the heart. */
  private goal = (i: number, out: Float32Array): boolean => {
    const { foes } = this, x = foes.x[i], y = foes.y[i];
    let to: Build | null = null, near = SENSES.breaker, gx = 0, gy = 0;
    if (this.passing < 0 && this.ground.within(x, y)) for (const b of this.blocks) {
      if (b.down) continue;
      const px = Math.max(b.x - b.w, Math.min(b.x + b.w, x)), py = Math.max(b.y - b.d, Math.min(b.y + b.d, y)), d = Math.hypot(px - x, py - y);
      if (d < near) near = d, to = b, gx = px, gy = py;
    }
    let turret: Night["turrets"][number] | null = null;
    if (this.passing < 0) for (const t of this.powers.turrets) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < near) near = d, turret = t, gx = t.x, gy = t.y;
    }
    if (!to && !turret) return out[0] = 1e9, false;
    out[0] = gx, out[1] = gy;
    if (near > foes.half[i] + 0.75) return false;
    if (foes.cool[i] <= 0) {
      const harm = (8 + 4 * this.age) * (0.6 + 0.4 * this.hard.harm);
      foes.cool[i] = 1.1;
      if (turret) this.powers.harms(turret, harm);
      else this.breaks(to!, harm);
    }
    return true;
  };
  /** Gems and hearts come to the hero. */
  private gather(dt: number): void {
    const { hero, up } = this, { gems: { at, left }, hearts } = this.lists, magnet = up ? HERO.magnet : 0;
    let any = false;
    for (let i = 0; i < left.length; i++) {
      if (left[i] <= 0) continue;
      at.age[i] += dt;
      if (!at.flies[i]) this.outOf(at, i, dt);
      const dx = hero.x - at.x[i], dy = hero.y - at.y[i], d = Math.hypot(dx, dy) || 1;
      if (!at.flies[i]) {
        const k = Math.max(0, 1 - 6 * dt);
        at.vx[i] *= k, at.vy[i] *= k, at.x[i] += at.vx[i] * dt, at.y[i] += at.vy[i] * dt;
        if (d < magnet && at.age[i] > 0.25) at.flies[i] = 1;
        continue;
      }
      // it springs back a little, then comes faster and faster
      at.flies[i] += dt;
      const go = Math.min(26, -5 + (at.flies[i] - 1) * 42);
      if (d < 0.5 || (go > 0 && d < go * dt)) { left[i] = 0, any = true, this.earn(at.worth[i]); continue; }
      at.x[i] += dx / d * go * dt, at.y[i] += dy / d * go * dt;
    }
    for (let i = 0; i < hearts.left.length; i++) {
      if (hearts.left[i] <= 0) continue;
      hearts.left[i] -= dt, hearts.at.age[i] += dt;
      this.outOf(hearts.at, i, dt);
      if (up && Math.hypot(hero.x - hearts.at.x[i], hero.y - hearts.at.y[i]) < 1) hearts.left[i] = 0, this.heal(ELITE.heals), this.events.push("heal");
    }
    if (any) this.events.push("gem");
  }
  /** A pickup under a house or on the fence slides out, or one could never take it. */
  private outOf({ x, y }: { x: Float32Array; y: Float32Array }, i: number, dt: number): void {
    const { ground } = this;
    if (ground.leads(x[i], y[i]) && ground.free(x[i], y[i])) return;
    const to = ground.escape(x[i], y[i], 0.1), k = Math.min(1, dt / SLIDES * 2);
    if (to) x[i] += (to.x - x[i]) * k, y[i] += (to.y - y[i]) * k;
  }
  private earn(worth: number): void {
    this.had += worth;
    for (let need = needOf(this.level); this.had >= need; need = needOf(this.level)) this.had -= need, this.level++, this.due++, this.events.push("level");
  }
}
