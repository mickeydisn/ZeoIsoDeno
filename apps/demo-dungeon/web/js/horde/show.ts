/** What the rules tell, as cubes, glows and numbers: gems, arrows, embers, lightning, waves, marks, blows, bars of life. Read only. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { FOLK } from "../beasts/catalog.ts";
import { facing } from "../shared/facing.ts";
import { ARROW, CIRCLE, HEAL, HURT } from "./lists.ts";
import type { Night } from "./night.ts";
import type { Sparks } from "./sparks.ts";
import { BONUS, BOSS, GIVES, HERO, NEAR, PAIRS, PICKS, SAYS, type TurretKind } from "./table.ts";
import type { TownView } from "./townView.ts";
import { raise, SIGNS } from "../shared/signs.ts";

const hue = (s: string) => new THREE.Color(s);
const GEMS = [hue("#58d8ff"), hue("#7dff8a"), hue("#c98bff"), hue("#ffd23c")], WHITE = hue("#ffffff"), FIRE = hue("#ff9a2e"), EMBERS = hue("#ff5a1e"), GOLD = hue("#ffe9a0"), RED = hue("#ff3b30"), HEART = hue("#ff5a7a"), SHOT = hue("#ff5ad0"), BLACK = hue("#000000"), DARK = hue("#15121c"), WATER = hue(SAYS.fountain.color), FOAM = hue("#e6fbff"), BOLT = hue("#d9b8ff"), TIME = hue(SAYS.clock.color), LIFE = hue("#6fe06a"), RAIL = hue("#ffb454"), NUMBER = hue("#fff2c4"), GREAT = hue("#ffb03c"), HEALS = hue("#7dff9a");
/** Numbers over the monsters there are at most, and how long each stays. */
const NUMBERS = 64, STAYS = 0.6;
const ICE = hue("#bfefff"), STEEL = hue("#e8ecf5"), GO = hue("#4dff7a"), AURA = hue(PICKS.aura.color), FURY = hue(PICKS.fury.color), MAGNET = hue(PICKS.magnet.color);
const PICK = Object.fromEntries(Object.entries(PICKS).map(([k, p]) => [k, hue(p.color)]));

export class Show {
  private numbers = Array.from({ length: 6 }, () => new Float32Array(NUMBERS));
  private next = 0;
  private ticked = 9;
  private colors: THREE.Color[][];

  constructor(private night: Night, private sparks: Sparks, private town: TownView) {
    this.colors = night.plan.chapters.map((c) => FOLK[c.folk].colors.map(hue));
  }

  /** What burst and was struck since the last picture. */
  private take(): void {
    const { night: { lists: { bursts, pops }, age }, sparks } = this, own = this.colors[age], [x, y, z, n, left, what] = this.numbers;
    for (let i = 0; i < bursts.left.length; i++) {
      if (bursts.left[i] <= 0) continue;
      bursts.left[i] = 0;
      const { at } = bursts, bx = at.x[i], by = at.y[i], size = at.size[i], kind = at.hue[i];
      if (at.what[i]) {
        const fire = kind === 6;
        sparks.throw(fire ? 7 : 16, bx, by, 0.1, size * 0.5, size * (fire ? 3 : 2.5), 5, fire ? 0.16 : 0.24, 0.5, fire ? FIRE : "#8a7a6a", fire ? 1 : 0);
        if (fire) sparks.throw(4, bx, by, 0.1, size * 0.3, 2, 7, 0.2, 0.4, EMBERS, 1);
        this.flash(bx, by, size);
      } else if (kind === 5) sparks.throw(70, bx, by, 1.5, size, 5, 6, 0.3, 1.2, "#9a8a78", 0);
      else if (kind === 4) { for (const c of [own[0], own[1], WHITE, GREAT]) sparks.throw(60, bx, by, 0.8, 1, 8, 11, 0.26, 1.6, c, c === own[0] ? 0 : 1); }
      else { sparks.throw(kind === 2 ? 14 : 5, bx, by, 0.3, 0.2, 3.2, 5, 0.13 * size, 0.55, own[0], 0.25), sparks.throw(3, bx, by, 0.3, 0.2, 2.6, 6.5, 0.09 * size, 0.5, own[1], 1); }
    }
    for (let i = 0; i < pops.left.length; i++) {
      if (pops.left[i] <= 0) continue;
      pops.left[i] = 0;
      const k = pops.at.what[i];
      let free = -1;
      for (let j = 0; j < NUMBERS && free < 0; j++) if (left[j] <= 0) free = j;
      // (what happens to the hero is always told)
      if (free < 0 && k) free = this.next = (this.next + 1) % NUMBERS;
      if (free < 0) continue;
      x[free] = pops.at.x[i] + (Math.random() - 0.5) * 0.4, y[free] = pops.at.y[i] + (Math.random() - 0.5) * 0.4, z[free] = pops.at.z[i], n[free] = pops.at.n[i], left[free] = k ? STAYS * 1.6 : STAYS, what[free] = k;
    }
  }
  private flashes = Array.from({ length: 24 }, () => ({ x: 0, y: 0, r: 0, left: 0 }));
  private flash(x: number, y: number, r: number): void {
    const f = this.flashes.find((o) => o.left <= 0);
    if (f) f.x = x, f.y = y, f.r = r * 1.7, f.left = 0.22;
  }
  ticks(): void {
    this.ticked = 0;
  }

  /** The fence glows: a rail of light, flames on its posts; each gate stands between two tall torches, its way lit outward. */
  private walls(now: number): void {
    const { night, sparks: s } = this, { ground } = night, high = 1;
    ground.runs.forEach(({ ax, ay, bx, by, z }, i) => {
      // (what is drawn is lifted by the ground under its middle, which may be that of the tile beside)
      const mx = (ax + bx) / 2, my = (ay + by) / 2, up = z - ground.height(mx, my);
      s.bar(ax, ay, up + 0.08 + 0.64 * high, bx, by, up + 0.08 + 0.64 * high, 0.1, RAIL, 1);
      // (lying, the fence keeps only its line of light)
      if (i % 2 || high < 0.5) return;
      const flick = 0.2 + 0.04 * Math.sin(now * 11 + i * 2.3);
      s.cube(mx, my, up + 1.05, flick, FIRE, 1, now * 3 + i);
      s.stain(0, mx, my, 1.1, 1.1, 0, 0, RAIL, 0.3, up + 0.04);
    });
    for (const g of ground.gates) {
      const out = g.side ? 1 : -1, edge = g.y + out * 0.5, z = ground.height(g.x, g.y), warns = night.waves.warns && night.waves.gate === g.side && night.passing < 0;
      const hue = warns ? RED : GOLD, lift = (x: number, y: number) => z - ground.height(x, y);
      for (const side of [-1.25, 1.25]) {
        const x = g.x + side, up = lift(x, edge);
        s.bar(x, edge, up, x, edge + 0.001, up + 2.3, 0.3, DARK, 0);
        for (let k = 0; k < 3; k++) s.cube(x, edge, up + 0.5 + k * 0.7, 0.34, hue, 1);
        s.cube(x, edge, up + 2.6, 0.55 + 0.08 * Math.sin(now * 13 + side), warns ? RED : FIRE, 1, now * 4), s.cube(x, edge, up + 2.95, 0.28, GOLD, 1, -now * 6);
        s.stain(0, x, edge, 2.2, 2.2, 0, 0, hue, 0.7, up + 0.05);
      }
      s.bar(g.x - 1.25, edge, lift(g.x, edge) + 2.25, g.x + 1.25, edge, lift(g.x, edge) + 2.25, 0.16, hue, 1);
      // the way to it, from outside
      for (let k = 0; k < 4; k++) {
        const y = edge + out * (0.6 + k * 1.1), wave = 0.45 + 0.35 * Math.max(0, Math.sin(now * 3 + k));
        for (const side of [-0.95, 0.95]) s.stain(0, g.x + side, y, 0.55, 0.55, 0, 0, hue, wave, lift(g.x + side, y) + 0.05);
      }
    }
  }

  /** `px`: how large a number is on the picture. */
  draw(dt: number, now: number, px: number): void {
    const { night, sparks: s, town } = this, { lists, foes, hero } = night, { gems, hearts, bolts, shots, rings, fires, marks, arcs } = lists;
    this.take(), this.ticked += dt, this.walls(now);
    for (let i = 0; i < foes.n; i++) if (foes.kind[i] !== BOSS) s.stain(3, foes.x[i], foes.y[i], 0.26 * foes.size[i], 0.26 * foes.size[i], 0, 0, BLACK, 0.32, 0.02);
    for (let i = 0; i < gems.left.length; i++) {
      if (gems.left[i] <= 0) continue;
      const w = gems.at.worth[i], look = w >= 14 ? 3 : w >= 8 ? 2 : w >= 4 ? 1 : 0, bob = 0.22 + 0.07 * Math.sin(now * 4 + i), jump = Math.max(0, 0.5 - gems.at.age[i]) * 2 * gems.at.age[i] * 3;
      s.cube(gems.at.x[i], gems.at.y[i], bob + jump + (gems.at.flies[i] ? 0.4 : 0), [0.15, 0.2, 0.26, 0.36][look], GEMS[look], 1, now * 2.5 + i, 0.6);
      if (look > 1) s.stain(0, gems.at.x[i], gems.at.y[i], 0.9, 0.9, 0, 0, GEMS[look], 0.5);
    }
    for (let i = 0; i < hearts.left.length; i++) {
      if (hearts.left[i] <= 0) continue;
      const { x, y } = hearts.at, z = 0.5 + 0.1 * Math.sin(now * 5), a = facing.x, b = facing.y;
      for (const [u, v, k] of [[-0.13, 0.12, 0.2], [0.13, 0.12, 0.2], [0, 0, 0.26], [0, -0.16, 0.16]]) s.cube(x[i] + a * u, y[i] + b * u, z + v, k, HEART, 1, Math.atan2(b, a));
      s.stain(0, x[i], y[i], 1.2, 1.2, 0, 0, HEART, 0.6);
    }
    for (let i = 0; i < bolts.left.length; i++) {
      if (bolts.left[i] <= 0) continue;
      const { at } = bolts, x = at.x[i], y = at.y[i];
      if (at.what[i] === ARROW) {
        const dx = at.gx[i] - x, dy = at.gy[i] - y, d = Math.hypot(dx, dy) || 1, fire = at.fire[i] > 0, up = (0.45 - at.z[i]) / Math.max(0.6, d);
        s.cube(x, y, at.z[i], 0.09, fire ? FIRE : GOLD, 1, Math.atan2(dy, dx), Math.atan(up), 9);
        if (fire && Math.random() < 0.5) s.throw(1, x, y, at.z[i], 0.05, 0.5, 0.5, 0.1, 0.3, EMBERS, 1);
        continue;
      }
      if (bolts.left[i] > at.long[i]) continue;
      const t = 1 - bolts.left[i] / at.long[i], z = at.z[i] * (1 - t) + Math.sin(t * Math.PI) * 3.2 + 0.2;
      s.cube(x, y, z, 0.3, FIRE, 1, now * 9 + i, now * 7), s.stain(0, x, y, 0.9, 0.9, 0, 0, EMBERS, 0.5);
      if (Math.random() < 0.6) s.throw(1, x, y, z, 0.08, 0.4, 0.6, 0.15, 0.35, EMBERS, 1);
      s.stain(4, at.gx[i], at.gy[i], at.r[i] * (1.4 - 0.4 * t), at.r[i] * (1.4 - 0.4 * t), 0, 0.12, FIRE, 0.5 * t);
    }
    for (let i = 0; i < shots.left.length; i++) {
      if (shots.left[i] <= 0) continue;
      const { x, y } = shots.at;
      s.cube(x[i], y[i], 0.5, 0.26, SHOT, 1, now * 8, now * 5), s.cube(x[i] - shots.at.vx[i] * 0.05, y[i] - shots.at.vy[i] * 0.05, 0.5, 0.17, WHITE, 1, now * 6), s.stain(0, x[i], y[i], 0.9, 0.9, 0, 0, SHOT, 0.7);
    }
    for (let i = 0; i < rings.left.length; i++) {
      if (rings.left[i] <= 0) continue;
      const { x, y, r, far } = rings.at, fades = Math.min(1, (far[i] - r[i]) / 2 + 0.2), many = Math.min(110, Math.round(r[i] * 9));
      for (let k = 0; k < many; k++) {
        const a = k / many * 6.283, up = 0.18 + 0.22 * Math.abs(Math.sin(a * 7 + now * 9));
        s.cube(x[i] + Math.cos(a) * r[i], y[i] + Math.sin(a) * r[i], up * fades, 0.42 * fades, k % 3 ? WATER : FOAM, 0.75, a);
      }
      s.stain(4, x[i], y[i], r[i], r[i], 0, Math.min(0.9, 2.4 / Math.max(1, r[i])), WATER, 0.55 * fades);
    }
    for (let i = 0; i < fires.left.length; i++) {
      if (fires.left[i] <= 0) continue;
      const { x, y, r, long } = fires.at, k = Math.min(1, fires.left[i] * 2, (long[i] - fires.left[i]) * 5);
      s.stain(0, x[i], y[i], r[i] * 1.5, r[i] * 1.5, 0, 0, EMBERS, 0.8 * k);
      for (let n = 0; n < 6; n++) { const a = n * 2.4 + i, up = (now * 1.7 + n * 0.37 + i) % 1; s.cube(x[i] + Math.cos(a) * r[i] * 0.6 * (n % 3) / 2, y[i] + Math.sin(a) * r[i] * 0.6 * (n % 3) / 2, up * 0.9, 0.26 * (1 - up) * k, n % 2 ? FIRE : EMBERS, 1, a + now); }
    }
    for (let i = 0; i < marks.left.length; i++) {
      if (marks.left[i] <= 0) continue;
      const { at } = marks, share = 1 - marks.left[i] / at.whole[i];
      if (at.shape[i] === CIRCLE) s.stain(1, at.x[i], at.y[i], at.r[i], at.r[i], 0, share, RED, 0.75, 0.05);
      else s.stain(2, at.x[i] + Math.cos(at.look[i]) * at.long[i] / 2, at.y[i] + Math.sin(at.look[i]) * at.long[i] / 2, at.long[i] / 2, at.r[i], at.look[i], share, RED, 0.75, 0.05);
    }
    for (let i = 0; i < arcs.left.length; i++) {
      if (arcs.left[i] <= 0) continue;
      const { ax, ay, az, bx, by, bz } = arcs.at, thick = 0.24 * Math.min(1, arcs.left[i] / 0.14), n = 5, wild = 0.35;
      let x = ax[i], y = ay[i], z = az[i];
      for (let k = 1; k <= n; k++) {
        const t = k / n, j = k < n ? wild : 0, u = ax[i] + (bx[i] - ax[i]) * t + (Math.random() - 0.5) * j, v = ay[i] + (by[i] - ay[i]) * t + (Math.random() - 0.5) * j, w = az[i] + (bz[i] - az[i]) * t + (Math.random() - 0.5) * j;
        s.bar(x, y, z, u, v, w, thick, k % 2 ? BOLT : WHITE, 1), x = u, y = v, z = w;
      }
      s.stain(0, bx[i], by[i], 1.5, 1.5, 0, 0, BOLT, arcs.left[i] * 3);
    }
    for (const f of this.flashes) if (f.left > 0) f.left -= dt, s.stain(0, f.x, f.y, f.r, f.r, 0, 0, FIRE, Math.max(0, f.left * 5)), s.stain(4, f.x, f.y, f.r * (1 - f.left * 2), f.r * (1 - f.left * 2), 0, 0.25, GOLD, Math.max(0, f.left * 3));
    this.gifts(now), this.powers(dt, now);
    this.pairs(now);
    for (const b of night.blocks) if (b.life < b.whole) this.bar(b.x, b.y, town.tallOf(b.cells, b.x, b.y) + 0.7, b.life / b.whole, 1.3);
    const { heart } = night;
    if (heart.hit < 4) this.bar(heart.x, heart.y, town.tallOf([heart.x - 0.5, heart.y - 0.5], heart.x, heart.y) + 1.2, heart.life / heart.whole, 2.2);
    else s.stain(4, heart.x, heart.y, 2.6 + 0.2 * Math.sin(now * 3), 2.6 + 0.2 * Math.sin(now * 3), 0, 0.14, GOLD, 0.6, 0.05);
    if (hero.swing < 0.24 && night.over !== "lost") {
      const t = hero.swing / 0.2, raging = night.effects.fury.left > 0, open = raging ? 6.3 : HERO.blade.open, reach = HERO.blade.reach * (raging ? BONUS.fury.reach : 1), blade = raging ? FURY : GOLD;
      for (let k = 0; k < 13; k++) {
        const u = t * 1.5 - k * 0.055;
        if (u < 0 || u > 1) continue;
        const a = hero.aim + (u - 0.5) * open * 1.15, size = (raging ? 0.6 : 0.34) * (1 - k / 14);
        s.cube(hero.x + Math.cos(a) * reach * 0.86, hero.y + Math.sin(a) * reach * 0.86, 0.55, size, k < 3 ? WHITE : blade, 1, a), s.cube(hero.x + Math.cos(a) * reach * 0.62, hero.y + Math.sin(a) * reach * 0.62, 0.55, size * 0.7, blade, 1, a);
      }
    }
    const [x, y, z, n, left, what] = this.numbers;
    for (let i = 0; i < NUMBERS; i++) {
      if (left[i] <= 0) continue;
      left[i] -= dt;
      const long = what[i] ? STAYS * 1.6 : STAYS, t = 1 - left[i] / long, big = what[i] ? 1.5 : n[i] > 40 ? 1.25 : 1, k = t < 0.15 ? 0.6 + t * 4 : 1.2 - 0.3 * t;
      s.number(x[i], y[i], z[i] + 0.4 + t * 0.9, n[i], px * big * k * 0.75, what[i] === HURT ? RED : what[i] === HEAL ? HEALS : n[i] > 40 ? GREAT : NUMBER, t > 0.75 ? 4 - 4 * t : 1, what[i] === HEAL ? 10 : what[i] === HURT ? 11 : -1);
    }
  }
  /** What one walks to (ring and beam, its badge is over them: hud.ts), the turrets on the streets, the one carried. */
  private gifts(now: number): void {
    const { night, sparks: s } = this, { hero } = night;
    night.pickups.forEach((p, i) => {
      const c = PICK[p.kind], bob = Math.sin(now * 4 + i), r = 0.95 + 0.12 * bob;
      s.stain(4, p.x, p.y, r, r, 0, 0.3, c, 1, 0.06), s.stain(0, p.x, p.y, 1.5, 1.5, 0, 0, c, 0.7, 0.05);
      s.bar(p.x, p.y, 0, p.x, p.y + 0.001, 2.2, 0.09, c, 1);
      const known = SIGNS[PICKS[p.kind].label];
      if (known) raise(known, p.x, p.y, 0, now, (x, y, z, size, turn) => s.cube(x, y, z, size * 1.5, c, 1, turn), 0.14);
      else s.cube(p.x, p.y, 0.55 + 0.12 * bob, 0.42, c, 1, now * 3 + i), s.cube(p.x, p.y, 0.55 + 0.12 * bob, 0.24, WHITE, 1, -now * 4);
    });
    for (const t of night.turrets) {
      const i = night.foes.nearest(t.x, t.y, 8);
      this.turret(t.kind, t.x, t.y, 0, 1.35, i < 0 ? now : Math.atan2(night.foes.y[i] - t.y, night.foes.x[i] - t.x), now);
      const c = PICK[t.kind];
      s.stain(4, t.x, t.y, 0.85, 0.85, 0, 0.22, c, 0.9, 0.05), s.stain(0, t.x, t.y, 1.4, 1.4, 0, 0, c, 0.45, 0.04);
      if (t.life < t.whole - 1) this.bar(t.x, t.y, 2.1, t.life / t.whole, 0.7);
    }
    const c = night.carried;
    if (!c) return;
    this.turret(c.kind, hero.x, hero.y, 1.75 + 0.08 * Math.sin(now * 5), 0.65, now * 2, now);
    if (night.action === "drop") s.stain(4, Math.floor(hero.x) + 0.5, Math.floor(hero.y) + 0.5, 0.8, 0.8, 0, 0.35, GO, 1, 0.07);
  }
  /** A turret of one tile: a bright toy on a dark foot, a crossbow or a brazier. */
  private turret(kind: TurretKind, x: number, y: number, z: number, k: number, aim: number, now: number): void {
    const { sparks: s } = this, c = PICK[kind];
    s.cube(x, y, z + 0.14 * k, 0.72 * k, DARK, 0), s.cube(x, y, z + 0.5 * k, 0.44 * k, STEEL, 0.5, Math.PI / 4), s.cube(x, y, z + 0.9 * k, 0.5 * k, c, 1, aim);
    if (kind === "arrow") {
      const dx = Math.cos(aim) * 0.6 * k, dy = Math.sin(aim) * 0.6 * k;
      s.bar(x, y, z + 0.95 * k, x + dx, y + dy, z + 0.95 * k, 0.16 * k, WHITE, 1), s.bar(x - dy * 0.7, y + dx * 0.7, z + 1.18 * k, x + dy * 0.7, y - dx * 0.7, z + 1.18 * k, 0.14 * k, c, 1);
    } else { for (let n = 0; n < 3; n++) { const up = (now * 1.8 + n / 3) % 1; s.cube(x + Math.cos(n * 2.1) * 0.12, y + Math.sin(n * 2.1) * 0.12, z + (1.2 + up * 0.7) * k, 0.3 * (1 - up) * k, n ? FIRE : GOLD, 1, now * 6 + n); } }
  }
  private pulses: { kind: string; t: number }[] = [];
  pulse(kind: string): void {
    this.pulses.push({ kind, t: 0 });
  }
  /** The bonuses that act: the aura and the fury about the hero, the ice on all, the wave of the magnet, the care. */
  private powers(dt: number, now: number): void {
    const { night, sparks: s } = this, { hero, foes } = night, { aura, fury, freeze } = night.effects;
    if (aura.left > 0) {
      const r = aura.r, fade = Math.min(1, aura.left);
      s.stain(4, hero.x, hero.y, r, r, 0, 0.25, AURA, fade, 0.07), s.stain(0, hero.x, hero.y, r, r, 0, 0, AURA, 0.35 * fade, 0.06);
      for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283 + now * 3; s.cube(hero.x + Math.cos(a) * r, hero.y + Math.sin(a) * r, 0.5 + 0.35 * Math.sin(a * 3 + now * 5), 0.28 * fade, k % 2 ? AURA : WHITE, 1, a); }
    }
    if (fury.left > 0) {
      s.stain(0, hero.x, hero.y, 2.2, 2.2, 0, 0, FURY, 0.8, 0.06);
      if (Math.random() < 0.8) s.throw(2, hero.x, hero.y, 0.5, 0.4, 0.6, 3, 0.16, 0.4, FURY, 1);
    }
    if (freeze.left > 0) for (let i = 0; i < Math.min(foes.n, 160); i++) if (foes.kind[i] !== BOSS) s.cube(foes.x[i], foes.y[i], 0.95 * foes.size[i], 0.24, ICE, 1, i), s.stain(0, foes.x[i], foes.y[i], 0.7, 0.7, 0, 0, ICE, 0.55);
    for (const p of this.pulses) {
      p.t += dt;
      const t = p.t / 0.9;
      if (p.kind === "magnet") {
        for (let k = 0; k < 3; k++) { const r = 11 * (1 - (t * 1.6 + k / 3) % 1); s.stain(4, hero.x, hero.y, r, r, 0, 0.12, MAGNET, 1 - t, 0.08); }
      } else if (p.kind === "heal") {
        for (let k = 0; k < 8; k++) {
          const a = k / 8 * 6.283, x = hero.x + Math.cos(a) * 1.3, y = hero.y + Math.sin(a) * 1.3, z = 0.3 + t * 2.4;
          s.bar(x, y, z - 0.22, x, y + 0.001, z + 0.22, 0.14, GO, 1), s.bar(x - facing.x * 0.22, y - facing.y * 0.22, z, x + facing.x * 0.22, y + facing.y * 0.22, z, 0.14, GO, 1);
        }
        s.stain(4, hero.x, hero.y, 1 + t * 3, 1 + t * 3, 0, 0.3, GO, 1 - t, 0.08);
      } else if (p.kind !== "storm") s.stain(4, hero.x, hero.y, 0.5 + t * 7, 0.5 + t * 7, 0, 0.2, PICK[p.kind], 1 - t, 0.08);
    }
    this.pulses = this.pulses.filter((p) => p.t < 0.9);
  }
  /** Neighbours that work together: what goes from one to the other, over the roofs. */
  private pairs(now: number): void {
    const { night: { blocks }, sparks: s, town } = this;
    for (const a of blocks) {
      if (!a.paired) continue;
      for (const { of } of PAIRS) {
        if (a.power !== of[0]) continue;
        const b = blocks.find((o) => o.power === of[1] && Math.hypot(o.x - a.x, o.y - a.y) <= NEAR);
        if (!b) continue;
        const za = town.tallOf(a.cells, a.x, a.y), zb = town.tallOf(b.cells, b.x, b.y);
        for (let k = 0; k < 8; k++) {
          const t = (k / 8 + now * 0.18) % 1;
          this.own.set(PICKS[GIVES[of[k % 2]]].color), s.cube(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, za + (zb - za) * t + Math.sin(t * Math.PI) * 2.2, 0.14, this.own, 1, now * 3 + k);
        }
      }
    }
  }
  private own = new THREE.Color();
  private bar(bx: number, by: number, z: number, k: number, w: number): void {
    const { sparks: s } = this, { x, y } = facing;
    w *= 0.7;
    s.bar(bx - x * w, by - y * w, z, bx + x * w, by + y * w, z, 0.13, DARK, 1);
    // (a hair nearer than its case)
    s.bar(bx - x * (w - 0.06), by - y * (w - 0.06), z + 0.04, bx + x * (w * (2 * k - 1)), by + y * (w * (2 * k - 1)), z + 0.04, 0.12, k < 0.4 ? RED : LIFE, 1);
  }
  /** The night is won. */
  firework(): void {
    const a = Math.random() * 6.283, r = Math.random() * 9;
    this.sparks.throw(46, Math.cos(a) * r, Math.sin(a) * r, 7 + Math.random() * 4, 0.2, 7, 5, 0.22, 1.5, new THREE.Color().setHSL(Math.random(), 0.9, 0.65), 1);
  }
}
