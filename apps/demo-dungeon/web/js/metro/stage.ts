/// <reference lib="dom" />
/** The picture of « Dernier métro »: the town that rises on the beat, the line, the hero, seen from behind. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { SideHost } from "../others/types.ts";
import { overAll } from "../pixels.ts";
import { Player } from "../player.ts";
import { LAND_FRAGMENT, LAND_VERTEX, type Look, LOOKS, SKY_FRAGMENT, SKY_VERTEX, WAVES } from "./looks.ts";
import type { Model } from "./models.ts";
import { ASKS, type Crowds, FOUND, type GoodsSize, layLine, type Reach } from "./props.ts";
import { JUMP } from "./line.ts";
import type { Happening, Run } from "./run.ts";
import { ageAt, AGE_BEATS, BAR, TILES_OF } from "./score.ts";
import { Arrows, box, coin, Glows, solidMaterial, Swarm, type Uniforms } from "./swarm.ts";
import { ROOF, type Spot, Town } from "./town.ts";

type RGB = [number, number, number];
const v3 = () => ({ value: new THREE.Vector3() });
/** Beats drawn, from behind. Beats a change of age takes to colour all. */
const SEEN: Reach = { back: 1.6, far: 16 }, TURNS = 3;
/** Px drawn for one of the page, at most and at least; seconds of a picture that is late. */
const SHARP = 1.5, PLAIN_RATIO = 1, LATE = 0.022;
/** Buildings of one drawing at once. */
const SAME = 14;

export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private back = new THREE.PerspectiveCamera(70, 1, 0.1, 140);
  private uniforms: Uniforms = {
    uBeat: { value: 0 }, uAt: { value: 0 }, uLit: { value: 0.3 }, uKick: { value: 0 }, uNotes: { value: new THREE.Vector4() }, uWaves: { value: Array.from({ length: WAVES }, () => new THREE.Vector4()) },
    uNight: v3(), uGlow: v3(), uPane: v3(), uLow: v3(), uHigh: v3(), uLand: v3(), uHaze: { value: new THREE.Vector2(26, 78) }, uView: v3(), uTall: { value: 1 },
  };
  private solid = solidMaterial(this.uniforms);
  private crowds: Crowds | null = null;
  private goods: GoodsSize = { w: 1, d: 1, h: 1 };
  private hero = new Player();
  private lights: [THREE.HemisphereLight, THREE.DirectionalLight] = [new THREE.HemisphereLight(0xffffff, 0x6a6a9a, 0.75), new THREE.DirectionalLight(0xffffff, 0.6)];
  private models: { shape: Model; swarm: Swarm }[] = [];
  private spots: Spot[] = [];
  private town: Town | null = null;
  private dirty = false;
  private run: Run | null = null;
  private size = { w: 0, h: 0, stale: true };
  private wave = 0;
  private lean = 0;
  private shake = 0;
  private flash = 0;
  private x = 0;
  private grows = () => { this.size.stale = true; };
  /** The window changed since the last picture, even when its resize event came too early. */
  get stale(): boolean {
    const { canvas, size } = this;
    return size.stale || (canvas.clientWidth || innerWidth) !== size.w || (canvas.clientHeight || innerHeight) !== size.h;
  }

  constructor(private canvas: HTMLCanvasElement, private host: SideHost) {
    // (sharp whatever the definition of the other games: a line that comes at speed cannot be read in pixel art)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: host.fine, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(SHARP, devicePixelRatio || 1));
    const { scene, uniforms, hero, lights: [, sun] } = this;
    const land = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.ShaderMaterial({ vertexShader: LAND_VERTEX, fragmentShader: LAND_FRAGMENT, uniforms }));
    land.position.y = 0, land.frustumCulled = false;
    const far = overAll(new THREE.ShaderMaterial({ vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, uniforms, depthWrite: false, depthTest: false })).children[0];
    far.renderOrder = -1, scene.add(far);
    sun.position.set(-3, -5, 6), hero.body.scale.setScalar(1.3), this.back.up.set(0, 0, 1);
    scene.add(land, hero.body, ...this.lights);
    addEventListener("resize", this.grows);
  }

  cars([engine, goods]: Model[]): void {
    const { uniforms, solid, scene } = this;
    this.goods = goods;
    this.crowds = { goods: new Swarm(goods, solid, 170), engines: new Swarm(engine, solid, 70), boxes: new Swarm(box(), solid, 620), coins: new Swarm(coin(), solid, 90), arrows: new Arrows(uniforms, 60), glows: new Glows(uniforms, 900, 420) };
    const { goods: a, engines: b, boxes: c, coins: d, arrows: e, glows: f } = this.crowds;
    scene.add(a.mesh, b.mesh, c.mesh, d.mesh, e.mesh, f.points);
  }
  /** Buildings that were just made. */
  adds(town: Model[]): void {
    for (const shape of town) {
      const swarm = new Swarm(shape, this.solid, SAME);
      this.models.push({ shape, swarm }), this.scene.add(swarm.mesh);
    }
    // a line that began with too few drawings is laid again, as long as it does not show
    if (this.run && this.run.beat < 0.5) this.begin(this.run);
  }
  begin(run: Run): void {
    this.run = run, this.town = new Town(run.seed, TILES_OF[run.level]), this.spots = [], this.dirty = true;
    this.shake = this.flash = this.lean = this.x = 0, this.crowds?.glows.clear();
    for (const w of this.uniforms.uWaves.value as THREE.Vector4[]) w.set(0, 0, 0, 0);
  }

  private waves(y: number, strong: number): void {
    const w = (this.uniforms.uWaves.value as THREE.Vector4[])[this.wave++ % WAVES];
    w.set(y, 0.5, strong, 0);
  }
  /** Something happened in the rules. */
  happens(e: Happening, run: Run): void {
    const { crowds, host: { effects } } = this, y = run.beat * TILES_OF[run.level], z = ROOF + run.z;
    if (!crowds) return;
    const { glows } = crowds, few = effects ? 1 : 0.45, many = (n: number) => Math.round(n * few), { glow } = LOOKS[ageAt(run.beat)];
    if (e.what === "perfect" || e.what === "good") {
      const own = ASKS[e.cue.act];
      if (e.what === "perfect") this.waves(0, 0.55 + 0.05 * run.times), glows.burst(many(22), run.x, y, z + 0.3, 3.4, 0.5, own, 0.5, 1.5);
      else glows.burst(many(8), run.x, y, z + 0.2, 2.2, 0.4, own, 0.36, 1);
    } else if (e.what === "coin") glows.burst(many(5), e.coin.lane, e.coin.at * TILES_OF[run.level], ROOF + 0.4 + e.coin.up, 1.8, 0.35, [1, 0.8, 0.3], 0.32, 1);
    else if (e.what === "bonus") this.waves(0, 1.1), glows.burst(many(40), run.x, y, z + 0.5, 5, 0.8, FOUND[e.kind], 0.5, 2);
    else if (e.what === "land") glows.burst(many(6), run.x, y, ROOF + 0.05, 1.6, 0.3, glow, 0.3, 0.4);
    else if (e.what === "stumble" || e.what === "shield") this.shake = 0.5, this.flash = 0.35, glows.burst(many(26), run.x, y + 0.4, z + 0.4, 4, 0.5, e.what === "shield" ? FOUND.shield : [1, 0.45, 0.2], 0.5, 1.5);
    else if (e.what === "end") this.shake = 1, this.flash = 0.6, glows.burst(many(60), run.x, y + 0.3, z + 0.5, 6, 0.9, [1, 0.5, 0.2], 0.6, 2);
    else if (e.what === "more") this.waves(0, 0.8);
    else if (e.what === "age") {
      // the great moment: rings of light, and fireworks over the town
      this.waves(0, 2.4), this.waves(26, 1.8), this.flash = 0.5;
      const next = LOOKS[ageAt(run.beat)];
      for (let i = 0; i < 7; i++) glows.burst(many(44), (i % 2 ? -1 : 1) * (4 + i * 1.7), y + 10 + i * 5, ROOF + 7 + i % 3 * 2.5, 6, 1.7, i % 3 ? next.glow : next.pane, 0.9, 1.5);
    }
  }

  private lookOf(beat: number, kick: number): void {
    const { uniforms: u } = this, now = LOOKS[ageAt(beat)], k = beat >= AGE_BEATS ? Math.min(1, beat % AGE_BEATS / TURNS) : 1, was = k < 1 ? LOOKS[ageAt(beat - AGE_BEATS)] : now;
    const mix = (to: THREE.IUniform, of: keyof Look, by = 1) => { const a = was[of], b = now[of], f = this.flash * 0.35; (to.value as THREE.Vector3).set((a[0] + (b[0] - a[0]) * k) * by + (of === "low" || of === "night" ? f : 0), (a[1] + (b[1] - a[1]) * k) * by + (of === "low" || of === "night" ? f : 0), (a[2] + (b[2] - a[2]) * k) * by + (of === "low" || of === "night" ? f : 0)); };
    mix(u.uNight, "night"), mix(u.uGlow, "glow"), mix(u.uPane, "pane"), mix(u.uLow, "low", 1 + 0.06 * kick), mix(u.uHigh, "high"), mix(u.uLand, "land");
    const [air, sun] = this.lights, g = u.uGlow.value as THREE.Vector3;
    sun.color.setRGB(0.5 + g.x * 0.5, 0.5 + g.y * 0.5, 0.5 + g.z * 0.5), air.intensity = 0.8 + 0.1 * kick;
  }
  /** What the music does at this beat: the drum, and four groups of notes. */
  private hears(run: Run, beat: number): number {
    const n = this.uniforms.uNotes.value as THREE.Vector4;
    let kick = 0, x = 0, y = 0, z = 0, w = 0;
    if (beat >= 0) for (let b = Math.max(0, Math.floor(beat / BAR) - 1); b * BAR <= beat; b++) for (const k of run.line.score.bar(b).notes) {
      const d = beat - k.at;
      if (d < 0 || d > 3) continue;
      if (k.voice === "kick") kick = Math.max(kick, k.vel * Math.exp(-d * 4.5));
      else if (k.voice === "bass") x = Math.max(x, k.vel * Math.exp(-d * 3));
      else if (k.voice === "arp") y = Math.max(y, k.vel * 1.5 * Math.exp(-d * 5));
      else if (k.voice === "clap" || k.voice === "tock") z = Math.max(z, k.vel * Math.exp(-d * 2.6));
    }
    for (const p of run.pieces) for (const c of p.coins) if (c.taken && beat >= c.at) w = Math.max(w, 1.2 * Math.exp(-(beat - c.at) * 2.4));
    n.set(x, y, z, w);
    return kick;
  }
  private builds(run: Run, beat: number, reach: Reach): void {
    const { town, models, spots } = this, D = TILES_OF[run.level];
    if (!town || !models.length) return;
    shapes.length = 0;
    for (const m of models) shapes.push(m.shape);
    for (let s = town.next((beat + reach.far) * D, shapes); s; s = town.next((beat + reach.far) * D, shapes)) spots.push(s), this.dirty = true;
    const behind = (beat - reach.back - 1.5) * D;
    for (let i = spots.length - 1; i >= 0; i--) {
      const s = spots[i];
      if (s.y + s.shape.d * s.size < behind) spots[i] = spots[spots.length - 1], spots.pop(), this.dirty = true;
      // dust of light at its foot as it comes out
      else if (this.host.effects && beat >= s.rise && this.last < s.rise && beat - this.last < 1) for (let k = 0; k < 9; k++) this.crowds?.glows.spark(s.x + (Math.random() * 2 - 1) * s.shape.w * s.size, s.y - s.shape.d * s.size * Math.random(), 0.2, (Math.random() - 0.5) * 2, 0, 2 + Math.random() * 3, 0.8, LOOKS[ageAt(s.y / D)].glow, 0.7);
    }
    if (!this.dirty) return;
    this.dirty = false;
    for (const { shape, swarm } of models) {
      swarm.begin();
      for (const s of spots) if (s.shape === shape) swarm.put(s.x, s.y, 0, s.size, s.size, s.size, PLAIN, 0, s.rise, s.seed);
      swarm.end();
    }
  }
  private last = 0;

  /** One picture. `beat`: that of the picture; `ended`: seconds since the run ended, or -1. */
  draw(run: Run, dt: number, ended = -1): void {
    const { uniforms: u, crowds, renderer, scene } = this, beat = run.beat, D = TILES_OF[run.level], reach = SEEN;
    if (this.stale) this.fits();
    const kick = this.hears(run, beat);
    u.uBeat.value = beat, u.uAt.value = beat * D, u.uKick.value = kick, u.uLit.value += (run.lit - u.uLit.value) * Math.min(1, dt * 3);
    this.flash = Math.max(0, this.flash - dt * 0.9), this.shake = Math.max(0, this.shake - dt * 2);
    for (const w of u.uWaves.value as THREE.Vector4[]) if (w.z > 0) w.y += dt * 34, w.z = Math.max(0, w.z - dt * (0.35 + w.z * 0.7));
    this.lookOf(beat, kick), this.builds(run, beat, reach);
    if (crowds) {
      const { goods, engines, boxes, coins, arrows, glows } = crowds;
      goods.begin(), engines.begin(), boxes.begin(), coins.begin(), arrows.begin(), glows.begin();
      layLine(run, beat, reach, kick, this.goods, crowds), this.poses(run, dt, ended, crowds);
      if (this.host.effects && ended < 0) this.rush(run, beat, D, crowds);
      glows.fly(dt, beat * D);
      goods.end(), engines.end(), boxes.end(), coins.end(), arrows.end(), glows.end();
    }
    this.last = beat;
    const camera = this.aims(run, dt, kick, ended);
    renderer.render(scene, camera);
    this.paces(dt);
  }
  /** A phone that does not keep up draws a little less fine, step by step, and stays so. */
  private paces(dt: number): void {
    if (dt <= 0 || dt >= 0.1) return;
    this.slow += dt > LATE ? 1 : 0;
    if (++this.seen < 90) return;
    const ratio = this.renderer.getPixelRatio();
    if (this.slow > 45 && ratio > PLAIN_RATIO) this.renderer.setPixelRatio(Math.max(PLAIN_RATIO, ratio - 0.25)), this.size.stale = true;
    this.seen = this.slow = 0;
  }
  private seen = 0;
  private slow = 0;
  /** Lines of light that pass by: the faster the multiplier, the more. */
  private rush(run: Run, beat: number, D: number, { boxes }: Crowds): void {
    const { glow } = LOOKS[ageAt(beat)], n = 4 + run.times * 2;
    for (let i = 0; i < n; i++) {
      const k = i * 0.618 % 1, side = i % 2 ? 1 : -1, y = 26 - (beat * 1.9 + i * 3.7) % 9 * 3.6;
      boxes.put(side * (2.6 + k * 2.6), beat * D + y, ROOF - 0.6 + (i * 0.37 % 1) * 3.4, 0.018, 2.6, 0.018, glow, 0.8);
    }
  }
  private poses(run: Run, dt: number, ended: number, { glows, boxes }: Crowds): void {
    const { hero } = this, { beat, x, z } = run, { body } = hero;
    this.lean += ((run.lane - x) * 0.7 - this.lean) * Math.min(1, dt * 16);
    let high = z, on = beat * TILES_OF[run.level];
    if (ended >= 0) {
      const last = this.fell;
      hero.pose(last === "gap" ? "Fall" : "Die", Math.min(2.99, ended * 5));
      if (last === "gap") high = -Math.min(9, ended * ended * 9);
      else on -= Math.min(1.1, ended * 3), high = Math.max(0, 0.9 * Math.sin(Math.min(1, ended / 0.4) * Math.PI));
    } else if (run.beat - run.stumbled < 1.2) hero.pose("Stumble", (beat - run.stumbled) * 3.3);
    else if (run.aloft) hero.pose("Leap", Math.min(2.99, (beat - run.jumped) / JUMP * 3));
    else if (run.sliding) hero.pose("Slide", Math.min(2.99, (beat - run.slid) * 6));
    // its feet fall on the beat
    else hero.pose("Sprint", beat * 4 + 400);
    body.position.set(x, on - beat * TILES_OF[run.level], ROOF + 0.02 + high), body.rotation.z = Math.PI - this.lean * 0.9;
    const blinks = beat < run.safe && Math.floor(beat * 8) % 2 === 1 && ended < 0;
    body.visible = !blinks;
    // it stands out of the night, whatever is behind
    glows.put(x, 0.7, ROOF + 0.45 + high, LOOKS[ageAt(beat)].glow, 2.6, 0.28);
    if (run.shield) glows.put(x, 0, ROOF + 0.55 + high, FOUND.shield, 2.6, 0.75);
    if (beat < run.magnet) for (let i = 0; i < 5; i++) { const a = beat * 4 + i * 1.257; glows.put(x + Math.cos(a) * 0.7, Math.sin(a) * 0.7, ROOF + 0.5 + high, FOUND.magnet, 0.5, 0.9); }
    if (beat < run.lights) boxes.put(x, beat * TILES_OF[run.level], ROOF + 0.02, 0.8, 0.8, 0.015, FOUND.lights, 1);
  }
  /** What ended the run. */
  fell: string | null = null;

  private aims(run: Run, dt: number, kick: number, ended: number): THREE.Camera {
    const { w, h } = this.size, stands = h > w, shakes = this.host.effects ? this.shake * 0.16 : 0, jx = (Math.random() - 0.5) * shakes, jz = (Math.random() - 0.5) * shakes, turn = Math.max(0, ended);
    this.x += (run.x - this.x) * Math.min(1, dt * 9);
    const { back } = this, far = stands ? 6.6 : 5.8, x = this.x * 0.82, angle = turn * 0.35, lift = run.z * 0.3;
    back.fov = (stands ? 68 : 54) + (this.host.effects ? run.times * 0.7 - kick * 0.8 : 0);
    back.position.set(x + jx + Math.sin(angle) * far, -Math.cos(angle) * far, ROOF + 3.9 + lift + jz + turn * 0.25), back.lookAt(x * 1.04 * Math.cos(angle), 5 * Math.max(0, 1 - turn), ROOF + 0.55 + lift * 0.6);
    if (this.host.effects) back.rotateZ(-this.lean * 0.05);
    back.updateProjectionMatrix(), back.updateMatrixWorld(true);
    // where the horizon is, for the sky
    const v = eye.set(back.position.x, 1e4, back.position.z).project(back);
    (this.uniforms.uView.value as THREE.Vector3).set(v.y, w / h, back.position.x * 0.012), this.uniforms.uTall.value = this.renderer.getPixelRatio() * h / 2 / Math.tan(back.fov * Math.PI / 360);
    return back;
  }
  private fits(): void {
    const { canvas, renderer, size, uniforms: u, back } = this, w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    size.w = w, size.h = h, size.stale = false, renderer.setSize(w, h, false), back.aspect = w / h;
    (u.uHaze.value as THREE.Vector2).set(24, 80);
  }
  close(): void {
    removeEventListener("resize", this.grows);
    for (const m of this.models) m.swarm.dispose();
    if (this.crowds) for (const c of Object.values(this.crowds)) c.dispose();
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(), (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); });
    this.renderer.dispose(), this.renderer.forceContextLoss();
  }
}
const eye = new THREE.Vector3(), PLAIN: RGB = [1, 1, 1], shapes: Model[] = [];
