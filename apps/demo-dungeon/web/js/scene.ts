/**
 * The dungeon on the screen, in the game's own view (asset/voxelEnv/render.ts) but drawn by the graphics card: the
 * dungeons are in no sheet of the game. One mesh for the dungeon, which makes itself appear and opens before the
 * player what stands in the way; the figure of the player over it.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { DEFAULT_LIGHT, TO_CAMERA } from "@iso-engine/asset/voxelEnv/render.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/dungeonScene.ts";
import { Herd } from "./beasts/herd.ts";
import { type Packed, RISE } from "./pack.ts";
import { FOLK } from "./beasts/catalog.ts";
import { HERO_LIFE, type Level, type Weapon, WEAPONS } from "./beasts/hero.ts";
import type { Boost } from "@iso-engine/generator/voxelBuilding/dungeonDressing.ts";
import { type Held, Player } from "./player.ts";
import { levelAt, walk } from "./walk.ts";

/** Tiles a second: the player of Iso game 2 when it runs (game-iso2, play/walk.ts: SPEED x RUN). */
const SPEED = 4.2 * 1.7;
/** Seconds a blow throws the player for, and it is seen struck. */
const THROWN = 0.32, STRUCK = 0.5;
/** Seconds all but stops when a blow lands on the player or the boss, on another; tiles the view shakes by. */
const STOP = { hero: 0.09, boss: 0.05, beast: 0.03 }, SHAKE = { hero: 0.28, boss: 0.09, beast: 0 };
/** Css px of one unit: the least and the most, and how near the player is followed. */
const ZOOM_MIN = 5, ZOOM_MAX = 130, NEAR = 58;
/** The middle of the player over its feet. */
const WAIST = 0.45;
const OUT = new THREE.Vector3(...TO_CAMERA).normalize();
/** On the ground: to the right of the screen, and up it. */
const RIGHT = new THREE.Vector3(1, -1, 0).normalize(), UP = OUT.clone().cross(RIGHT);

/** The view of the game: `look` in the middle of a window of w x h css px, `zoom` px for one unit. */
export function aimCamera(camera: THREE.OrthographicCamera, look: THREE.Vector3, zoom: number, w: number, h: number): void {
  camera.right = w / 2 / zoom, camera.top = h / 2 / zoom, camera.left = -camera.right, camera.bottom = -camera.top;
  camera.up.copy(UP);
  camera.position.copy(look).addScaledVector(OUT, 300);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

export const VERTEX = `
attribute vec4 aColor; attribute vec4 aTile;
uniform float uTime;
varying vec3 vColor; varying vec3 vView; varying float vUp; varying float vHigh;
void main() {
  float t = clamp((uTime - aTile.w) / ${RISE.toFixed(2)}, 0.0, 1.0);
  float u = 1.0 - t;
  float e = 1.0 - u * u * u;
  vec3 p = position;
  // the ground comes up from below tile by tile; what stands on it grows out of it, a little too high first
  if (aColor.a > 0.5) p.z = aTile.z + (p.z - aTile.z) * (1.0 - u * u * (1.0 - 1.9 * t));
  else { p.z -= u * u * u * 5.0; p.xy = mix(aTile.xy, p.xy, e); }
  vec4 v = viewMatrix * vec4(p, 1.0);
  vColor = aColor.rgb; vView = v.xyz; vUp = aColor.a > 0.5 ? position.z - aTile.z : 0.0; vHigh = position.z;
  gl_Position = t > 0.0 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const FRAGMENT = `
precision highp float;
uniform vec4 uPlayer; uniform float uFeet;
varying vec3 vColor; varying vec3 vView; varying float vUp; varying float vHigh;
void main() {
  // what stands, or a hill, nearer than the player, round it on the screen, is seen through: one px in four is left
  if (uPlayer.w > 0.5 && (vUp > 0.12 || vHigh > uFeet + 0.5) && vView.z > uPlayer.z + 0.35) {
    float r = length((vView.xy - uPlayer.xy) / vec2(1.5, 1.7));
    vec2 c = mod(floor(gl_FragCoord.xy), 2.0);
    float grain = (c.x * 2.0 + c.y * 3.0 - c.x * c.y * 4.0 + 0.5) / 4.0;
    if (max(0.13, smoothstep(0.65, 1.0, r)) < grain) discard;
  }
  gl_FragColor = vec4(vColor, 1.0);
}`;

/** What the menus show of the fight. */
export interface Fight {
  /** Shares, 0 to 1. */
  life: number;
  boosts: Record<Boost, number>;
  /** The boss, once it saw the player. */
  boss: { name: string; life: number; wild: boolean; struck: number } | null;
  /** Seconds since the player was struck. */
  struck: number;
  /** What it strikes with. */
  weapon: Weapon;
  /** The beasts that stand, and whether the boss does. */
  left: number;
  chief: boolean;
  over: "" | "won" | "dead";
}

export class DungeonView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);
  private look = new THREE.Vector3();
  private zoom = 10;
  /** Where the view is going, softly. */
  private aim: { at: THREE.Vector3; zoom: number } | null = null;
  private uniforms = { uTime: { value: 0 }, uPlayer: { value: new THREE.Vector4() }, uFeet: { value: 0 } };
  private material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms });
  private mesh: THREE.Mesh | null = null;
  private player = new Player();
  private herd: Herd | null = null;
  /** The blow that throws the player, and the seconds since. */
  private blow = { x: 0, y: 0, since: 9 };
  private was = 0;
  /** Seconds since the player fell. */
  private fallen = 0;
  /** Seconds all is still held by a blow; how far the view shakes. */
  private stop = 0;
  private shake = 0;
  private calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private dirty = true;
  private made: Packed | null = null;
  /** Where the player is, or null: nobody walks yet. */
  at: { x: number; y: number; z: number } | null = null;
  /** The way asked for, on the ground, 1 long at most. */
  way: [number, number] = [0, 0];
  /** The blow is asked for: as long as a key is held, or once. */
  striking = false;
  once = false;
  /** Told of the fight at each picture while somebody walks. */
  told: (fight: Fight) => void = () => {};
  /** Px drawn for one of the page. */
  private ratio = 2;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x232325);
    const { sky, ground, sun, skyIntensity, sunIntensity, sunDir } = DEFAULT_LIGHT, color = (c: readonly number[]) => new THREE.Color(c[0], c[1], c[2]);
    const above = new THREE.HemisphereLight(color(sky), color(ground), skyIntensity * 1.35), light = new THREE.DirectionalLight(color(sun), sunIntensity);
    above.position.set(0, 0, 1), light.position.set(sunDir[0], sunDir[1], sunDir[2]);
    this.player.body.visible = false;
    this.scene.add(above, light, this.player.body);
    this.size();
    addEventListener("resize", () => (this.size(), this.at || this.whole()));
  }

  private size(): void {
    this.renderer.setPixelRatio(Math.min(this.ratio, devicePixelRatio || 1));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.dirty = true;
  }

  /** Draws as fine as this from now on; under one px for one, the px stay square. */
  define(ratio: number): void {
    this.ratio = ratio;
    this.canvas.style.imageRendering = ratio < 1 ? "pixelated" : "";
    this.size();
  }

  /** Another dungeon in place of the one shown (null: none): it starts to appear, and nobody is in it. */
  show(made: Packed | null, level: Level = "normal"): void {
    this.leave();
    if (this.mesh) this.scene.remove(this.mesh), this.mesh.geometry.dispose(), this.mesh = null;
    if (this.herd) this.scene.remove(this.herd.group), this.herd.dispose(), this.herd = null;
    this.made = made;
    this.dirty = true;
    if (!made) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(made.position, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(made.color, 4, true));
    g.setAttribute("aTile", new THREE.BufferAttribute(made.tile, 4));
    g.setIndex(new THREE.BufferAttribute(made.index, 1));
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.herd = new Herd(made, level);
    this.scene.add(this.mesh, this.herd.group);
    // somebody who asked for less motion sees it whole at once
    this.uniforms.uTime.value = matchMedia("(prefers-reduced-motion: reduce)").matches ? made.shown : 0;
    this.whole();
    this.jump();
  }

  /** The whole dungeon in the window. */
  whole(): void {
    if (!this.made) return;
    const { x0, x1, y0, y1 } = this.made.box, wide = (x1 - x0 + y1 - y0) * Math.SQRT1_2;
    // the menus take the top and the bottom
    this.aim = { at: new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, 0.6), zoom: Math.max(ZOOM_MIN, Math.min(innerWidth / (wide + 2), (innerHeight - 130) / (wide * OUT.z + 6))) };
  }
  private jump(): void {
    if (this.aim) this.look.copy(this.aim.at), this.zoom = this.aim.zoom, this.aim = null;
  }

  /** The player stands before the gate; the dungeon is whole at once. */
  enter(): void {
    if (!this.made) return;
    const { start, grid, shown } = this.made;
    this.uniforms.uTime.value = Math.max(this.uniforms.uTime.value, shown);
    this.at = { ...start, z: Math.max(0, levelAt(grid, start.x, start.y)) * LEVEL_Z };
    this.way = [0, 0], this.blow.since = 9;
    this.stop = this.shake = 0;
    this.player.flash(false);
    this.striking = this.once = false;
    this.herd?.arena.reset();
    this.player.face();
    this.player.body.visible = true;
    this.aim = { at: this.feet(), zoom: Math.max(this.zoom, NEAR) };
  }
  leave(): void {
    this.at = null;
    this.way = [0, 0];
    this.player.body.visible = false;
    this.uniforms.uPlayer.value.w = 0;
    this.dirty = true;
  }

  private feet = () => new THREE.Vector3(this.at!.x, this.at!.y, this.at!.z + WAIST);

  /** The view moved by hand, css px: only while nobody walks. */
  drag(dx: number, dy: number): void {
    if (this.at) return;
    this.aim = null;
    // on the ground: a px up the screen is longer there
    this.look.addScaledVector(RIGHT, -dx / this.zoom).addScaledVector(new THREE.Vector3(Math.SQRT1_2, Math.SQRT1_2, 0), dy / this.zoom / OUT.z);
    this.dirty = true;
  }
  zoomBy(k: number): void {
    const to = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, (this.aim?.zoom ?? this.zoom) * k));
    if (this.aim) this.aim.zoom = to;
    else this.zoom = to;
    this.dirty = true;
  }

  frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const real = Math.min(0.05, (now - this.was) / 1000), dt = this.at && this.stop > 0 ? real * 0.12 : real, { made, at, uniforms } = this;
    this.was = now;
    this.stop -= real, this.shake *= Math.exp(-9 * real);
    if (made && uniforms.uTime.value < made.shown) uniforms.uTime.value += dt, this.dirty = true;
    if (made && at) {
      const { blow } = this, [dx, dy] = this.way, left = Math.max(0, 1 - blow.since / THROWN), arena = this.herd!.arena, { hero } = arena;
      if ((this.striking || this.once) && blow.since > THROWN) arena.swing(this.player.facing);
      this.once = false;
      // it goes on, slower, while it strikes
      const own = blow.since < THROWN || hero.dead ? 0 : SPEED * hero.pace * (hero.swing === null ? 1 : 0.45);
      const to = walk(made.grid, at, (dx * own + blow.x * left + arena.pull.x) * dt, (dy * own + blow.y * left + arena.pull.y) * dt);
      const prey = { x: to.x, y: to.y, z: at.z, vx: (to.x - at.x) / dt || 0, vy: (to.y - at.y) / dt || 0 };
      at.x = to.x, at.y = to.y, blow.since += dt;
      at.z += (levelAt(made.grid, to.x, to.y) * LEVEL_Z - at.z) * (1 - Math.exp(-16 * dt));
      arena.update(dt, prey);
      const hit = arena.taken();
      for (const k of arena.hits) {
        // (a blow of this very picture)
        if (k.age > 0 || this.calm) continue;
        this.stop = Math.max(this.stop, STOP[k.on]), this.shake = Math.max(this.shake, SHAKE[k.on]);
      }
      if (hit) this.blow = { ...hit, since: 0 };
      if (hero.dead) this.fallen += dt;
      else this.fallen = 0;
      const { lands, long, pose, stick } = WEAPONS[hero.held];
      const held: Held | undefined = hero.dead ? { name: "Die", at: this.fallen * 4 } : hero.swing !== null ? { name: pose, stick, at: hero.swing < lands ? hero.swing / lands : 1 + (hero.swing - lands) / (long - lands) * 2, angle: hero.angle } : blow.since < STRUCK ? { name: "Hurt", at: blow.since / STRUCK * 3 } : undefined;
      this.player.update(dt, dx, dy, held);
      this.player.flash(hero.struck < 0.16);
      // it blinks as long as nothing can touch it
      this.player.body.visible = hero.dead || blow.since > 1 || blow.since < 0.2 || blow.since * 12 % 2 < 1.3;
      this.player.body.position.set(at.x, at.y, at.z);
      const boss = arena.beasts.find((b) => b.role === "boss");
      this.told({
        life: hero.life / HERO_LIFE, boosts: hero.boosts, struck: hero.struck, weapon: hero.weapon, chief: !!boss && boss.life > 0, left: arena.beasts.filter((b) => b.life > 0).length, over: hero.dead ? "dead" : arena.won ? "won" : "",
        boss: boss && boss.life > 0 && !["rest", "home"].includes(boss.state) ? { name: FOLK[made.id].name, life: boss.life / boss.whole, wild: boss.phase === 2, struck: boss.struck } : null,
      });
      if (this.aim) this.aim.at.copy(this.feet());
      else this.look.lerp(this.feet(), 1 - Math.exp(-9 * dt));
      this.dirty = true;
    } else if (made && this.herd) this.herd.arena.update(dt, null), this.dirty = true;
    if (this.aim) {
      const k = 1 - Math.exp(-5 * dt);
      this.look.lerp(this.aim.at, k);
      this.zoom *= (this.aim.zoom / this.zoom) ** k;
      if (Math.abs(this.aim.zoom / this.zoom - 1) < 0.004 && this.look.distanceTo(this.aim.at) < 0.05) this.aim = null;
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.dirty = false;
    this.draw();
  };

  private draw(): void {
    const { camera } = this;
    const t = this.was / 1000, look = this.look.clone().addScaledVector(RIGHT, this.shake * Math.sin(t * 90)).addScaledVector(UP, this.shake * Math.sin(t * 71 + 1));
    aimCamera(camera, look, this.zoom, innerWidth, innerHeight);
    if (this.at) {
      const p = this.feet().applyMatrix4(camera.matrixWorldInverse);
      this.uniforms.uPlayer.value.set(p.x, p.y, p.z, 1), this.uniforms.uFeet.value = this.at.z;
    }
    this.herd?.draw(this.uniforms.uTime.value);
    this.renderer.render(this.scene, camera);
  }
}
