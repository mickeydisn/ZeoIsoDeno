/** A mission on the screen: the animals and the look-outs, what each notices, laid on the ground, and in cubes what is to be taken, the lamps, the way out. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Beast } from "../beasts/arena.ts";
import { Bubble, Cubes, lend, type Lent } from "../beasts/effects.ts";
import { Figure, type Posed } from "../beasts/figure.ts";
import { middle } from "../beasts/field.ts";
import { loop } from "../beasts/tools.ts";
import { grown } from "../pack.ts";
import { Guide, LOOKS } from "../shared/guide.ts";
import { PEBBLE, RUN, SCENT, SENSES } from "./guards.ts";
import { Lines } from "./lines.ts";
import type { Spell } from "./tools.ts";
import { active, ALARM, EVERY, RADAR, SPARKS } from "./twists.ts";
import { type Keeper, SAFE, type Watch } from "./watch.ts";
import { FINDS } from "../shared/finds.ts";
import { raise, SIGNS } from "../shared/signs.ts";

/** Radians between two rays; the corners there may be. */
const RAYS = 0.02, MOST = 12000;
/** Tiles from which the ring of a thing to take shows, in an arena. */
const NEARBY = 9;
const WARM = "#ffd23c", RED = "#ff4a3a", GOLD = "#ffe14d";

// aLook: how far along its reach, where the far part begins, how sure it is, how strong it shows
const VERTEX = `
attribute vec3 aTint; attribute vec4 aLook;
varying vec3 vTint; varying vec4 vLook;
void main() { vTint = aTint; vLook = aLook; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAGMENT = `
precision highp float;
varying vec3 vTint; varying vec4 vLook;
void main() {
  // paler in the far part: only one who stands is seen there; a thin line round it
  float r = vLook.x, a = r > vLook.y ? 0.2 : 0.42;
  if (r > 0.985) a = 0.85;
  // how sure it is fills it from its feet on
  vec3 c = vTint;
  if (r < vLook.z) c = mix(vec3(1.0, 0.82, 0.24), vec3(1.0, 0.29, 0.23), step(0.999, vLook.z)), a = 0.5;
  gl_FragColor = vec4(c, a * vLook.w);
}`;

/** What each of them covers: flat, at the height of its eyes, as far as walls and hills let it. */
export class Cones {
  readonly mesh: THREE.Mesh;
  private at = new Float32Array(MOST * 3);
  private tint = new Float32Array(MOST * 3);
  private look = new Float32Array(MOST * 4);
  private index = new Uint32Array(MOST * 3);
  private material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  private color = new THREE.Color();

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.at, 3));
    g.setAttribute("aTint", new THREE.BufferAttribute(this.tint, 3));
    g.setAttribute("aLook", new THREE.BufferAttribute(this.look, 4));
    g.setIndex(new THREE.BufferAttribute(this.index, 1));
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false, this.mesh.renderOrder = 2;
  }
  draw(w: Watch, shown: number): void {
    const { at, tint, look, index, color } = this;
    let n = 0, m = 0;
    for (const k of w.keepers) {
      const reach = w.reach(k) * shown, { sense } = k;
      if (k.asleep || !reach) continue;
      const whole = sense.open > 6;
      const rays = Math.ceil(sense.open / (whole ? RAYS * 2 : RAYS)) + 1, z = w.eye(k);
      if (n + rays + 1 > MOST) break;
      color.set(k.mood === "chase" || k.mood === "rest" ? RED : k.mood !== "calm" ? WARM : sense.color);
      const heart = n, put = (x: number, y: number, r: number) => {
        at[n * 3] = x, at[n * 3 + 1] = y, at[n * 3 + 2] = z;
        tint[n * 3] = color.r, tint[n * 3 + 1] = color.g, tint[n * 3 + 2] = color.b;
        look[n * 4] = r, look[n * 4 + 1] = sense.sees ? sense.near : 1, look[n * 4 + 2] = k.heat, look[n * 4 + 3] = (k as { faint?: number }).faint ?? (sense.sees ? 1 : 0.8);
        n++;
      };
      put(k.x, k.y, 0);
      for (let i = 0; i < rays; i++) {
        const a = k.look + (i / (rays - 1) - 0.5) * sense.open, d = w.beam(k, a, reach);
        put(k.x + Math.cos(a) * d, k.y + Math.sin(a) * d, d / reach);
        if (i) index[m++] = heart, index[m++] = n - 2, index[m++] = n - 1;
      }
    }
    const g = this.mesh.geometry;
    g.setDrawRange(0, m);
    for (const a of ["position", "aTint", "aLook"]) (g.attributes[a] as THREE.BufferAttribute).needsUpdate = true;
    g.index!.needsUpdate = true;
  }
  dispose = () => (this.mesh.geometry.dispose(), this.material.dispose());
}

export class Patrol {
  readonly group = new THREE.Group();
  private cones = new Cones();
  private solid: Cubes;
  private light: Cubes;
  private beasts: { k: Keeper; posed: Posed & Pick<Beast, "emoji" | "said">; figure: Figure; bubble: Bubble }[];
  private heads: { k: Keeper; posed: Pick<Beast, "x" | "y" | "z" | "lift" | "emoji" | "said" | "role">; bubble: Bubble }[] = [];
  private named = new Map<string, THREE.Color>();
  private was = 0;
  private lines: Lines;
  /** To what is to be reached; not where another one leads (grand/view.ts). */
  private guide: Guide | null;

  /** `born`: when, on the clock of the place, they appear. */
  constructor(readonly watch: Watch, private born: number, private lent?: Lent) {
    this.solid = lent ? lend(lent.solid) : new Cubes(new THREE.MeshLambertMaterial());
    this.light = lent ? lend(lent.bright) : new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false }));
    this.guide = lent ? null : new Guide(watch.grid, watch.ground);
    this.lines = new Lines(watch);
    if (this.guide) this.group.add(this.guide.group);
    this.light.mesh.renderOrder = 3;
    const glow = new THREE.Color();
    this.beasts = watch.keepers.flatMap((k) => {
      if (!k.guard) return [];
      const posed = { kind: { species: k.guard.species }, role: "hunter" as const, size: watch.scale, life: 1, clock: 0, born, struck: 9, knock: 0, pose: { name: "Idle", at: 0 }, x: k.x, y: k.y, z: k.z, heading: k.look, lift: k.lift, phase: 1, fight: 0, emoji: "", said: 0 };
      const figure = new Figure(posed, glow);
      return [{ k, posed, figure, bubble: new Bubble(posed, figure.tall) }];
    });
    for (const k of watch.keepers) if (!k.guard) {
      const posed = { x: k.x, y: k.y, z: k.z, lift: 0, role: "hunter" as const, emoji: "", said: 0 };
      this.heads.push({ k, posed, bubble: new Bubble(posed, 1.6) });
    }
    this.group.add(this.lines.group, this.cones.mesh, ...this.beasts.flatMap((b) => [b.figure.body, b.bubble.sprite]), ...this.heads.map((b) => b.bubble.sprite), this.solid.mesh, this.light.mesh);
  }
  private color(hex: string): THREE.Color {
    const had = this.named.get(hex) ?? new THREE.Color(hex);
    this.named.set(hex, had);
    return had;
  }

  /** `clock`: that of the place, by which all appears. */
  draw(clock: number): void {
    const { watch: w, solid, light } = this, dt = Math.min(0.1, Math.max(0, w.time - this.was)), here = Math.max(0, Math.min(1, (clock - this.born) / 0.7));
    this.was = w.time;
    for (const { k, posed: p, figure, bubble } of this.beasts) {
      Object.assign(p, { x: k.x, y: k.y, z: k.z, lift: k.lift, heading: k.look, emoji: k.emoji, said: k.said });
      if (k.goes > 0.2) loop(p, k.goes > 2.2 ? "Run" : "Walk", dt, k.goes > 2.2 ? k.goes / RUN : Math.max(0.6, k.goes / 1.4));
      else loop(p, k.asleep ? "Sleepy" : k.mood === "rest" ? "Angry" : "Idle", dt);
      figure.update(clock), bubble.update();
    }
    for (const { k, posed, bubble } of this.heads) posed.emoji = k.emoji, posed.said = k.said, bubble.update();
    this.cones.mesh.visible = this.lines.group.visible = here > 0;
    if (here > 0) this.cones.draw(w, here), this.lines.update();

    solid.start(), light.start(), this.guide?.start();
    if (here > 0) this.things(w, grown(here)), this.twist(w, grown(here));
    solid.end(), light.end(), this.guide?.end();
  }

  private things(w: Watch, up: number): void {
    const { solid, light } = this, { hero, time } = w, wood = this.color("#6b4a30"), dark = this.color("#3a3f4a"), pale = this.color("#eaf6ff");
    const ring = (x: number, y: number, z: number, r: number, n: number, size: number, c: THREE.Color, share = 1, spin = 0) => {
      for (let i = 0; i < n * share; i++) {
        const a = spin + i / n * 2 * Math.PI;
        light.add(x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.09, size, 0.04, c, a);
      }
    };
    for (const l of w.lamps) {
      const z = w.ground(l.x, l.y);
      solid.add(l.x, l.y, z + 0.06 * up, 0.3, 0.12 * up, dark), solid.add(l.x, l.y, z + 0.65 * up, 0.1, 1.3 * up, wood), solid.add(l.x, l.y, z + 1.62 * up, 0.34, 0.08 * up, dark);
      light.add(l.x, l.y, z + 1.44 * up, 0.24, 0.28 * up, this.color("#ffe6a0")), light.add(l.x, l.y, z + 1.44 * up, 0.36, 0.38 * up, this.color("#ffb84a"));
    }
    for (const k of w.keepers) if (!k.guard) {
      const c = Math.cos(k.look), s = Math.sin(k.look), hot = k.mood === "chase" ? this.color(RED) : k.heat > 0 ? this.color(WARM) : this.color(k.sense.color);
      const m = w.scale, high = up * m;
      solid.add(k.x, k.y, k.z + 0.12 * high, 0.62 * m, 0.24 * high, dark), solid.add(k.x, k.y, k.z + 0.55 * high, 0.26 * m, 0.7 * high, wood);
      solid.add(k.x, k.y, k.z + 1.08 * high, 0.46 * m, 0.36 * high, dark, k.look), solid.add(k.x + c * 0.32 * m, k.y + s * 0.32 * m, k.z + 1.06 * high, 0.18 * m, 0.18 * high, dark, k.look);
      if (k.blind > 0 || k.asleep) continue;
      light.add(k.x + c * 0.44 * m, k.y + s * 0.44 * m, k.z + 1.06 * high, 0.14 * m, 0.14 * high, hot, k.look), light.add(k.x, k.y, k.z + 1.32 * high, 0.16 * m, 0.12 * high, hot, k.look);
    }
    const tint = this.color(w.post.tint), own = this.color(LOOKS.mission), near = (o: { x: number; y: number }) => hero ? Math.hypot(o.x - hero.x, o.y - hero.y) : 0;
    // the nearest thing to take, then the way out: arrows and a large sign; a small one over the other things
    const left = w.loot.filter((l) => l.got < 1), over = w.won || w.dead, to = !hero || over ? null : left.length ? left.reduce((a, b) => near(b) < near(a) ? b : a) : { ...w.way, z: w.ground(w.way.x, w.way.y) };
    if (this.guide && hero && to) this.guide.lead(hero, { look: "mission", ...(left.length ? {} : { what: "out" }), x: to.x, y: to.y, z: to.z }, time);
    for (const l of w.loot) {
      if (l.got >= 1) continue;
      const a = time * 1.2, h = l.z + 0.36 + 0.06 * Math.sin(time * 3);
      solid.add(l.x, l.y, h, 0.52 * up, 0.44 * up, tint, a), solid.add(l.x, l.y, h + 0.26 * up, 0.36 * up, 0.1 * up, wood, a);
      // (in an arena the ring shows once one is near)
      if (!this.lent || near(l) < NEARBY) ring(l.x, l.y, l.z, 0.62, 14, 0.1, own, 1, time);
      if (l.got > 0) ring(l.x, l.y, l.z, 0.85, 24, 0.16, pale, l.got);
      if (l !== to) this.guide?.sign({ look: "mission", x: l.x, y: l.y, z: l.z }, time);
    }
    for (const f of w.finds) {
      if (f.got) continue;
      const c = this.color(SIGNS[FINDS[f.id].name].color);
      raise(SIGNS[FINDS[f.id].name], f.x, f.y, f.z, time, (x, y, z, size, turn) => light.add(x, y, z, size, size, c, turn));
      ring(f.x, f.y, f.z, 0.55, 10, 0.1, c, 1, -time);
    }
    for (const d of w.darts) {
      solid.add(d.x, d.y, d.h, 0.2, 0.2, dark, d.age * 9), light.add(d.x, d.y, d.h, 0.3, 0.3, this.color(d.net ? "#d8d2c0" : RED), -d.age * 9);
      if (d.net) ring(d.x, d.y, d.h - 0.09, 0.35, 8, 0.08, pale, 1, d.age * 9);
    }
    if (!hero) return;
    const z = w.ground(hero.x, hero.y);
    // its scent, where one follows it
    if (w.keepers.some((k) => k.sense === SENSES.nose)) for (const p of w.trail) {
      const left = 1 - (time - p.when) / SCENT.stays;
      light.add(p.x, p.y, w.ground(p.x, p.y) + 0.06, 0.14 * left, 0.03, this.color(SENSES.nose.color), p.when);
    }
    // how far its steps are heard
    if (hero.noise > 0) ring(hero.x, hero.y, z, hero.noise * (0.75 + 0.25 * ((time * 2.4) % 1)), 30, 0.07, pale);
    const { pebble: p } = w;
    if (p) {
      const t = p.age / PEBBLE.flies;
      if (t < 1) solid.add(p.from.x + (p.to.x - p.from.x) * t, p.from.y + (p.to.y - p.from.y) * t, z + 0.6 + (p.z - z - 0.5) * t + 6 * t * (1 - t), 0.16, 0.16, pale, t * 12);
      else for (const o of [0, 0.35]) ring(p.to.x, p.to.y, p.z, w.tool.radius * Math.max(0.05, Math.min(1, (p.age - PEBBLE.flies) / 0.6 - o)), 44, 0.12, pale);
    }
    if (w.spell) this.spell(w, w.spell, ring);
    if (hero.marked > 0) ring(hero.x, hero.y, z, 0.8, 16, 0.14, this.color("#ffe6a0"), 1, -time * 3);
    if (hero.slow > 0) ring(hero.x, hero.y, z, 0.4, 8, 0.1, pale);
    if (!left.length && !w.won && !this.lent) ring(w.way.x, w.way.y, w.ground(w.way.x, w.way.y), 1.4, 26, 0.18, own, 1, time);
    if (hero.struck < SAFE && !w.dead) ring(hero.x, hero.y, z, 0.55, 12, 0.1, this.color(RED), 1 - hero.struck / SAFE, time * 4);
  }
  /** What a tool left on the ground: how far it works, and in cubes what it is. */
  private spell(w: Watch, s: Spell, ring: (x: number, y: number, z: number, r: number, n: number, size: number, c: THREE.Color, share?: number, spin?: number) => void): void {
    const { solid, light } = this, { time } = w, { id, radius, lasts } = w.tool, z = w.ground(s.x, s.y);
    const c = this.color({ pebble: "#eaf6ff", net: "#d8d2c0", smoke: "#8d94a3", jammer: "#4fc8ff", decoy: "#ffe14d", grapnel: "#c9ced9", pepper: "#ff4a2a", wall: "#b8a4ff" }[id]);
    // the wall it blew up, which sinks at the end
    if (id === "wall") {
      const up = Math.min(1, s.left, (lasts - s.left) * 5);
      for (const i of w.walled) {
        const p = middle(w.grid, i), h = w.ground(p.x, p.y);
        for (const n of [0, 1]) solid.add(p.x, p.y, h + (0.3 + n * 0.55) * up, 0.92 - n * 0.14, 0.55 * up, c, 0);
      }
      return;
    }
    // the line, from the player to the hook
    if (id === "grapnel") {
      const { hero } = w;
      solid.add(s.x, s.y, z + 0.5, 0.24, 0.24, c, time * 9);
      if (hero) for (let i = 1; i < 12; i++) light.add(hero.x + (s.x - hero.x) * i / 12, hero.y + (s.y - hero.y) * i / 12, w.ground(hero.x, hero.y) + 0.8 - 0.3 * i / 12, 0.08, 0.08, c, 0);
      return;
    }
    // (the ring empties as it wears off)
    ring(s.x, s.y, z, id === "decoy" ? 0.6 : radius, id === "decoy" ? 14 : 44, 0.12, c, s.left / lasts, time * 0.4);
    if (id === "jammer") solid.add(s.x, s.y, z + 0.18, 0.3, 0.36, this.color("#3a3f4a"), time * 3), light.add(s.x, s.y, z + 0.45, 0.14, 0.14, c, time * 5);
    if (id === "decoy") solid.add(s.x, s.y, z + 0.45, 0.4, 0.9, c, s.way), solid.add(s.x, s.y, z + 1.1, 0.34, 0.34, c, s.way);
    if (id === "smoke" || id === "pepper") for (let i = 0; i < 70; i++) {
      const a = i * 2.4 + time * 0.3, r = Math.sqrt((i % 23) / 23) * radius, h = 0.2 + (i % 5) * 0.32;
      light.add(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, z + h, id === "smoke" ? 0.5 : 0.14, id === "smoke" ? 0.4 : 0.14, c, a);
    }
  }
  /** The twist of the place: its patches, and what comes now and then. */
  private twist(w: Watch, up: number): void {
    const { solid, light } = this, { twisting: t, hero, time, twist } = w;
    const reeds = twist === "reeds", green = this.color("#7f9b3f"), salt = this.color("#c9cfe6");
    for (const i of t.patches) {
      const { x, y } = middle(w.grid, i), z = w.ground(x, y);
      // (plates that broke, under the light of the night: a whole white tile hides the ground)
      if (!reeds) for (const [u, v, s] of [[-0.2, -0.18, 0.44], [0.24, -0.22, 0.3], [-0.24, 0.27, 0.26], [0.2, 0.2, 0.42]]) solid.add(x + u, y + v, z + 0.03, s, 0.05, salt);
      else for (const [u, v, h] of [[-0.25, -0.2, 0.8], [0.22, -0.28, 0.62], [-0.18, 0.26, 0.66], [0.27, 0.18, 0.9], [0, 0, 0.74]]) {
        solid.add(x + u + 0.04 * Math.sin(time * 2 + i + u * 9), y + v, z + h * up / 2, 0.09, h * up, green);
      }
    }
    if (!hero) return;
    const soon = t.warns > 0, on = active(w), at = (r: number, x: number, y: number, n: number, size: number, c: THREE.Color) => {
      for (let i = 0; i < n; i++) {
        const a = i / n * 2 * Math.PI;
        light.add(x + Math.cos(a) * r, y + Math.sin(a) * r, w.ground(x, y) + 0.1, size, 0.05, c, a);
      }
    };
    // bits that fly past the player: leaves, sand, dust
    const flies = (n: number, way: number, speed: number, high: number, size: number, c: THREE.Color) => {
      const u = Math.cos(way), v = Math.sin(way);
      for (let i = 0; i < n; i++) {
        const s = ((time * speed + i * 3.7) % 12) - 6, side = (i * 5.3) % 12 - 6, x = hero.x + u * s - v * side, y = hero.y + v * s + u * side;
        light.add(x, y, w.ground(hero.x, hero.y) + 0.2 + (i % 5) / 5 * high, size, size, c, time * 4 + i);
      }
    };
    if (twist === "wind" && (soon || on)) flies(soon ? 16 : 40, t.way, soon ? 3 : 7, 1.4, 0.13, this.color("#9ccf4a"));
    if (twist === "storm" && (soon || on)) flies(soon ? 30 : 160, 0.6, soon ? 4 : 10, 2, on ? 0.12 : 0.09, this.color("#e0bc78"));
    if (twist === "blasts" && (soon || on)) flies(soon ? 20 : 50, -Math.PI / 2, 2, soon ? 0.3 : 1.6, 0.1, this.color("#a8a29a"));
    if (twist === "sparks" && (soon || on)) {
      const c = this.color("#ffb84a"), k = soon ? 1 - t.warns / EVERY.sparks.warns : 1;
      at(SPARKS, t.at.x, t.at.y, 30, 0.08 + 0.1 * k, c);
      if (on) for (let i = 0; i < 24; i++) {
        const a = i * 2.4, r = (i % 7) / 7 * SPARKS, h = (time * 2 + i * 0.37) % 1.8;
        light.add(t.at.x + Math.cos(a) * r, t.at.y + Math.sin(a) * r, w.ground(t.at.x, t.at.y) + h, 0.1, 0.16, c, a);
      }
    }
    if (twist === "radar" && (soon || on)) {
      const c = this.color("#ff8ad0");
      at(0.5, t.at.x, t.at.y, 10, 0.18, c);
      if (on) at((EVERY.radar.lasts - t.left) * RADAR.speed, t.at.x, t.at.y, 120, 0.2, c);
    }
    if (twist === "alarm" && soon) at(0.5 + 1.2 * t.warns / ALARM.after, t.at.x, t.at.y, 20, 0.16, this.color(time * 8 % 2 < 1 ? RED : GOLD));
  }
  dispose(): void {
    for (const b of this.beasts) b.figure.dispose(), b.bubble.dispose();
    for (const b of this.heads) b.bubble.dispose();
    this.cones.dispose(), this.guide?.dispose(), this.lines.dispose(), this.solid.dispose(), this.light.dispose();
  }
}
