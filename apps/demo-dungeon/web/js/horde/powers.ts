/**
 * What the hero gets from the town: the bonuses that lie by each block and by the heart until he walks to them, the turrets he
 * carries and drops on the streets, what they do, and what flies of it all. The blocks themselves never act. Pure.
 */
import type { Build, Night } from "./night.ts";
import { ARROW, EMBER } from "./lists.ts";
import { BONUS, BOSS, COMES, type EffectKind, FIRST, GIVES, GROWN, HEARTS, type PickupKind, TAKES, TOGETHER, TURRET, type TurretKind, WALLS } from "./table.ts";

/** Something on the ground to walk to; `from`: its block (place in `night.blocks`), -1 the heart. */
export interface Pickup { kind: PickupKind; x: number; y: number; from: number; level: number }
/** A turret on a street. */
export interface Turret { kind: TurretKind; x: number; y: number; from: number; level: number; life: number; whole: number; hit: number; rest: number }
/** The one the hero carries. */
export interface Carried { kind: TurretKind; from: number; level: number; life: number }
/** Seconds left of an effect and all of it (left 0: none); of the aura, its radius. */
export interface Effect { left: number; long: number; level: number; r: number }

const isTurret = (k: PickupKind): k is TurretKind => k === "arrow" || k === "fire" || k === "storm" || k === "surge";
/** How high arrows and embers start, tiles over the ground. */
const HIGH = { arrow: 1.1, fire: 1.1 };

export class Powers {
  pickups: Pickup[] = [];
  turrets: Turret[] = [];
  carried: Carried | null = null;
  effects: Record<EffectKind, Effect> = { freeze: { left: 0, long: 0, level: 0, r: 0 }, aura: { left: 0, long: 0, level: 0, r: 0 }, fury: { left: 0, long: 0, level: 0, r: 0 } };
  /** Turns, for the picture. */
  hand = 0;
  private struck = new Int32Array(40);
  /** Until the next one by the heart, and how many it gave. */
  private hearts = { rest: 6, n: 0 };
  private beat = 0;

  constructor(private night: Night) {}

  /** How fast time goes: not at all while it is frozen. */
  paceAt = (_x: number, _y: number): number => this.effects.freeze.left > 0 ? 0 : 1;
  /** How fast a monster goes. */
  pace = (i: number): number => (this.effects.freeze.left > 0 ? 0 : 1) * (this.night.foes.slow[i] > 0 ? BONUS.surge.slow : 1);

  /** What the button would do now. */
  get action(): "drop" | "take" | "" {
    const { hero, ground, up, over } = this.night;
    if (!up || over) return "";
    if (this.carried) return ground.onPath(hero.x, hero.y) && !this.turrets.some((t) => Math.hypot(t.x - hero.x, t.y - hero.y) < TURRET.apart) ? "drop" : "";
    return this.near() ? "take" : "";
  }
  private near(): Turret | null {
    const { hero } = this.night;
    let best: Turret | null = null, near: number = TURRET.take;
    for (const t of this.turrets) { const d = Math.hypot(t.x - hero.x, t.y - hero.y); if (d < near) near = d, best = t; }
    return best;
  }
  /** The button: the carried turret is put on the hero's tile (a street), else the one beside him is taken back. */
  act(): boolean {
    const { night } = this, { hero } = night, does = this.action, c = this.carried;
    if (does === "drop" && c) {
      this.turrets.push({ ...c, x: Math.floor(hero.x) + 0.5, y: Math.floor(hero.y) + 0.5, whole: TURRET.life[c.level - 1], hit: 99, rest: 0.4 });
      this.carried = null, night.events.push("drop");
    } else if (does === "take") {
      const t = this.near()!;
      this.turrets.splice(this.turrets.indexOf(t), 1), this.carried = { kind: t.kind, from: t.from, level: t.level, life: t.life }, night.events.push("take");
    } else {
      if (c) night.events.push("refused");
      return false;
    }
    return true;
  }
  /** A monster wears a turret down; destroyed, it comes back by its block. */
  harms(t: Turret, harm: number): void {
    if (t.life <= 0) return;
    t.life -= harm, t.hit = 0;
    if (t.life > 0) return;
    const { night } = this, b = night.blocks[t.from];
    this.turrets.splice(this.turrets.indexOf(t), 1);
    if (b) b.rest = COMES[t.kind][b.level - 1];
    night.burst(t.x, t.y, 1.5, 5), night.events.push("broke");
  }

  /** Where the pickup of a block (the heart: null) lies: beside it, on the side of the heart. */
  private spot(b: Build | null): { x: number; y: number } {
    const { ground, heart } = this.night, r = ground.heart;
    const x = b?.x ?? heart.x, y = b?.y ?? heart.y, w = b ? b.w : (r.x1 + 1 - r.x0) / 2, d = b ? b.d : (r.y1 + 1 - r.y0) / 2;
    const dx = b ? heart.x - x : 0, dy = b ? heart.y - y : 1, l = Math.max(Math.abs(dx) / (w + 0.8), Math.abs(dy) / (d + 0.8)) || 1;
    return ground.out(x + dx / l, y + dy / l, (px, py) => ground.free(px, py));
  }
  /** The ground changed: what is now under something lies beside its block again, a turret slides out. */
  settle(): void {
    const { ground, blocks } = this.night;
    for (const p of this.pickups) if (!ground.leads(p.x, p.y) || !ground.free(p.x, p.y)) Object.assign(p, this.spot(blocks[p.from] ?? null));
    for (const t of this.turrets) if (ground.stops(t.x, t.y)) Object.assign(t, ground.out(t.x, t.y));
  }
  private lays(kind: PickupKind, from: number, level: number): void {
    this.pickups.push({ kind, from, level, ...this.spot(this.night.blocks[from] ?? null) }), this.night.events.push("bonus");
  }
  /** Each block and the heart count down to their next one, when the last one is used. */
  private gives(dt: number): void {
    const { night } = this, has = (from: number) => this.carried?.from === from || this.pickups.some((p) => p.from === from) || this.turrets.some((t) => t.from === from);
    for (let n = 0; n < night.blocks.length; n++) {
      const b = night.blocks[n];
      // (broken, it gives nothing: what lay there is gone until it is whole)
      if (b.down) { const i = this.pickups.findIndex((p) => p.from === n); if (i >= 0) this.pickups.splice(i, 1), b.rest = FIRST; continue; }
      if (b.since < WALLS.rises || has(n) || (b.rest -= dt) > 0) continue;
      this.lays(GIVES[b.power], n, b.level);
    }
    const h = this.hearts;
    if (!has(-1) && (h.rest -= dt) <= 0) this.lays(HEARTS[h.n++ % HEARTS.length], -1, 1 + night.age);
  }
  /** What the hero walks on is his. */
  private takes(): void {
    const { night } = this, { hero } = night;
    for (let k = this.pickups.length - 1; k >= 0; k--) {
      const p = this.pickups[k];
      if (Math.hypot(p.x - hero.x, p.y - hero.y) > TAKES) continue;
      const b = night.blocks[p.from], level = b?.level ?? p.level, kind = p.kind;
      if (isTurret(kind)) {
        if (this.carried) continue;
        this.carried = { kind, from: p.from, level, life: TURRET.life[level - 1] }, night.events.push("take");
      } else {
        if (b) b.rest = COMES[kind][level - 1];
        else this.hearts.rest = COMES[kind][level - 1];
        this.fires(kind, level - 1), night.events.push(kind);
      }
      this.pickups.splice(k, 1);
    }
  }
  /** What strikes of the hero's things grows with the chapters. */
  private get grown(): number {
    return 1 + GROWN * this.night.age;
  }
  private starts(kind: EffectKind, l: number, long: number, r = 0): void {
    Object.assign(this.effects[kind], { left: long, long, level: l + 1, r });
  }
  /** A bonus acts, at once. */
  private fires(kind: Exclude<PickupKind, TurretKind>, l: number): void {
    const { night } = this, { hero, heart, lists: { rings, gems, hearts } } = night;
    if (kind === "freeze") this.starts("freeze", l, BONUS.freeze.long[l]);
    else if (kind === "aura") this.starts("aura", l, BONUS.aura.long[l], BONUS.aura.r[l]);
    else if (kind === "fury") this.starts("fury", l, BONUS.fury.long[l]);
    else if (kind === "magnet") {
      for (let i = 0; i < gems.left.length; i++) if (gems.left[i] > 0) gems.at.flies[i] ||= 1;
      for (let i = 0; i < hearts.left.length; i++) if (hearts.left[i] > 0) hearts.at.x[i] = hero.x, hearts.at.y[i] = hero.y;
    } else {
      const t = BONUS.heal;
      night.heal(hero.whole * t.hero[l]), night.mend(heart.whole * t.heart[l]);
      for (const b of night.blocks) b.life = Math.min(b.whole, b.life + b.whole * t.blocks), b.down &&= b.life < b.whole;
    }
  }

  /** A lightning turret's pulse: bolts from its tile, then from one to the next. */
  private storm(x: number, y: number, l: number): void {
    const t = BONUS.storm;
    for (let n = 0; n < t.bolts[l]; n++) this.lightning(x, y, 2.5, t.reach, t.links[l], t.harm[l] * this.grown);
  }
  /** A wave: it throws all far back from its tile. */
  private wave(x: number, y: number, l: number): void {
    const { night } = this, { rings } = night.lists, t = BONUS.surge, k = rings.take(3), { at } = rings;
    at.x[k] = x, at.y[k] = y, at.r[k] = 0.5, at.far[k] = t.far[l], at.harm[k] = t.harm[l] * this.grown, at.push[k] = t.push, at.level[k] = l, at.shock[k] = night.blocks.some((b) => b.paired && b.power === "fountain") ? TOGETHER.bolts : 0;
    night.lists.shots.clear();
  }

  step(dt: number): void {
    const { night, effects } = this, { foes, hero, up } = night;
    for (const e of Object.values(effects)) e.left = Math.max(0, e.left - dt);
    this.gives(dt);
    if (up) this.takes();
    if (effects.freeze.left > 0) for (let i = 0; i < foes.n; i++) if (foes.kind[i] !== BOSS) foes.stun[i] = Math.max(foes.stun[i], 0.1);
    if (effects.aura.left > 0 && up && (this.beat -= dt) <= 0) {
      const t = BONUS.aura;
      this.beat = t.every;
      for (let k = foes.about(hero.x, hero.y, effects.aura.r) - 1; k >= 0; k--) night.hits(foes.found[k], t.harm[effects.aura.level - 1] * this.grown);
    }
    for (const t of this.turrets) {
      const b = night.blocks[t.from];
      t.level = b?.level ?? t.level, t.whole = TURRET.life[t.level - 1], t.hit += dt;
      if (t.hit > TURRET.after) t.life = Math.min(t.whole, t.life + TURRET.mends * dt);
      if ((t.rest -= dt) > 0) continue;
      if (t.kind === "arrow") this.arrows(t, t.level - 1, !!b?.paired);
      else if (t.kind === "fire") this.embers(t, t.level - 1);
      else if (t.kind === "storm") this.storm(t.x, t.y, t.level - 1), t.rest = TURRET.pulse.storm[t.level - 1], night.events.push("storm");
      else this.wave(t.x, t.y, t.level - 1), t.rest = TURRET.pulse.surge[t.level - 1], night.events.push("surge");
    }
    this.hand += dt / 3;
    night.sweep();
  }

  private arrows(b: Turret, l: number, fire: boolean): void {
    const { night } = this, { foes, lists: { bolts } } = night, t = TURRET.arrow;
    let n = 0;
    for (; n < t.many[l]; n++) {
      // (the first one always at the boss, if it is in reach)
      const boss = n ? -1 : night.boss.at, sees = boss >= 0 && Math.hypot(foes.x[boss] - b.x, foes.y[boss] - b.y) < t.reach[l];
      const i = sees ? boss : foes.nearest(b.x, b.y, t.reach[l], b.x, b.y, 99, this.struck, n);
      if (i < 0) break;
      this.struck[n] = foes.uid[i];
      const k = bolts.take(2), { at } = bolts;
      at.what[k] = ARROW, at.x[k] = at.fx[k] = b.x, at.y[k] = at.fy[k] = b.y, at.z[k] = HIGH.arrow, at.gx[k] = foes.x[i], at.gy[k] = foes.y[i], at.harm[k] = t.harm[l] * this.grown, at.who[k] = foes.uid[i], at.of[k] = i, at.fire[k] = fire ? 1 : 0, at.long[k] = 0;
    }
    b.rest = n ? t.rest[l] : 0.15;
    if (n) night.events.push("bolt");
  }

  private embers(b: Turret, l: number): void {
    const { night } = this, { foes, rng } = night, t = TURRET.fire;
    let thrown = 0;
    for (let n = 0; n < t.many[l]; n++) {
      // of a few drawn by chance, the one with the most others about it
      let best = n ? -1 : night.boss.at, value = best < 0 ? -1 : 99;
      if (best >= 0 && Math.hypot(foes.x[best] - b.x, foes.y[best] - b.y) > t.reach[l]) best = value = -1;
      for (let k = 0; k < 7; k++) {
        const i = Math.floor(rng() * foes.n);
        if (i >= foes.n || Math.hypot(foes.x[i] - b.x, foes.y[i] - b.y) > t.reach[l]) continue;
        const v = foes.about(foes.x[i], foes.y[i], t.burst[l]);
        if (v > value) value = v, best = i;
      }
      if (best < 0) continue;
      // where it will be
      const go = foes.stun[best] > 0 || foes.stands[best] ? 0 : foes.speed[best] * this.pace(best) * t.flies * 0.8, look = foes.look[best];
      this.throws(b, foes.x[best] + Math.cos(look) * go, foes.y[best] + Math.sin(look) * go, l, n * 0.06), thrown++;
    }
    b.rest = thrown ? t.rest[l] : 0.3;
    if (thrown) night.events.push("bolt");
  }
  private throws(b: Turret, x: number, y: number, l: number, late: number): void {
    const { bolts } = this.night.lists, t = TURRET.fire, k = bolts.take(t.flies + late), { at } = bolts;
    at.what[k] = EMBER, at.x[k] = at.fx[k] = b.x, at.y[k] = at.fy[k] = b.y, at.z[k] = HIGH.fire, at.gx[k] = x, at.gy[k] = y, at.long[k] = t.flies, at.harm[k] = t.harm[l] * this.grown, at.r[k] = t.burst[l], at.burns[k] = t.burns[l] * this.grown;
  }

  /** From there to the nearest, then from one to the next. */
  private lightning(x: number, y: number, z: number, reach: number, links: number, harm: number): void {
    const { night, struck } = this, { foes, lists: { arcs } } = night;
    let r = reach, n = 0;
    for (; n < links && n < struck.length; n++) {
      const i = foes.nearest(x, y, r, x, y, 99, struck, n);
      if (i < 0) break;
      const k = arcs.take(0.4), { at } = arcs;
      at.ax[k] = x, at.ay[k] = y, at.az[k] = z, at.bx[k] = x = foes.x[i], at.by[k] = y = foes.y[i], at.bz[k] = z = 0.45 * foes.size[i];
      struck[n] = foes.uid[i], r = BONUS.storm.jump;
      foes.stun[i] = Math.max(foes.stun[i], 0.6), night.hits(i, harm);
    }
    // (the struck fall at once: the next chain starts from others)
    night.sweep();
    if (n) night.events.push("blast");
  }

  /** What was thrown goes on. */
  fly(dt: number): void {
    const { night } = this, { foes, lists: { bolts, rings, fires, arcs } } = night, { at, left } = bolts;
    for (let k = 0; k < left.length; k++) {
      if (left[k] <= 0) continue;
      left[k] -= dt;
      if (at.what[k] === EMBER) {
        const t = Math.max(0, Math.min(1, 1 - left[k] / at.long[k]));
        at.x[k] = at.fx[k] + (at.gx[k] - at.fx[k]) * t, at.y[k] = at.fy[k] + (at.gy[k] - at.fy[k]) * t;
        if (left[k] > 0) continue;
        left[k] = 0, this.bursts(at.gx[k], at.gy[k], at.r[k], at.harm[k]);
        if (at.burns[k]) { const f = fires.take(2.6); fires.at.x[f] = at.gx[k], fires.at.y[f] = at.gy[k], fires.at.r[f] = at.r[k] * 0.8, fires.at.harm[f] = at.burns[k], fires.at.tick[f] = 0.4, fires.at.long[f] = 2.6; }
        continue;
      }
      // an arrow follows the one it was shot at, or goes where that one was
      const i = at.of[k], sure = i < foes.n && foes.uid[i] === at.who[k];
      if (sure) at.gx[k] = foes.x[i], at.gy[k] = foes.y[i];
      const dx = at.gx[k] - at.x[k], dy = at.gy[k] - at.y[k], d = Math.hypot(dx, dy), go = TURRET.arrow.speed * dt;
      at.long[k] += dt;
      if (d > go) { at.z[k] += (0.45 - at.z[k]) * go / d, at.x[k] += dx / d * go, at.y[k] += dy / d * go; continue; }
      left[k] = 0;
      if (sure) night.hits(i, at.harm[k], dx / (d || 1) * 3, dy / (d || 1) * 3);
      if (at.fire[k]) this.bursts(at.gx[k], at.gy[k], TOGETHER.burst, at.harm[k] * TOGETHER.share);
    }
    for (let k = 0; k < rings.left.length; k++) {
      if (rings.left[k] <= 0) continue;
      const { x, y, r, far, harm, push, level, shock } = rings.at, was = r[k];
      r[k] += BONUS.surge.speed * dt;
      for (let n = foes.about(x[k], y[k], r[k]) - 1; n >= 0; n--) {
        const i = foes.found[n], dx = foes.x[i] - x[k], dy = foes.y[i] - y[k], d = Math.hypot(dx, dy) || 1;
        if (d < was - 0.1 || d > r[k]) continue;
        foes.slow[i] = foes.wet[i] = BONUS.surge.wet, night.hits(i, harm[k], dx / d * push[k], dy / d * push[k]);
      }
      // a fountain beside a chapel: lightning leaves the wave
      if (shock[k] > 0 && r[k] > far[k] * 0.45) for (; shock[k] > 0; shock[k]--) {
        const a = night.rng() * 6.283, { harm: by, links } = BONUS.storm;
        this.lightning(x[k] + Math.cos(a) * r[k], y[k] + Math.sin(a) * r[k], 0.6, 6, links[level[k]], by[level[k]] * this.grown * TOGETHER.share);
      }
      if (r[k] >= far[k]) rings.left[k] = 0;
    }
    for (let k = 0; k < fires.left.length; k++) {
      if (fires.left[k] <= 0) continue;
      fires.left[k] -= dt;
      if ((fires.at.tick[k] -= dt) > 0) continue;
      fires.at.tick[k] = 0.45;
      for (let n = foes.about(fires.at.x[k], fires.at.y[k], fires.at.r[k]) - 1; n >= 0; n--) night.hits(foes.found[n], fires.at.harm[k]);
    }
    for (let k = 0; k < arcs.left.length; k++) arcs.left[k] -= dt;
    night.sweep();
  }
  private bursts(x: number, y: number, r: number, harm: number): void {
    const { night } = this, { foes } = night;
    for (let n = foes.about(x, y, r) - 1; n >= 0; n--) {
      const i = foes.found[n], dx = foes.x[i] - x, dy = foes.y[i] - y, d = Math.hypot(dx, dy) || 1;
      night.hits(i, harm, dx / d * 3.5, dy / d * 3.5);
    }
    night.burst(x, y, r, 6, 1);
  }
}
