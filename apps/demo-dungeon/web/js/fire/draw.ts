/**
 * A fire on the screen: flames, smoke and water in cubes, what is charred, wet or felled told to the shader of the ground
 * and of the houses tile by tile, the light of the flames by night, the people, and tall lights over all there is to do.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Bubble, Cubes, DIGITS, lend, type Lent } from "../beasts/effects.ts";
import type { Beast } from "../beasts/arena.ts";
import { Player } from "../player.ts";
import { type Blaze, type Cell, type Folk, JET, ROW, WAVE } from "./blaze.ts";
import { GIFTS } from "./gifts.ts";
import { chance } from "../shared/chance.ts";
import { facing } from "../shared/facing.ts";
import { Guide, LOOKS, type Sought } from "../shared/guide.ts";

/** What each tall light means; the menus say the same. */
export const LIGHTS = { fire: "#ff4a3a", people: LOOKS.fire, water: "#8fd8ff", current: "#ffe14d", gate: LOOKS.fire };
/** Tiles from which a well and a breaker show, in an arena. */
const NEARBY = 9;
/** Tiles the light of a flame reaches, by night. */
const GLOW = 3;
/** How the people are dressed, one after the other. */
const DRESS = [{ sleeve: "#4a7fb0", belly: "#4a7fb0", hair: "#5a3a24" }, { sleeve: "#b0564a", belly: "#b0564a", hair: "#d9b05a" }, { sleeve: "#5f9c46", belly: "#5f9c46", hair: "#2b2320" }, { sleeve: "#8a5fb0", belly: "#8a5fb0", hair: "#a8a8b0" }];
/** The colours of what is won. */
const PARTY = ["#ffe14d", "#7dff9a", "#6fc0ff", "#ff8ac6", "#ffffff"];
/** A number between 0 and 1 that is always the same for these two. */

export class Brigade {
  readonly group = new THREE.Group();
  /** Tile by tile: how charred, how it glows, how wet; and whether what stood there is gone. */
  readonly marks: THREE.DataTexture;
  readonly light: THREE.DataTexture;
  private solid: Cubes;
  private bright: Cubes;
  private smoke: Cubes;
  /** What there is to do, seen over and through all. */
  private beacons: Cubes;
  private folk = new Map<number, { body: Player; posed: Pick<Beast, "x" | "y" | "z" | "lift" | "emoji" | "said" | "role">; bubble: Bubble }>();
  private named = new Map<string, THREE.Color>();
  private hot = ["#fff3b0", "#ffd45e", "#ffb03a", "#f98a2b", "#ee5a24", "#b8321c"].map((c) => new THREE.Color(c));
  private cold = ["#ffffff", "#d8f6ff", "#aee9ff", "#7fd3ff", "#5bb8ef", "#3f8fd0"].map((c) => new THREE.Color(c));
  private was = 0;
  private lit = -1;
  /** Not where another one leads (grand/view.ts). */
  private guide: Guide | null;

  constructor(readonly blaze: Blaze, private born: number, private lent?: Lent) {
    this.solid = lent ? lend(lent.solid) : new Cubes(new THREE.MeshLambertMaterial());
    this.bright = lent ? lend(lent.bright) : new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.82, depthWrite: false }));
    this.smoke = lent ? lend(lent.smoke) : new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.24, depthWrite: false }));
    this.beacons = lent ? lend(lent.beacons) : new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthTest: false, depthWrite: false }));
    this.guide = lent ? null : new Guide(blaze.grid, blaze.ground);
    const { w, h } = blaze.grid, map = (size: number, format: THREE.PixelFormat) => {
      const t = new THREE.DataTexture(new Uint8Array(w * h * size), w, h, format);
      t.magFilter = t.minFilter = THREE.LinearFilter, t.unpackAlignment = 1;
      return t;
    };
    this.marks = map(4, THREE.RGBAFormat), this.light = map(1, THREE.LuminanceFormat);
    this.bright.mesh.renderOrder = 3, this.smoke.mesh.renderOrder = 4, this.beacons.mesh.renderOrder = 8;
    this.group.add(this.solid.mesh, this.bright.mesh, this.smoke.mesh, this.beacons.mesh);
    if (this.guide) this.group.add(this.guide.group);
  }
  private color(hex: string): THREE.Color {
    const had = this.named.get(hex) ?? new THREE.Color(hex);
    this.named.set(hex, had);
    return had;
  }

  draw(clock: number): void {
    const { blaze: b, solid, bright, smoke, beacons } = this, dt = Math.min(0.1, Math.max(0, b.time - this.was));
    this.was = b.time;
    for (const c of [solid, bright, smoke, beacons, this.guide]) c?.start();
    if (clock >= this.born) {
      this.paint(dt);
      for (let i = 0; i < b.cells.length; i++) this.flame(b.cells[i], i);
      this.things();
      if (b.hero) this.near();
      if (b.won) this.party();
      for (const f of b.flashes) this.flash(f);
      // the points jump out, rise, and shrink away
      for (const p of b.pops) this.number(p.points, p.x, p.y, p.z + 0.5 + 1.8 * (1 - (1 - p.age / 1.1) ** 2), this.color(p.big ? "#7dff9a" : p.points > 30 ? "#ff9a2e" : p.points > 10 ? "#ffe14d" : "#ffffff"), (p.big ? 0.2 : 0.11) * Math.min(1, p.age * 9, (1.1 - p.age) * 4));
    }
    b.folk.forEach((f, i) => this.person(f, i, dt));
    for (const c of [solid, bright, smoke, beacons, this.guide]) c?.end();
  }

  /** The two maps the shader reads. */
  private paint(dt: number): void {
    const { blaze: b, marks, light } = this, { w, h } = b.grid, m = marks.image.data as unknown as Uint8Array;
    m.fill(0);
    for (const c of b.cells) {
      const o = c.at * 4;
      m[o] = 255 * (c.state === "ash" ? 1 : c.state === "fire" ? 0.75 * (1 - c.left) + 0.15 * c.fire : c.left < 1 ? 0.75 * (1 - c.left) : 0);
      m[o + 1] = 255 * (c.state === "fire" ? 0.35 + 0.65 * c.fire : c.coals > 0 ? 0.35 + 0.3 * Math.sin(b.time * 8) : c.heat * 0.4);
      m[o + 2] = c.foam ? 255 : Math.min(1, c.wet / 3) * 130;
      m[o + 3] = c.state === "gone" ? 255 : 0;
    }
    marks.needsUpdate = true;
    // (the light a few times a second)
    if ((this.lit -= dt) > 0) return;
    this.lit = 0.08;
    const l = light.image.data as unknown as Uint8Array, add = (x: number, y: number, k: number) => {
      const cx = Math.floor(x) - b.grid.x, cy = Math.floor(y) - b.grid.y;
      for (let dy = -GLOW; dy <= GLOW; dy++) for (let dx = -GLOW; dx <= GLOW; dx++) {
        const u = cx + dx, v = cy + dy, far = Math.hypot(dx, dy) / (GLOW + 0.6);
        if (u >= 0 && v >= 0 && u < w && v < h && far < 1) l[v * w + u] = Math.min(255, l[v * w + u] + 255 * k * (1 - far) ** 2);
      }
    };
    l.fill(0);
    b.cells.forEach((c, i) => c.state === "fire" && add(c.x, c.y, c.fire * (0.75 + 0.25 * Math.sin(b.time * 9 + i))));
    if (b.hero) add(b.hero.x, b.hero.y, 0.7);
    for (const p of b.wells) add(p.x, p.y, 0.5);
    light.needsUpdate = true;
  }

  private flame(c: Cell, i: number): void {
    const { blaze: b, bright } = this, { time, wind } = b;
    if (c.coals > 0) for (let k = 0; k < 3; k++) bright.add(c.x + chance(i, k) - 0.5, c.y + chance(i, k + 9) - 0.5, c.z + c.top * chance(i, k + 5) + 0.15, 0.16, 0.16, this.color("#b06cff"), time * 3 + k);
    if (c.state !== "fire") {
      if (c.state === "ash" && c.lot >= 0 && i % 5 === 0) this.puff(c, i, 0.4, time * 0.16);
      return;
    }
    const low = c.top < 0.3, n = low ? 3 : 3 + Math.round(c.fire * 4), hot = b.has("freeze") ? this.cold : this.hot, wx = Math.cos(wind.angle) * wind.force, wy = Math.sin(wind.angle) * wind.force;
    for (let k = 0; k < n; k++) {
      // each cube goes up from its place, smaller and darker, and begins again elsewhere
      const beat = time * (0.8 + 0.7 * chance(i, k + 40)) + chance(i, k), u = b.has("freeze") ? chance(i, k) : beat % 1, turn = Math.floor(beat);
      const from = low ? 0 : c.top * (0.25 + 0.75 * chance(i + turn, k + 20)), size = (low ? 0.24 : 0.42) * (1 - u * 0.75) * (0.35 + 0.65 * c.fire);
      const x = c.x + (chance(i + turn, k + 60) - 0.5) * 1.15 + wx * u * u * 0.8, y = c.y + (chance(i + turn, k + 80) - 0.5) * 1.15 + wy * u * u * 0.8;
      bright.add(x, y, c.z + from + 0.1 + u * (low ? 0.6 : 1.5) * (0.4 + 0.6 * c.fire), size, size * 1.35, hot[Math.min(5, Math.floor(u * 4.4 + chance(k, i) * 1.6))], beat * 2);
    }
    if (!low && i % 2 === 0) this.puff(c, i, c.fire, time * 0.32);
  }
  private puff(c: Cell, i: number, k: number, beat: number): void {
    const { wind } = this.blaze, u = (beat + chance(i, 3)) % 1, d = u * (0.6 + 2.4 * wind.force);
    this.smoke.add(c.x + Math.cos(wind.angle) * d, c.y + Math.sin(wind.angle) * d, c.z + c.top + 0.6 + u * 2.6, (0.35 + 0.75 * u) * k * Math.min(1, (1 - u) * 3), (0.35 + 0.75 * u) * k * Math.min(1, (1 - u) * 3), this.color(u < 0.4 ? "#4a4648" : "#77757a"), u * 3 + i);
  }

  private ring(x: number, y: number, z: number, r: number, n: number, size: number, c: THREE.Color, share = 1, spin = 0): void {
    for (let i = 0; i < n * share; i++) {
      const a = spin + i / n * 2 * Math.PI;
      this.bright.add(x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.08, size, 0.05, c, a);
    }
  }
  /** A tall light with a stone that turns on top. */
  private beacon(x: number, y: number, z: number, tall: number, hex: string, wide = 0.4): void {
    const { beacons } = this, { time } = this.blaze, c = this.color(hex), white = this.color("#ffffff"), top = z + tall + 0.5 + 0.12 * Math.sin(time * 2.5);
    beacons.add(x, y, z + tall / 2, wide, tall, c), beacons.add(x, y, z + tall / 2, wide * 0.36, tall, white);
    beacons.add(x, y, top, wide * 2, wide * 2, c, time * 1.6), beacons.add(x, y, top, wide, wide, white, time * 1.6);
  }
  private number(n: number, x: number, y: number, h: number, color: THREE.Color, cell = 0.15): void {
    const text = String(n), wide = text.length * 4 - 1;
    [...text].forEach((d, k) => [...DIGITS[Number(d)]].forEach((dot, i) => {
      const u = (k * 4 + i % 3 - (wide - 1) / 2) * cell, a = Math.atan2(facing.y, facing.x);
      if (dot === "#") this.beacons.add(x + u * facing.x, y + u * facing.y, h + (4 - Math.floor(i / 3)) * cell, cell, cell, color, a);
    }));
  }

  private things(): void {
    const { blaze: b, solid, bright } = this, { time, hero } = b, stone = this.color("#8d8f98"), dark = this.color("#3a3f4a"), water = this.color(LIGHTS.water), pale = this.color("#bfe6ff"), white = this.color("#ffffff");
    const thirsty = !!hero && hero.water < 0.3;
    for (const p of b.wells) {
      for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * Math.PI; solid.add(p.x + Math.cos(a) * 0.55, p.y + Math.sin(a) * 0.55, p.z + 0.13, 0.32, 0.26, stone, a); }
      bright.add(p.x, p.y, p.z + 0.14, 0.8, 0.06, water, 0.4), bright.add(p.x, p.y, p.z + 0.3 + 0.08 * Math.sin(time * 4), 0.18, 0.4, pale, time);
      // (a full tank asks for no well)
      if (thirsty || hero && hero.water < 0.7 && Math.hypot(p.x - hero.x, p.y - hero.y) < NEARBY) this.guide?.sign({ look: "fire", what: "water", x: p.x, y: p.y, z: p.z }, time);
    }
    for (const s of b.switches) {
      const on = !s.off, lit = this.color(on ? LIGHTS.current : "#4a9e5c");
      solid.add(s.x, s.y, s.z + 0.35, 0.16, 0.7, dark), solid.add(s.x, s.y, s.z + 0.8, 0.42, 0.44, dark, Math.PI / 4), bright.add(s.x, s.y, s.z + 1.06, 0.3, 0.1, lit, Math.PI / 4);
      if (!on) continue;
      this.ring(s.x, s.y, s.z, 0.7, 14, 0.1, lit, 1, time);
      if (s.held > 0) this.ring(s.x, s.y, s.z, 0.95, 24, 0.16, white, s.held);
      if (!this.lent && b.cells.some((c) => c.lot === s.lot && c.state === "fire")) this.beacon(s.x, s.y, s.z, 5.5, LIGHTS.current);
    }
    const red = this.color("#d23c2e"), steel = this.color("#e8e4da");
    for (const f of b.fuses) if (f.barrel && !f.done) {
      // it swells and trembles before it goes
      const k = f.lit ? 1 - f.left / f.whole : 0, wide = 0.56 * (1 + 0.18 * k * Math.abs(Math.sin(time * 14))), x = f.x + 0.05 * k * Math.sin(time * 60);
      for (const a of [0, Math.PI / 4]) solid.add(x, f.y, f.z + 0.35, wide, 0.7, red, a);
      for (const h of [0.16, 0.54]) for (const a of [0, Math.PI / 4]) solid.add(x, f.y, f.z + h, wide * 1.08, 0.07, steel, a);
      solid.add(x, f.y, f.z + 0.73, 0.14, 0.08, dark);
    }
    for (const f of b.fuses) {
      if (f.done || !f.lit) continue;
      const k = 1 - f.left / f.whole, beat = 0.5 + 0.5 * Math.sin(time * (4 + 14 * k)), hot = this.color(beat > 0.5 ? "#ffffff" : LIGHTS.fire);
      this.number(Math.ceil(f.left), f.x, f.y, f.z + f.top + 1.4, hot);
      if (!f.rocket) this.ring(f.x, f.y, f.z, 2.9 + Math.sqrt(f.cells.length) / 2, 46, 0.16, this.color(LIGHTS.fire), 1, time * 0.4);
    }
    // where the next fire starts
    for (const l of b.later) if (l.told) { const c = b.cells[l.at]; this.beacon(c.x, c.y, c.z + c.top, 6, LIGHTS.fire, 0.35 + 0.12 * Math.sin(time * 9)); }
    for (const e of b.embers) {
      const u = e.age / e.long, x = e.x + (e.tx - e.x) * u, y = e.y + (e.ty - e.y) * u, to = b.cells[e.to], z = to ? to.z + to.top : b.ground(e.tx, e.ty), h = e.h + (z - e.h) * u + 7 * u * (1 - u);
      solid.add(x, y, h, 0.3, 0.05, this.color("#efe6cf"), time * 7), bright.add(x, y, h + 0.08, 0.24, 0.2, this.hot[2], time * 9);
      this.ring(e.tx, e.ty, z, 0.75 - 0.5 * u, 10, 0.1, this.color(LIGHTS.fire));
    }
    for (const g of b.gifts) {
      if (g.away > 0) continue;
      const { sign, color } = GIFTS[g.id], tint = this.color(color), a = Math.atan2(facing.y, facing.x) + Math.sin(time * 1.6) * 0.4, c = Math.cos(a), s = Math.sin(a), cell = 0.095;
      sign.forEach((row, j) => [...row].forEach((on, i) => on === "#" && solid.add(g.x + c * (i - 3) * cell, g.y + s * (i - 3) * cell, g.z + 0.5 + 0.07 * Math.sin(time * 3) + (6 - j) * cell, cell, cell, tint, a)));
      this.ring(g.x, g.y, g.z, 0.75, 14, 0.12, tint, 1, time);
    }
    if (b.has("helper")) {
      const { x, y, z, on } = b.helper;
      solid.add(x, y, z, 0.5, 0.3, stone, time), solid.add(x, y, z + 0.24, 0.95, 0.05, dark, time * 14), bright.add(x, y, z - 0.18, 0.34, 0.12, water, time);
      if (on >= 0) for (let i = 0; i < 9; i++) { const u = (time * 2 + i / 9) % 1; bright.add(x + (chance(i, 1) - 0.5) * u, y + (chance(i, 2) - 0.5) * u, z - 0.2 - u * 1.5, 0.13, 0.22, pale); }
    }
    if (b.folk.some((f) => f.state === "follows" || f.state === "flees")) this.guide?.sign({ look: "fire", what: "out", ...b.gate }, time), this.ring(b.gate.x, b.gate.y, b.gate.z, 1.8, 30, 0.18, this.color(LIGHTS.gate), 1, time);
  }

  /** What is about the player: its jet, what it wears, the way to go. */
  private near(): void {
    const { blaze: b, bright } = this, hero = b.hero!, { time } = b, z = b.ground(hero.x, hero.y), white = this.color("#ffffff"), water = this.color("#6fc0ff"), pale = this.color("#d6efff");
    // the flame the water goes to, or would
    const on = b.cells[hero.on];
    if (on && !hero.back) {
      const r = 0.62 + 0.07 * Math.sin(time * 7), tint = hero.sprays ? white : this.color(LIGHTS.water), size = hero.sprays ? 0.17 : 0.11;
      for (let i = 0; i < 12; i++) { const a = time * 1.5 + i / 12 * 2 * Math.PI; this.beacons.add(on.x + Math.cos(a) * r, on.y + Math.sin(a) * r, on.z + on.top + 0.15, size, size, tint, a); }
    }
    if (hero.sprays) {
      const c = Math.cos(hero.look), s = Math.sin(hero.look), foam = b.has("foam"), n = !on ? 16 : b.has("jet") ? 150 : 115;
      // it falls on its flame, and bursts there
      const far = on ? Math.hypot(on.x - hero.x, on.y - hero.y) : b.reach, end = on ? on.z + on.top * 0.6 - z : 0;
      for (let i = 0; i < n; i++) {
        const u = (time * 2.6 + chance(i, 7)) % 1, d = 0.35 + u * (far - 0.35), side = (chance(i, 11) - 0.5) * 2 * Math.tan(JET.open * 0.7) * d * u * (on ? 0.5 : 0.12);
        const x = hero.x + c * d - s * side, y = hero.y + s * d + c * side, size = on ? 0.17 + 0.2 * u : 0.05 + 0.03 * u;
        bright.add(x, y, z + 0.55 * b.scale + ((on ? 2.6 : 1.2) + Math.max(0, end)) * u * (1 - u) + (end - 0.55 * b.scale + (on ? 0.2 : 0.05)) * u, size, size, foam ? white : i % 3 ? water : pale, i);
      }
    }
    if (hero.sprays && on) for (let i = 0; i < 40; i++) {
      const u = (time * 2.2 + chance(i, 21)) % 1, a = chance(i, 22) * 6.283, d = u * 1.5;
      bright.add(on.x + Math.cos(a) * d, on.y + Math.sin(a) * d, on.z + on.top * 0.6 + 0.2 + 3 * u * (1 - u), 0.32 * (1 - u), 0.32 * (1 - u), i % 3 ? water : white, i);
    }
    // so many flames in a row; the great wave is ready
    if (hero.combo > 2 && hero.row < ROW) this.number(hero.combo, hero.x, hero.y, z + 1.5 + 0.4 * Math.max(0, 1 - hero.row * 5), this.color(hero.combo > 9 ? "#ff9a2e" : "#ffe14d"));
    if (hero.power >= 1 && !hero.back) for (let i = 0; i < 14; i++) { const a = time * 3 + i / 14 * 2 * Math.PI; bright.add(hero.x + Math.cos(a) * 0.7, hero.y + Math.sin(a) * 0.7, z + 0.1 + (time * 1.4 + i / 14 * 3) % 1, 0.1, 0.18, this.color("#ffd23c"), a); }
    for (const [id, tint] of [["coat", "#ff9a4d"], ["shield", GIFTS.shield.color], ["boots", "#ffe14d"], ["foam", "#ffffff"], ["jet", "#bfe6ff"]] as const) if (b.has(id)) this.ring(hero.x, hero.y, z, 0.5, 8, 0.1, this.color(tint), 1, time * 4 + tint.charCodeAt(1));
    // how hot it gets
    if (hero.life < 0.95 && !hero.back) this.ring(hero.x, hero.y, z, 0.66, 20, 0.12, this.color(hero.life < 0.4 ? LIGHTS.fire : "#ffd23c"), hero.life);
    if (b.has("rain")) for (let i = 0; i < 170; i++) {
      const u = (time * 1.7 + chance(i, 1)) % 1;
      bright.add(hero.x + (chance(i, 2) - 0.5) * 26, hero.y + (chance(i, 3) - 0.5) * 26, z + 9 * (1 - u), 0.05, 0.5, water);
    }
    if (b.won || b.dead || hero.back > 0 || this.lent) return;
    // toward the gate with people behind, the well when dry, those who call, the fire
    const by = <T extends { x: number; y: number }>(all: T[]) => all.reduce<T | null>((a, o) => !a || Math.hypot(o.x - hero.x, o.y - hero.y) < Math.hypot(a.x - hero.x, a.y - hero.y) ? o : a, null);
    const calls = b.folk.filter((f) => f.state === "calls").map((f) => f.door), band = b.folk.filter((f) => f.state === "follows").length;
    const flame = by(b.cells.filter((c) => c.state === "fire" || c.coals > 0)), call = by(calls), at = (o: { x: number; y: number }, what?: Sought["what"], up = 0): Sought => ({ look: "fire", ...(what && { what }), x: o.x, y: o.y, z: b.ground(o.x, o.y) + up });
    const goal = hero.water <= 0.02 && b.wells.length ? at(by(b.wells)!, "water") : band >= 3 || (band && !calls.length) ? at(b.gate, "out") : call ? at(call, "person", 0.7) : flame ? at(flame, undefined, flame.top) : null;
    if (goal) this.guide?.lead(hero, goal, time);
  }

  /** All is out: rockets over the quarter, one after the other. */
  private party(): void {
    const { time, hero } = this.blaze;
    for (let k = 0; k < 5; k++) {
      const beat = time * 0.7 + k / 5, u = beat % 1, turn = Math.floor(beat) * 5 + k, x = hero!.x + (chance(turn, 1) - 0.5) * 12, y = hero!.y + (chance(turn, 2) - 0.5) * 12, high = this.blaze.ground(hero!.x, hero!.y) + 5 + 3 * chance(turn, 3), tint = this.color(PARTY[turn % PARTY.length]);
      if (u < 0.35) { this.beacons.add(x, y, high * u / 0.35, 0.14, 0.7, this.color("#ffffff")); continue; }
      const v = (u - 0.35) / 0.65, r = 2.6 * (1 - (1 - v) ** 3);
      for (let i = 0; i < 40; i++) {
        const up = 1 - 2 * (i + 0.5) / 40, a = i * 2.4, flat = Math.sqrt(1 - up * up);
        this.beacons.add(x + Math.cos(a) * flat * r, y + Math.sin(a) * flat * r, high + up * r - v * v * 1.6, 0.24 * (1 - v), 0.24 * (1 - v), tint, a);
      }
    }
  }

  private flash({ kind, x, y, z, r, age, long }: Blaze["flashes"][number]): void {
    const { bright, smoke } = this, u = age / long, white = this.color("#ffffff"), water = this.color("#6fc0ff");
    if (kind === "wave") {
      // a wall of water that runs out, its crest white
      const d = r * Math.min(1, age / WAVE.takes), k = Math.min(1, (long - age) / 0.35), n = Math.ceil(24 + d * 16);
      for (let i = 0; i < n; i++) for (let row = 0; row < 3; row++) {
        const a = i / n * 6.283, back = d - row * 0.4, h = (0.5 + 0.9 * (2 - row) / 2 + 0.25 * Math.sin(i * 1.7 + age * 20)) * k;
        if (back > 0) bright.add(x + Math.cos(a) * back, y + Math.sin(a) * back, z + h / 2 + 0.2, 0.42, h, row === 0 && i % 2 ? white : water, a);
      }
    } else if (kind === "saved") {
      for (let i = 0; i < 46; i++) {
        const a = chance(i, 1) * 6.283, d = r * (1 - (1 - u) ** 3) * (0.5 + chance(i, 2)), size = 0.2 * (1 - u * u);
        bright.add(x + Math.cos(a) * d, y + Math.sin(a) * d, z + 0.4 + 5 * u * (0.9 - u) * (0.6 + chance(i, 3)), size, size, this.color(PARTY[i % PARTY.length]), i + age * 5);
      }
    } else if (kind === "blast") {
      // the ground is swept by a white ring, and pieces fly high
      this.ring(x, y, z, r * 1.25 * (1 - (1 - u) ** 2), 60, 0.3 * (1 - u), white);
      if (age < 0.12) bright.add(x, y, z + 1, r * 0.9, r * 0.7, white, age * 20);
      for (let i = 0; i < 26; i++) {
        const a = chance(i, 31) * 6.283, d = r * 1.5 * u * (0.4 + 0.6 * chance(i, 32));
        this.solid.add(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.max(z + 0.1, z + 0.5 + 14 * u * (0.85 - u) * chance(i, 33)), 0.2, 0.2, this.color(i % 2 ? "#3a2c26" : "#7a4a30"), age * 12 + i);
      }
      for (let i = 0; i < 90; i++) {
        const a = chance(i, 1) * 6.283, up = chance(i, 2), d = r * (1 - (1 - u) ** 2) * (0.4 + 0.6 * chance(i, 3)), size = 0.6 * (1 - u) * (0.5 + chance(i, 4));
        bright.add(x + Math.cos(a) * d, y + Math.sin(a) * d, z + 0.4 + up * 3.4 * Math.sin(Math.min(1, u * 1.2) * 2.4), size, size, this.hot[Math.min(5, Math.floor(u * 6 + chance(i, 5) * 1.5))], i + age * 6);
        if (i % 3 === 0) smoke.add(x + Math.cos(a) * d * 0.7, y + Math.sin(a) * d * 0.7, z + 1 + up * 3 * u, 0.9 * u, 0.9 * u, this.color("#4a4648"), i);
      }
    } else if (kind === "drop") {
      const falls = Math.min(1, age / 0.35), wave = Math.max(0, (age - 0.35) / (long - 0.35));
      if (falls < 1) for (let i = 0; i < 16; i++) bright.add(x + (chance(i, 1) - 0.5) * 1.6, y + (chance(i, 2) - 0.5) * 1.6, z + 9 * (1 - falls * falls) + chance(i, 3) * 1.4, 0.6, 0.6, water, i);
      else for (let i = 0; i < 80; i++) { const a = i / 80 * 6.283, d = r * wave * (0.7 + 0.3 * chance(i, 4)); bright.add(x + Math.cos(a) * d, y + Math.sin(a) * d, z + 0.2 + 3 * wave * (1 - wave) * (1 + chance(i, 5)), 0.34 * (1 - wave), 0.34 * (1 - wave), i % 3 ? water : white, i); }
    } else if (kind === "steam") for (let i = 0; i < 4; i++) smoke.add(x + (chance(i, x) - 0.5) * 0.9, y + (chance(i, y) - 0.5) * 0.9, z + u * 1.5 + chance(i, 5) * 0.4, 0.5 * (1 - u), 0.5 * (1 - u), white, i + age);
    else if (kind === "shock") for (let i = 0; i < 18; i++) { const a = chance(i, Math.floor(age * 20)) * 6.283; bright.add(x + Math.cos(a) * r * chance(i, 2), y + Math.sin(a) * r * chance(i, 2), z + chance(i, Math.floor(age * 24) + 5) * 1.2, 0.08, 0.28, this.color(i % 2 ? LIGHTS.current : "#ffffff"), a); }
  }

  private person(f: Folk, i: number, dt: number): void {
    const { blaze: b } = this, out = f.state === "calls" || f.state === "follows" || f.state === "flees";
    let had = this.folk.get(i);
    if (!had && !out) return;
    if (!had) {
      const posed = { x: f.x, y: f.y, z: f.z, lift: 0, role: "hunter" as const, emoji: "", said: 0 };
      had = { body: new Player(DRESS[i % DRESS.length]), posed, bubble: new Bubble(posed, 0.85 * b.scale) };
      had.body.body.scale.setScalar(b.scale);
      this.folk.set(i, had), this.group.add(had.body.body, had.bubble.sprite);
    }
    const { body, posed, bubble } = had;
    body.body.visible = out, posed.said = out ? 1 : 0;
    Object.assign(posed, { x: f.x, y: f.y, z: f.z, emoji: f.state === "calls" ? "🆘" : f.state === "flees" ? "💨" : "🙂" });
    bubble.update();
    if (!out) return;
    if (f.state === "calls") {
      // it jumps and waves toward the screen
      body.update(dt, 0, 0, { name: "Panic", at: b.time * 5 % 3, angle: Math.atan2(-facing.x, facing.y) });
      this.guide?.sign({ look: "fire", what: "person", x: f.door.x, y: f.door.y, z: f.z + 0.7 }, b.time), this.ring(f.door.x, f.door.y, f.z, 0.8, 16, 0.12, this.color(LIGHTS.people), 1, b.time);
      if (f.held > 0) this.ring(f.door.x, f.door.y, f.z, 1.05, 26, 0.18, this.color("#ffffff"), f.held);
    } else body.update(dt, f.goes > 0.3 ? Math.cos(f.look) : 0, f.goes > 0.3 ? Math.sin(f.look) : 0);
    body.body.position.set(f.x, f.y, f.z);
  }

  dispose(): void {
    for (const p of this.folk.values()) {
      p.bubble.dispose();
      p.body.body.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    }
    this.marks.dispose(), this.light.dispose();
    for (const c of [this.solid, this.bright, this.smoke, this.beacons, this.guide]) c?.dispose();
  }
}
