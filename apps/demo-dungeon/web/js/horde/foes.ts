/** The monsters, by the hundred: lists of numbers, a grid to find who is near whom, nothing made anew while one plays. Pure. */
import { BOSS, BRUTE, CASTER, type FoeKind, MOST, SENSES } from "./table.ts";
import { BODY, type Ground, HALF_SIDE, SIDE, SLIDES } from "./ground.ts";

const N = MOST.foes;
const floats = () => new Float32Array(N);
/** Tiles a second one thrown back loses, a share. */
const SLOWS = 5;
/** Who comes out of the ground is not touched, and does not move, for so long. */
export const RISES = 0.45;

export class Foes {
  /** How many there are: 0 to n - 1. */
  n = 0;
  readonly x = floats();
  readonly y = floats();
  /** How it is thrown, tiles a second. */
  readonly tx = floats();
  readonly ty = floats();
  readonly life = floats();
  readonly whole = floats();
  readonly look = floats();
  /** Turns of its walk. */
  readonly turn = floats();
  /** Seconds since it came, since it was struck; left of its stun, of its slowness, of being wet; until it may strike. */
  readonly age = floats();
  readonly struck = floats();
  readonly stun = floats();
  readonly slow = floats();
  readonly wet = floats();
  readonly cool = floats();
  readonly size = floats();
  readonly half = floats();
  readonly speed = floats();
  readonly kind = new Uint8Array(N);
  readonly elite = new Uint8Array(N);
  /** 1: it goes for the hero, else for the heart; 1: it is there and strikes. */
  readonly hunts = new Uint8Array(N);
  readonly stands = new Uint8Array(N);
  /** Where one that was in something solid slides to, and the seconds left of it. */
  private readonly ex = floats();
  private readonly ey = floats();
  private readonly et = floats();
  /** Its name, never given twice. */
  readonly uid = new Int32Array(N);
  private names = 0;
  private head = new Int16Array(SIDE * SIDE).fill(-1);
  private next = new Int16Array(N);
  private way = new Float32Array(2);
  /** Those found by the last `about`. */
  readonly found = new Int16Array(N);

  constructor(private ground: Ground) {}

  add(kind: number, of: FoeKind | { life: number; speed: number; size: number; half: number }, x: number, y: number, life: number, elite: boolean, size = 1): number {
    if (this.n >= N) return -1;
    const i = this.n++;
    this.x[i] = x, this.y[i] = y, this.tx[i] = this.ty[i] = 0;
    this.life[i] = this.whole[i] = life, this.look[i] = Math.atan2(-y, -x), this.turn[i] = (this.names * 0.37) % 1;
    this.age[i] = 0, this.struck[i] = 9, this.stun[i] = this.slow[i] = this.wet[i] = this.cool[i] = 0;
    this.size[i] = of.size * size, this.half[i] = of.half * size, this.speed[i] = of.speed * (0.9 + (this.names * 0.618) % 1 * 0.2);
    this.kind[i] = kind, this.elite[i] = elite ? 1 : 0, this.hunts[i] = this.stands[i] = this.et[i] = 0, this.uid[i] = ++this.names;
    return i;
  }
  /** It is gone: the last one takes its place. */
  drop(i: number): void {
    const l = --this.n;
    if (i === l) return;
    for (const list of [this.x, this.y, this.tx, this.ty, this.life, this.whole, this.look, this.turn, this.age, this.struck, this.stun, this.slow, this.wet, this.cool, this.size, this.half, this.speed, this.kind, this.elite, this.hunts, this.stands, this.uid, this.ex, this.ey, this.et]) list[i] = list[l];
  }
  /** Who stands on which tile. */
  sort(): void {
    const { head, next, ground } = this;
    head.fill(-1);
    for (let i = 0; i < this.n; i++) {
      const t = ground.tile(this.x[i], this.y[i]);
      if (t < 0) { next[i] = -1; continue; }
      next[i] = head[t], head[t] = i;
    }
  }
  /** Those within `r` of (x, y), in `found`; how many. */
  about(x: number, y: number, r: number): number {
    const { head, next, found } = this, x0 = Math.max(0, Math.floor(x - r - 1) + HALF_SIDE), x1 = Math.min(SIDE - 1, Math.floor(x + r + 1) + HALF_SIDE), y0 = Math.max(0, Math.floor(y - r - 1) + HALF_SIDE), y1 = Math.min(SIDE - 1, Math.floor(y + r + 1) + HALF_SIDE);
    let n = 0;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let i = head[cy * SIDE + cx]; i >= 0; i = next[i]) {
      const dx = this.x[i] - x, dy = this.y[i] - y, far = r + this.half[i];
      if (dx * dx + dy * dy < far * far) found[n++] = i;
    }
    return n;
  }
  /** The one nearest to (x, y) within `r`, and within `reach` of (fx, fy); -1: none. */
  nearest(x: number, y: number, r: number, fx = x, fy = y, reach = 99, but?: Int32Array, buts = 0): number {
    let best = -1, near = r * r;
    for (let i = 0; i < this.n; i++) {
      const dx = this.x[i] - x, dy = this.y[i] - y, d = dx * dx + dy * dy;
      if (d >= near || this.age[i] < RISES || Math.hypot(this.x[i] - fx, this.y[i] - fy) > reach) continue;
      let known = false;
      for (let k = 0; k < buts; k++) if (but![k] === this.uid[i]) known = true;
      if (!known) near = d, best = i;
    }
    return best;
  }

  /** One step of all but the boss (its mind: boss.ts): each goes for the heart, or for the hero (`up`: it stands) once that is near; `goal`: where a breaker goes, by its place in the list; it is there: it stands. */
  move(dt: number, hero: { x: number; y: number }, up: boolean, pace: (i: number) => number, goal: (i: number, out: Float32Array) => boolean, heart: { x: number; y: number }): void {
    const { x, y, way, ground, head, next } = this;
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt, this.struck[i] += dt, this.cool[i] -= dt;
      this.stun[i] = Math.max(0, this.stun[i] - dt), this.slow[i] = Math.max(0, this.slow[i] - dt), this.wet[i] = Math.max(0, this.wet[i] - dt);
      if (this.unclips(i, dt)) continue;
      const fades = Math.max(0, 1 - SLOWS * dt);
      this.tx[i] *= fades, this.ty[i] *= fades;
      const kind = this.kind[i];
      let sx = this.tx[i], sy = this.ty[i];
      if (kind !== BOSS && this.age[i] > RISES && this.stun[i] <= 0) {
        const go = this.speed[i] * pace(i), t = ground.tile(x[i], y[i]), far = t < 0 ? 1e9 : ground.toHero.way[t] / 10;
        this.hunts[i] = up && far < SENSES.hero[kind] + (this.hunts[i] ? SENSES.more : 0) ? 1 : 0;
        const hunts = this.hunts[i] === 1, tx = hunts ? hero.x : heart.x, ty = hunts ? hero.y : heart.y, d = hunts ? Math.hypot(tx - x[i], ty - y[i]) : ground.fromHeart(x[i], y[i]);
        let stays = false;
        if (kind === BRUTE) stays = goal(i, way);
        if (kind !== BRUTE || way[0] > 1e8) (hunts ? ground.toHero : ground.toHeart).lead(x[i], y[i], tx, ty, way), stays = false;
        else if (!stays) {
          const gx = way[0] - x[i], gy = way[1] - y[i], l = Math.hypot(gx, gy) || 1;
          way[0] = gx / l, way[1] = gy / l;
        }
        // who throws stays away; the others stop where they strike
        const near = kind === CASTER ? hunts ? 6 : 4.5 : (hunts ? 0.35 : 0.2) + this.half[i];
        const k = stays ? 0 : d < near ? (kind === CASTER && d < near - 1.5 ? -0.8 : 0) : 1;
        this.stands[i] = stays || (!k && !hunts) ? 1 : 0;
        sx += way[0] * go * k, sy += way[1] * go * k;
        if (stays) this.look[i] = Math.atan2(way[1] - y[i], way[0] - x[i]);
        else {
          const to = d < near ? Math.atan2(ty - y[i], tx - x[i]) : Math.atan2(way[1], way[0]), off = Math.atan2(Math.sin(to - this.look[i]), Math.cos(to - this.look[i]));
          this.look[i] += off * Math.min(1, 9 * dt);
        }
        this.turn[i] += dt * (stays ? 1.3 : (0.5 + go * 0.42 / this.size[i]) * (k ? 1 : 0.5));
      }
      // they push each other aside
      const cx = Math.floor(x[i]) + HALF_SIDE, cy = Math.floor(y[i]) + HALF_SIDE;
      let px = 0, py = 0;
      if (kind !== BOSS) for (let ty = Math.max(0, cy - 1); ty <= Math.min(SIDE - 1, cy + 1); ty++) for (let tx = Math.max(0, cx - 1); tx <= Math.min(SIDE - 1, cx + 1); tx++) for (let o = head[ty * SIDE + tx], n = 0; o >= 0 && n < 6; o = next[o], n++) {
        if (o === i) continue;
        const dx = x[i] - x[o], dy = y[i] - y[o], far = this.half[i] + this.half[o], d = dx * dx + dy * dy;
        if (d >= far * far) continue;
        const l = Math.sqrt(d), k = (far - l) / far * (this.half[o] / this.half[i]);
        if (l < 1e-3) px += (i & 1 ? 1 : -1) * k, py += (i & 2 ? 1 : -1) * k;
        else px += dx / l * k, py += dy / l * k;
      }
      sx += Math.max(-4, Math.min(4, px * 5)), sy += Math.max(-4, Math.min(4, py * 5));
      if (kind !== BOSS || sx || sy) this.slide(i, sx * dt, sy * dt);
    }
  }
  /** One that is in something solid slides out of it; true: it does nothing else meanwhile. */
  private unclips(i: number, dt: number): boolean {
    const { x, y, ex, ey, et, ground } = this;
    if (et[i] <= 0) {
      const r = Math.min(BODY, this.half[i]);
      if (ground.clear(x[i], y[i], r)) return false;
      const to = ground.escape(x[i], y[i], this.half[i]);
      if (!to) return false;
      ex[i] = to.x, ey[i] = to.y, et[i] = SLIDES, this.tx[i] = this.ty[i] = 0;
    }
    const k = Math.min(1, dt / et[i]);
    x[i] += (ex[i] - x[i]) * k, y[i] += (ey[i] - y[i]) * k, et[i] -= dt;
    return true;
  }
  /** A move that slides along what stands, never longer at once than a fence is thick. */
  slide(i: number, dx: number, dy: number): void {
    const { x, y, ground } = this, r = Math.min(BODY, this.half[i]);
    dx = Math.max(-0.9, Math.min(0.9, dx)), dy = Math.max(-0.9, Math.min(0.9, dy));
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.2));
    for (let k = 0; k < n; k++) {
      const a = x[i] + dx / n, b = y[i] + dy / n;
      if (ground.step(x[i], y[i], a, y[i]) && ground.clear(a, y[i], r)) x[i] = a;
      if (ground.step(x[i], y[i], x[i], b) && ground.clear(x[i], b, r)) y[i] = b;
    }
  }
}
