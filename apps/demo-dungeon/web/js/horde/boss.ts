/** The boss of an age: it comes at the end of its time by the gate that warned, goes for the heart, or the hero if that is near, marks the ground before each blow, and calls others. Pure. */
import type { Night } from "./night.ts";
import { CIRCLE, LINE } from "./lists.ts";
import { BOSS, SMALL } from "./table.ts";

type Move = "slam" | "charge" | "rain" | "call" | "fan";
/** Its moves, age after age, one after the other. */
const MOVES: readonly (readonly Move[])[] = [["slam", "charge", "call"], ["slam", "rain", "charge", "fan", "call"], ["rain", "fan", "charge", "slam", "rain", "call"]];
/** Seconds the ground is marked, of a dash, tiles it goes. */
const MARKED = { slam: 0.95, rain: 1.15, charge: 0.85 }, DASH = 0.42, FAR = 9;

export class Boss {
  on = false;
  /** Its place in the list of the monsters is found by its name. */
  private uid = -1;
  private turn = 0;
  private rest = 0;
  /** What it does and for how long: read by the picture. */
  does: "walk" | "slam" | "dash" | "cast" | "aim" = "walk";
  clock = 0;
  private gate = 0;
  /** What it goes for. */
  private to = { x: 0, y: 0 };
  private aim = { x: 0, y: 0, a: 0 };

  constructor(private night: Night) {}
  /** Its place in the list, -1: none. */
  get at(): number {
    const { foes } = this.night;
    if (!this.on) return -1;
    for (let i = 0; i < foes.n; i++) if (foes.uid[i] === this.uid) return i;
    return -1;
  }
  comes(gate: number): void {
    const { night } = this, { foes, stage: { boss }, ground } = night, g = ground.gates[gate];
    // (there is always room for it)
    while (foes.n > 480) foes.drop(foes.n - 1);
    const spots = ground.appears(gate), [x, y] = spots[Math.min(spots.length - 1, 12)] ?? [g.x, g.y];
    this.gate = gate;
    const i = foes.add(BOSS, { life: 0, speed: boss.speed, size: boss.size, half: 0.8 }, x, y, boss.life * night.hard.life, false);
    this.uid = foes.uid[i], this.on = true, this.turn = 0, this.rest = 1.6, this.does = "walk", this.clock = 0;
    night.events.push("boss");
  }
  private mark(shape: number, x: number, y: number, r: number, look: number, long: number, whole: number, harm: number): void {
    const { marks } = this.night.lists, k = marks.take(whole), { at } = marks;
    at.shape[k] = shape, at.x[k] = x, at.y[k] = y, at.r[k] = r, at.look[k] = look, at.long[k] = long, at.whole[k] = whole, at.harm[k] = harm;
  }

  step(dt: number): void {
    this.marked(dt);
    const i = this.at, { night } = this, { foes, hero, stage: { boss }, rng, ground, up } = night;
    if (i < 0 || night.over) return;
    const t = ground.tile(foes.x[i], foes.y[i]), hunts = up && t >= 0 && ground.toHero.way[t] < (foes.hunts[i] ? 130 : 85);
    foes.hunts[i] = hunts ? 1 : 0, this.to.x = hunts ? hero.x : night.heart.x, this.to.y = hunts ? hero.y : night.heart.y;
    const dx = this.to.x - foes.x[i], dy = this.to.y - foes.y[i], d = hunts ? Math.hypot(dx, dy) || 1 : ground.fromHeart(foes.x[i], foes.y[i]);
    const pace = 0.5 + 0.5 * night.powers.pace(i), wild = foes.life[i] < foes.whole[i] * 0.45;
    this.clock += dt * pace;
    if (this.does === "walk") {
      foes.look[i] = Math.atan2(dy, dx);
      if (d > 1.3) {
        const way = this.way;
        (hunts ? ground.toHero : ground.toHeart).lead(foes.x[i], foes.y[i], this.to.x, this.to.y, way);
        foes.slide(i, way[0] * boss.speed * pace * dt, way[1] * boss.speed * pace * dt), foes.turn[i] += dt * 1.3 * pace;
      } else if (foes.cool[i] <= 0) foes.cool[i] = 1, hunts ? night.hurt(boss.harm * 0.6) : night.strikes(boss.harm);
      // (it does nothing but come as long as nobody is near)
      if (!hunts && d > 5) return;
      if ((this.rest -= dt * pace) > 0) return;
      this.begin(MOVES[Math.min(2, night.age)][this.turn++ % MOVES[Math.min(2, night.age)].length], i, wild, Math.atan2(dy, dx), d, rng);
      return;
    }
    if (this.does === "aim" && this.clock > MARKED.charge) this.does = "dash", this.clock = 0;
    if (this.does === "dash") {
      foes.slide(i, Math.cos(this.aim.a) * FAR / DASH * dt * pace, Math.sin(this.aim.a) * FAR / DASH * dt * pace);
      if (Math.hypot(hero.x - foes.x[i], hero.y - foes.y[i]) < 1.4) night.hurt(boss.harm);
      if (this.clock > DASH) this.ends(wild);
    } else if (this.does !== "aim" && this.clock > 1.25) this.ends(wild);
  }
  private way = new Float32Array(2);
  private ends(wild: boolean): void {
    this.does = "walk", this.clock = 0, this.rest = this.night.stage.boss.rest * (wild ? 0.55 : 1);
  }
  private begin(move: Move, i: number, wild: boolean, look: number, d: number, rng: () => number): void {
    const { night, to } = this, { foes, hero, stage: { boss } } = night, x = foes.x[i], y = foes.y[i];
    this.clock = 0, foes.look[i] = look, night.events.push("mark");
    if (move === "slam") {
      this.does = "slam";
      // on itself if what it goes for is near, else there
      const near = d < 3.4;
      this.mark(CIRCLE, near ? x : to.x, near ? y : to.y, near ? 3.6 : 2.6, 0, 0, MARKED.slam, boss.harm);
      if (wild) this.mark(CIRCLE, near ? to.x : x, near ? to.y : y, 2.6, 0, 0, MARKED.slam + 0.5, boss.harm);
    } else if (move === "charge") this.does = "aim", this.aim.a = look, this.mark(LINE, x, y, 1.1, look, FAR, MARKED.charge, 0);
    else if (move === "rain") {
      this.does = "cast";
      for (let k = 0, n = wild ? 11 : 7; k < n; k++) {
        const a = rng() * 6.283, r = k ? 1.5 + rng() * 5 : 0;
        this.mark(CIRCLE, to.x + hero.vx * 0.5 + Math.cos(a) * r, to.y + hero.vy * 0.5 + Math.sin(a) * r, 1.5, 0, 0, MARKED.rain + k * 0.09, boss.harm * 0.8);
      }
    } else if (move === "fan") {
      this.does = "cast";
      for (let k = 0, n = wild ? 18 : 12; k < n; k++) { const a = look + k / n * 6.283; night.shot(x + Math.cos(a), y + Math.sin(a), Math.cos(a) * 4.6, Math.sin(a) * 4.6, boss.harm * 0.5); }
    } else {
      this.does = "cast";
      for (let k = 0, n = 12 + night.age * 8; k < n; k++) night.waves.come(SMALL, this.gate, 3 + k % 7);
    }
  }
  /** The ground that was marked is struck. */
  private marked(dt: number): void {
    const { night } = this, { at, left } = night.lists.marks, { hero } = night;
    for (let k = 0; k < left.length; k++) {
      if (left[k] <= 0 || (left[k] -= dt) > 0) continue;
      left[k] = 0;
      if (at.shape[k] !== CIRCLE) continue;
      if (Math.hypot(hero.x - at.x[k], hero.y - at.y[k]) < at.r[k] + 0.15) night.hurt(at.harm[k]);
      if (night.ground.fromHeart(at.x[k], at.y[k]) < at.r[k] * 0.5) night.strikes(at.harm[k]);
      night.burst(at.x[k], at.y[k], at.r[k], 7, 1), night.events.push("slam");
    }
  }
}
