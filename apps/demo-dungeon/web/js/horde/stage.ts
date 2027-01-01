/** The picture of the night: the camera from above or behind the hero, over the whole town before the night; the hero, the boss, and all the others put together. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { TO_CAMERA } from "@iso-engine/asset/voxelEnv/render.ts";
import { Behind } from "../behind.ts";
import { Figure, type Posed } from "../beasts/figure.ts";
import { FOLK } from "../beasts/catalog.ts";
import { Clouds } from "../clouds.ts";
import { Finish } from "../finish.ts";
import type { Packed } from "../pack.ts";
import { artRatio, Pixels } from "../pixels.ts";
import { type Held, Player } from "../player.ts";
import { aimCamera } from "../scene.ts";
import { THIRD_SCALE } from "../shared/third.ts";
import type { Puff } from "../sites.ts";
import { onGround } from "../walk.ts";
import type { SideHost } from "../others/types.ts";
import type { Night } from "./night.ts";
import { makeNight } from "./light.ts";
import { Show } from "./show.ts";
import { Sparks } from "./sparks.ts";
import { Swarm } from "./swarm.ts";
import { TownView } from "./townView.ts";

const OUT = new THREE.Vector3(...TO_CAMERA).normalize(), RIGHT = new THREE.Vector3(1, -1, 0).normalize(), UP = OUT.clone().cross(RIGHT);
/** Tiles across the short side of the window; css px of one at least and at most. */
const ACROSS = 14.5, ZOOM = [20, 60];
/** How far and how near the player may bring the view from above, of its own size. */
const NEARER = [0.45, 2.2];
/** How the 3D camera stands at first: higher and farther than in the other games, one is surrounded. */
const SIGHT = { pitch: 0.5, far: 7 };
/** Seconds the view leans to what rises. */
const PEEK = 1.2;
/** The movement of a boss for each thing it does. */
const POSES = { walk: "Walk", slam: "Smash", dash: "Sweep", cast: "Cast", aim: "Angry" } as const;
/** The light of the night, chapter after chapter. */
const SKIES = [0x1a2140, 0x231c40, 0x101a3c, 0x26142e];

export class Stage {
  readonly canvas = document.createElement("canvas");
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);
  readonly behind: Behind | null = null;
  private light = makeNight();
  readonly swarm = new Swarm(this.light);
  readonly town: TownView;
  readonly sparks = new Sparks(this.light);
  private show: Show;
  private player = new Player();
  private bosses: { figure: Figure; posed: Posed }[];
  private clouds = new Clouds(OUT, UP);
  private puffs: Puff[] = [];
  private pixels: Pixels | null = null;
  private finish: Finish | null = null;
  private look = new THREE.Vector3(0, -3, 0.45);
  private zoom = 30;
  /** As the player brought it: fingers apart, or the wheel. */
  private near = 1;
  private wide = 1;
  private now = 0;
  private shake = 0;
  private peek = { x: 0, y: 0, left: 0 };
  private sky = new THREE.Color();
  private w = 1;
  private h = 1;
  private fallen = 0;
  /** The whole town is looked at from above: before the night begins. */
  over = false;

  constructor(private host: SideHost, private night: Night) {
    const { definition: d } = host;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !d.palette, powerPreference: "high-performance" });
    this.canvas.style.imageRendering = d.ratio < 1 ? "pixelated" : "";
    if (d.palette) this.pixels = new Pixels();
    this.sparks.lift = (x, y) => night.ground.height(x, y);
    this.town = new TownView(this.light, night.ground), this.show = new Show(night, this.sparks, this.town);
    const above = new THREE.HemisphereLight(0xc8d4ff, 0x6a5a70, 0.85), moon = new THREE.DirectionalLight(0xfff0d8, 0.55);
    above.position.set(0, 0, 1), moon.position.set(-0.6, -0.3, 0.8);
    this.bosses = night.plan.chapters.map((c, i) => {
      const posed: Posed = { role: "boss", size: night.stages[i].boss.size, life: 1, clock: 0, born: -9, struck: 9, knock: 0, pose: { name: "Walk", at: 0 }, x: 0, y: 0, z: 0, heading: 0, lift: 0, phase: 1, fight: 0, kind: FOLK[c.folk].boss };
      const figure = new Figure(posed, new THREE.Color(FOLK[c.folk].colors[1]));
      return figure.body.visible = false, this.scene.add(figure.body), { figure, posed };
    });
    this.scene.add(above, moon, this.town.group, this.swarm.group, this.sparks.group, this.player.body, this.clouds.points);
    if (host.third || host.track === "3d") {
      // (it asks for a packed place: only its size and the colour of its ground are read)
      this.behind = new Behind({ grid: { x: -64, y: -64, w: 128, h: 128 }, color: new Uint8Array([30, 36, 48, 0]), index: new Uint32Array([0, 0, 0]) } as unknown as Packed, { ...SIGHT });
      this.scene.add(this.behind.land), this.player.body.scale.setScalar(THIRD_SCALE);
      if (host.fine && this.renderer.capabilities.isWebGL2) this.finish = new Finish();
    }
    this.sky.setHex(SKIES[0]), this.size();
  }
  size(): void {
    const { definition: d } = this.host, screen = devicePixelRatio || 1, ratio = this.finish ? Math.min(2, d.ratio * 2) : d.ratio;
    this.w = innerWidth, this.h = innerHeight;
    this.renderer.setPixelRatio(d.palette ? artRatio(ratio, screen) : Math.min(ratio, screen)), this.renderer.setSize(this.w, this.h, false);
    this.renderer.getDrawingBufferSize(this.sparks.view.value);
    this.zoom = Math.max(ZOOM[0], Math.min(ZOOM[1], Math.min(this.w, this.h) / ACROSS));
  }
  /** Nearer (`k` over 1) or farther. */
  zoomBy(k: number): void {
    if (this.behind) this.behind.zoom(k);
    else this.near = Math.max(NEARER[0], Math.min(NEARER[1], this.near * k));
  }
  /** A direction on the screen (x right, y up) as one on the ground. */
  way(x: number, y: number): [number, number] {
    return this.behind ? this.behind.way(x, y) : onGround(x, y);
  }
  shakes(k: number): void {
    if (this.host.effects) this.shake = Math.max(this.shake, k);
  }
  /** A bonus acts: its picture. */
  pulses(kind: string): void {
    this.show.pulse(kind);
  }
  ticks(): void {
    this.show.ticks();
  }
  firework(): void {
    this.show.firework();
  }

  /** The town is made anew: its mesh is sent to the graphics card at once, and the smoke of the game comes with what is new. */
  built(made: Packed, at?: { x: number; y: number }): void {
    this.town.set(made);
    // the far land of a 3D night lies under the lowest ground
    if (this.behind) this.behind.land.position.z = this.town.lowest - 0.8;
    this.puffs = this.host.effects && !this.behind ? [...made.puffs] : [];
    if (at) this.peek = { x: at.x, y: at.y, left: PEEK };
  }
  /** Where a point of the ground is on the window; out of it: beyond -1 to 1. */
  seen(x: number, y: number, z = 0): { x: number; y: number; behind: boolean } {
    const p = this.at.set(x, y, z).project(this.behind && !this.over ? this.behind.camera : this.camera);
    return { x: p.x, y: p.y, behind: p.z > 1 };
  }

  /** One picture; `dt`: seconds of the night, `real`: of the clock. */
  draw(dt: number, real: number, aside: number): void {
    const { night, look, light, peek, scene, over } = this, { hero } = night, passing = night.passing, now = this.now += dt;
    const behind = over ? null : this.behind;
    peek.left = Math.max(0, peek.left - real), this.shake *= Math.exp(-8 * real);
    light.uNow.value = now, light.uHero.value.set(hero.x, hero.y, night.over === "lost" ? 3 : 6.5);
    this.sky.lerp(this.tone.setHex(SKIES[Math.min(SKIES.length - 1, night.age + (passing > 1 ? 1 : 0))]), 1 - Math.exp(-2 * real));
    // (dawn comes over a night that is won)
    const dawn = this.dawn = night.over === "won" ? Math.min(1, this.dawn + real * 0.25) : 0;
    // from above: more of the moon, one must see the town
    const moon = over ? 0.3 : 0.08;
    light.uSky.value.setRGB(0.19 + moon + 0.6 * dawn, 0.22 + moon + 0.45 * dawn, 0.36 + moon + 0.25 * dawn);
    light.uFar.value.set(this.sky.r * 0.5 + dawn * 0.6, this.sky.g * 0.5 + dawn * 0.35, this.sky.b * 0.5 + dawn * 0.3, behind ? 1 : 0);
    this.renderer.setClearColor(this.far.setRGB(light.uFar.value.x, light.uFar.value.y, light.uFar.value.z));
    this.town.update(night, dt, now);
    this.swarm.draw(night.foes, night.age, now, this.sparks.lift);
    this.hero(dt), this.boss();
    this.sparks.start(), this.show.draw(dt, now, 17 * this.renderer.getPixelRatio()), this.sparks.end(dt);

    // the camera: with the hero; a little to what rises; over all the town before the night, when a boss fell and when the night is won
    const lean = peek.left > 0 ? 0.3 * Math.sin(Math.min(1, peek.left / PEEK) * Math.PI) : 0, all = over || passing >= 0 || night.over === "won";
    const span = this.town.span, wide = all ? Math.min(1, Math.min(this.w, this.h) / (span * 0.95) / this.zoom) : 1;
    this.wide += (wide - this.wide) * (1 - Math.exp(-(over ? 6 : 2.2) * real));
    const x = hero.x + (peek.x - hero.x) * lean, y = hero.y + (peek.y - hero.y) * lean;
    this.goal.set(x, y, night.ground.height(x, y) + 0.45);
    if (all && !behind) this.goal.set(this.town.middle.x, this.town.middle.y, 0.5);
    look.lerp(this.goal, 1 - Math.exp(-(behind ? 14 : all ? 5 : 8) * real));
    const a = this.shake * Math.sin(now * 90), b = this.shake * Math.sin(now * 71 + 1);
    if (this.behind) this.behind.land.visible = !over;
    if (behind) {
      behind.update(real, look, aside), behind.aim(look, this.w / this.h, [a * 0.4, b * 0.4]);
      scene.background = this.far, behind.land.material.color.copy(this.far);
      this.clouds.points.visible = false;
    } else {
      scene.background = null;
      const to = this.at.copy(look).addScaledVector(RIGHT, a).addScaledVector(UP, b), zoom = this.zoom * this.near * this.wide;
      if (this.pixels) { const px = 1 / (zoom * this.renderer.getPixelRatio()); for (const w of [RIGHT, UP]) { const d = to.dot(w); to.addScaledVector(w, Math.round(d / px) * px - d); } }
      aimCamera(this.camera, to, zoom, this.w, this.h);
      if (this.host.effects) this.clouds.draw(this.puffs, this.town.time.value, zoom * this.renderer.getPixelRatio());
      else this.clouds.points.visible = false;
    }
    const eye = behind?.camera ?? this.camera, p = this.at.set(hero.x, hero.y, night.ground.height(hero.x, hero.y) + 0.45).applyMatrix4(eye.matrixWorldInverse);
    this.town.eye.value.set(p.x, p.y, p.z, all ? 0 : 1);
    if (behind && this.finish) this.finish.draw(this.renderer, scene, behind.camera, this.host.definition.palette);
    else if (this.pixels) this.pixels.draw(this.renderer, scene, eye);
    else this.renderer.render(scene, eye);
  }
  private dawn = 0;
  private tone = new THREE.Color();
  private far = new THREE.Color();
  private goal = new THREE.Vector3();
  private at = new THREE.Vector3();

  private hero(dt: number): void {
    const { night, player } = this, { hero } = night, fast = Math.hypot(hero.vx, hero.vy), walks = fast > 0.4 && !night.over;
    this.fallen = night.over === "lost" ? this.fallen + dt : 0;
    const held: Held | undefined = night.over === "lost" ? { name: "Die", at: this.fallen * 4 } : night.over === "won" ? { name: "Cheer", at: this.now * 4 % 3 } : hero.swing < 0.26 ? { name: "Attack horizontal", stick: 1, at: hero.swing / 0.26 * 2.99, angle: hero.aim } : undefined;
    player.update(dt, walks ? Math.cos(hero.look) : 0, walks ? Math.sin(hero.look) : 0, held);
    player.flash(hero.struck < 0.12), player.body.position.set(hero.x, hero.y, night.ground.height(hero.x, hero.y));
  }
  private boss(): void {
    const { night } = this, i = night.boss.at;
    this.bosses.forEach(({ figure, posed }, age) => {
      if (age !== night.age || i < 0) return void (figure.body.visible = false);
      const { foes, boss } = night, name = POSES[boss.does];
      posed.x = foes.x[i], posed.y = foes.y[i], posed.z = night.ground.height(foes.x[i], foes.y[i]), posed.heading = foes.look[i], posed.struck = foes.struck[i], posed.life = 1, posed.born = 0, posed.fight = this.now;
      posed.phase = foes.life[i] < foes.whole[i] * 0.45 ? 2 : 1, posed.pose.name = name, posed.pose.at = name === "Walk" ? foes.turn[i] * 4 % 4 : Math.min(3.99, boss.clock * 3.6);
      figure.update(foes.age[i]);
    });
  }
  dispose(): void {
    for (const b of this.bosses) b.figure.dispose();
    this.behind?.dispose(), this.town.dispose(), this.swarm.dispose(), this.sparks.dispose(), this.clouds.points.geometry.dispose();
    this.renderer.dispose(), this.renderer.forceContextLoss();
  }
}
