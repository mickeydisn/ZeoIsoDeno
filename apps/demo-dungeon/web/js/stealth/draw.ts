/** A mission on the screen: the animals and the look-outs, what each notices, laid on the ground, and in cubes what is to be taken, the lamps, the way out. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Beast } from "../beasts/arena.ts";
import { Bubble, Cubes } from "../beasts/effects.ts";
import { Figure, type Posed } from "../beasts/figure.ts";
import { loop } from "../beasts/tools.ts";
import { grown } from "../pack.ts";
import { PEBBLE, RUN, SCENT, SENSES } from "./guards.ts";
import { Lines } from "./lines.ts";
import { type Keeper, SAFE, type Watch } from "./watch.ts";

/** Radians between two rays; the corners there may be. */
const RAYS = 0.02, MOST = 12000;
/** How high the light over a thing to take goes, tiles, and over the way out. */
const TALL = 5.5, OUT = 7;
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
class Cones {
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
      if (k.asleep) continue;
      const reach = w.reach(k) * shown, { sense } = k, whole = sense.open > 6;
      const rays = Math.ceil(sense.open / (whole ? RAYS * 2 : RAYS)) + 1, z = w.eye(k);
      if (n + rays + 1 > MOST) break;
      color.set(k.mood === "chase" || k.mood === "rest" ? RED : k.mood !== "calm" ? WARM : sense.color);
      const heart = n, put = (x: number, y: number, r: number) => {
        at[n * 3] = x, at[n * 3 + 1] = y, at[n * 3 + 2] = z;
        tint[n * 3] = color.r, tint[n * 3 + 1] = color.g, tint[n * 3 + 2] = color.b;
        look[n * 4] = r, look[n * 4 + 1] = sense.sees ? sense.near : 1, look[n * 4 + 2] = k.heat, look[n * 4 + 3] = sense.sees ? 1 : 0.8;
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
  private solid = new Cubes(new THREE.MeshLambertMaterial());
  private light = new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false }));
  private beasts: { k: Keeper; posed: Posed & Pick<Beast, "emoji" | "said">; figure: Figure; bubble: Bubble }[];
  private heads: { k: Keeper; posed: Pick<Beast, "x" | "y" | "z" | "lift" | "emoji" | "said" | "role">; bubble: Bubble }[] = [];
  private named = new Map<string, THREE.Color>();
  private was = 0;
  private lines: Lines;
  /** What is to be reached, seen over and through all. */
  private beacons = new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthTest: false, depthWrite: false }));

  /** `born`: when, on the clock of the place, they appear. */
  constructor(readonly watch: Watch, private born: number) {
    this.lines = new Lines(watch);
    this.beacons.mesh.renderOrder = 8;
    this.light.mesh.renderOrder = 3;
    const glow = new THREE.Color();
    this.beasts = watch.keepers.flatMap((k) => {
      if (!k.guard) return [];
      const posed = { kind: { species: k.guard.species }, role: "hunter" as const, size: 1, life: 1, clock: 0, born, struck: 9, knock: 0, pose: { name: "Idle", at: 0 }, x: k.x, y: k.y, z: k.z, heading: k.look, lift: k.lift, phase: 1, fight: 0, emoji: "", said: 0 };
      const figure = new Figure(posed, glow);
      return [{ k, posed, figure, bubble: new Bubble(posed, figure.tall) }];
    });
    for (const k of watch.keepers) if (!k.guard) {
      const posed = { x: k.x, y: k.y, z: k.z, lift: 0, role: "hunter" as const, emoji: "", said: 0 };
      this.heads.push({ k, posed, bubble: new Bubble(posed, 1.6) });
    }
    this.group.add(this.lines.group, this.beacons.mesh, this.cones.mesh, ...this.beasts.flatMap((b) => [b.figure.body, b.bubble.sprite]), ...this.heads.map((b) => b.bubble.sprite), this.solid.mesh, this.light.mesh);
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

    solid.start(), light.start(), this.beacons.start();
    if (here > 0) this.things(w, grown(here));
    solid.end(), light.end(), this.beacons.end();
  }

  private things(w: Watch, up: number): void {
    const { solid, light } = this, { hero, time } = w, wood = this.color("#6b4a30"), dark = this.color("#3a3f4a"), gold = this.color(GOLD), pale = this.color("#eaf6ff");
    const ring = (x: number, y: number, z: number, r: number, n: number, size: number, c: THREE.Color, share = 1, spin = 0) => {
      for (let i = 0; i < n * share; i++) {
        const a = spin + i / n * 2 * Math.PI;
        light.add(x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.09, size, 0.04, c, a);
      }
    };
    // a tall light with a stone that turns on top of it
    const beacon = (x: number, y: number, z: number, tall: number, c: THREE.Color, white: THREE.Color) => {
      const h = tall * up, top = z + h + 0.5 + 0.12 * Math.sin(time * 2.5);
      this.beacons.add(x, y, z + h / 2, 0.44, h, c), this.beacons.add(x, y, z + h / 2, 0.16, h, white);
      this.beacons.add(x, y, top, 0.85, 0.85, c, time * 1.6), this.beacons.add(x, y, top, 0.6, 0.6, c, time * 1.6), this.beacons.add(x, y, top, 0.34, 0.34, white, time * 1.6);
    };
    for (const l of w.lamps) {
      const z = w.ground(l.x, l.y);
      solid.add(l.x, l.y, z + 0.06 * up, 0.3, 0.12 * up, dark), solid.add(l.x, l.y, z + 0.65 * up, 0.1, 1.3 * up, wood), solid.add(l.x, l.y, z + 1.62 * up, 0.34, 0.08 * up, dark);
      light.add(l.x, l.y, z + 1.44 * up, 0.24, 0.28 * up, this.color("#ffe6a0")), light.add(l.x, l.y, z + 1.44 * up, 0.36, 0.38 * up, this.color("#ffb84a"));
    }
    for (const k of w.keepers) if (!k.guard) {
      const c = Math.cos(k.look), s = Math.sin(k.look), hot = k.mood === "chase" ? this.color(RED) : k.heat > 0 ? this.color(WARM) : this.color(k.sense.color);
      solid.add(k.x, k.y, k.z + 0.12 * up, 0.62, 0.24 * up, dark), solid.add(k.x, k.y, k.z + 0.55 * up, 0.26, 0.7 * up, wood);
      solid.add(k.x, k.y, k.z + 1.08 * up, 0.46, 0.36 * up, dark, k.look), solid.add(k.x + c * 0.32, k.y + s * 0.32, k.z + 1.06 * up, 0.18, 0.18 * up, dark, k.look);
      light.add(k.x + c * 0.44, k.y + s * 0.44, k.z + 1.06 * up, 0.14, 0.14 * up, hot, k.look), light.add(k.x, k.y, k.z + 1.32 * up, 0.16, 0.12 * up, hot, k.look);
    }
    const tint = this.color(w.post.tint);
    for (const l of w.loot) {
      if (l.got >= 1) continue;
      const a = time * 1.2, h = l.z + 0.36 + 0.06 * Math.sin(time * 3);
      solid.add(l.x, l.y, h, 0.52 * up, 0.44 * up, tint, a), solid.add(l.x, l.y, h + 0.26 * up, 0.36 * up, 0.1 * up, wood, a);
      ring(l.x, l.y, l.z, 0.62, 14, 0.1, tint, 1, time);
      if (l.got > 0) ring(l.x, l.y, l.z, 0.85, 24, 0.16, gold, l.got);
      beacon(l.x, l.y, l.z, TALL, tint, pale);
    }
    for (const d of w.darts) solid.add(d.x, d.y, d.h, 0.2, 0.2, dark, d.age * 9), light.add(d.x, d.y, d.h, 0.3, 0.3, this.color(RED), -d.age * 9);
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
      else for (const o of [0, 0.35]) ring(p.to.x, p.to.y, p.z, PEBBLE.heard * Math.max(0.05, Math.min(1, (p.age - PEBBLE.flies) / 0.6 - o)), 44, 0.12, pale);
    }
    // to the nearest thing to take, then out
    const left = w.loot.filter((l) => l.got < 1), goals = left.length ? left : [w.way];
    if (!w.won && !w.dead) {
      const near = (g: { x: number; y: number }) => Math.hypot(g.x - hero.x, g.y - hero.y), to = goals.reduce((a, b) => near(b) < near(a) ? b : a), a = Math.atan2(to.y - hero.y, to.x - hero.x), c = Math.cos(a), s = Math.sin(a);
      if (near(to) > 2.5) for (const [u, v] of [[1, 0], [0.86, 0.12], [0.86, -0.12]]) light.add(hero.x + c * u - s * v, hero.y + s * u + c * v, z + 0.12, 0.12, 0.05, gold, a);
    }
    if (!left.length && !w.won) {
      const o = w.way, h = w.ground(o.x, o.y);
      ring(o.x, o.y, h, 1.4, 26, 0.18, gold, 1, time);
      beacon(o.x, o.y, h, OUT, gold, pale);
    }
    if (hero.struck < SAFE && !w.dead) ring(hero.x, hero.y, z, 0.55, 12, 0.1, this.color(RED), 1 - hero.struck / SAFE, time * 4);
  }
  dispose(): void {
    for (const b of this.beasts) b.figure.dispose(), b.bubble.dispose();
    for (const b of this.heads) b.bubble.dispose();
    this.cones.dispose(), this.beacons.dispose(), this.lines.dispose(), this.solid.dispose(), this.light.dispose();
  }
}
