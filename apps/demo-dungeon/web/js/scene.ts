/**
 * The dungeon on the screen, in the game's own view (asset/voxelEnv/render.ts) but drawn by the graphics card: the
 * dungeons are in no sheet of the game. One mesh for the dungeon, which makes itself appear and opens before the
 * player what stands in the way; the figure of the player over it.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { DEFAULT_LIGHT, TO_CAMERA } from "@iso-engine/asset/voxelEnv/render.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { SoftRise } from "@iso-engine/iso/softRise.ts";
import { Herd } from "./beasts/herd.ts";
import { Heist, type HeistEvent } from "./city/heist.ts";
import { CityView, COVERED } from "./city/view.ts";
import type { Contest } from "./grand/contest.ts";
import { poseOf } from "./grand/pose.ts";
import { GrandView } from "./grand/view.ts";
import { Clouds } from "./clouds.ts";
import { artRatio, Pixels } from "./pixels.ts";
import { Finish } from "./finish.ts";
import { EAVES, KINDS, type Packed, RISE } from "./pack.ts";
import { CHARGED, DODGE, HERO_LIFE, type Level, type Weapon } from "./beasts/hero.ts";
import { Arena } from "./beasts/arena.ts";
import type { Seal } from "./beasts/seals.ts";
import type { Boost } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import { type Held, Player } from "./player.ts";
import { Relic, relicSpot } from "./meta/relic.ts";
import { FINE } from "./stealth/light.ts";
import { Patrol } from "./stealth/draw.ts";
import { SAFE, Watch } from "./stealth/watch.ts";
import { Blaze } from "./fire/blaze.ts";
import { Brigade } from "./fire/draw.ts";
import { Freight } from "./haul/draw.ts";
import { DOES } from "./haul/panel.ts";
import { Round } from "./haul/round.ts";
import { Carnival } from "./feast/draw.ts";
import { Parade } from "./feast/parade.ts";
import { Life, shining } from "./decks/life.ts";
import { Behind, HAZE, type Sight, SIGHT } from "./behind.ts";
import { THIRD_SCALE, type ThirdAction, third } from "./shared/third.ts";
import { blockedMap, DOTS, type Grid, levelAt, onGround, SLIM, stroll, walk } from "./walk.ts";

/** Tiles a second: the player of Iso game 2 when it runs (game-iso2, play/walk.ts: SPEED x RUN). */
const SPEED = 4.2 * 1.7;
/** How much faster than in the game all is built, and more still while its next step waits. */
const PACE = 4, HURRY = 2.2;
/** How much faster a mission goes when asked. Seconds a blow throws the player for, and it is seen struck. */
const FAST = 2, THROWN = 0.32, STRUCK = 0.5;
/** Seconds all but stops when a blow lands on the player or the boss, on another; tiles the view shakes by. */
const STOP = { hero: 0.09, boss: 0.05, beast: 0.03 }, SHAKE = { hero: 0.28, boss: 0.09, beast: 0 };
/** Css px of one unit: the least and the most, and how near the player is followed; in a mission one sees them come from farther. */
/** Tiles beside a flame a press still means it. */
const BESIDE = 2.4;
const ZOOM_MIN = 5, ZOOM_MAX = 130, NEAR = 58, OVERSEE = 46;
/** How dark an arena gets once it is done. */
const EVENING = 0.75;
/** The middle of the player over its feet. */
const WAIST = 0.45;
const OUT = new THREE.Vector3(...TO_CAMERA).normalize();
/** How much of its height one sees of what stands, from there. */
const FLAT = Math.hypot(OUT.x, OUT.y);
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

/** The beats of a house in the game (growEffect/frames.ts): walls in three jumps, the roof lands at the big one. */
export const VERTEX = `
attribute vec4 aColor; attribute vec4 aTile;
uniform float uTime;
varying vec3 vColor; varying vec3 vView; varying float vUp; varying float vHigh; varying float vCut; varying vec2 vGround;
float soft(float v) { return smoothstep(0.0, 1.0, v); }
// squash and stretch of what pops up, and of what lands
float pop(float s) { return s < 0.07 ? 0.35 + 0.95 * soft(s / 0.07) : s < 0.15 ? 1.3 - 0.42 * soft((s - 0.07) / 0.08) : 0.88 + 0.12 * soft((s - 0.15) / 0.09); }
float land(float s) { return s < 0.05 ? 1.0 - 0.22 * soft(s / 0.05) : s < 0.14 ? 0.78 + 0.32 * soft((s - 0.05) / 0.09) : 1.1 - 0.1 * soft((s - 0.14) / 0.08); }
void main() {
  float kind = aColor.a * 255.0, s = uTime - aTile.w, tall = 1.0, lift = 0.0;
  bool seen = s >= 0.0;
  vec3 p = position;
  vCut = -1.0;
  if (kind < ${(KINDS.gone / 2).toFixed(1)}) {
    // the ground comes up from below tile by tile
    float u = 1.0 - clamp(s / ${RISE.toFixed(2)}, 0.0, 1.0);
    seen = s > 0.0;
    p.z -= u * u * u * 5.0; p.xy = mix(aTile.xy, p.xy, 1.0 - u * u * u);
  } else if (kind < ${((KINDS.gone + KINDS.pop) / 2).toFixed(1)}) {
    seen = s < 0.16;
    if (s > 0.0) tall = 1.06 - 0.96 * soft(s / 0.16);
  } else if (kind < ${((KINDS.pop + KINDS.wall) / 2).toFixed(1)}) tall = pop(s);
  else if (kind < ${((KINDS.wall + KINDS.roof) / 2).toFixed(1)}) {
    float beats = step(0.07, s) + step(0.21, s) + step(0.35, s);
    seen = beats > 0.0;
    tall = s < 0.53 ? pop(s - (0.14 * beats - 0.07)) : land(s - 0.53);
    if (s < 0.53) vCut = (position.z - aTile.z) / max(0.01, aTile.x) - ${EAVES} * beats / 3.0;
  } else {
    seen = s > 0.4;
    lift = 1.4 * soft((0.53 - s) / 0.13);
    if (s > 0.53) tall = land(s - 0.53);
  }
  if (kind > ${(KINDS.gone / 2).toFixed(1)}) p.z = aTile.z + (p.z - aTile.z) * tall + lift;
  vec4 v = viewMatrix * vec4(p, 1.0);
  vGround = p.xy;
  vColor = aColor.rgb; vView = v.xyz; vUp = kind > ${(KINDS.gone / 2).toFixed(1)} ? position.z - aTile.z : 0.0; vHigh = position.z;
  gl_Position = seen ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const FRAGMENT = `
precision highp float;
uniform vec4 uPlayer; uniform float uFeet; uniform float uNight; uniform sampler2D uLight; uniform vec4 uField; uniform float uMarks; uniform sampler2D uBlocked; uniform float uFires; uniform sampler2D uFire; uniform vec4 uHaze;
varying vec3 vColor; varying vec3 vView; varying float vUp; varying float vHigh; varying float vCut; varying vec2 vGround;
void main() {
  // the walls are not that high yet
  if (vCut > 0.0) discard;
  // what stands, or a hill, nearer than the player, round it on the screen, is seen through: one px in four is left
  if (uPlayer.w > 0.5 && (vUp > 0.12 || vHigh > uFeet + 0.5) && vView.z > uPlayer.z + 0.35) {
    // (the camera behind the player never moves for a wall: all that is near it is gone, then what hides the player is opened)
    float way = uHaze.a > 0.5 ? smoothstep(min(2.5, -0.45 * uPlayer.z), min(3.6, -0.65 * uPlayer.z), -vView.z) : 1.0;
    float r = uHaze.a > 0.5 ? length((vView.xy * uPlayer.z / vView.z - uPlayer.xy) / vec2(1.3, 1.4)) : length((vView.xy - uPlayer.xy) / vec2(1.5, 1.7));
    vec2 c = mod(floor(gl_FragCoord.xy), 2.0);
    float grain = (c.x * 2.0 + c.y * 3.0 - c.x * c.y * 4.0 + 0.5) / 4.0;
    if (max(0.13, smoothstep(0.65, 1.0, r)) * way < grain) discard;
  }
  vec3 c = vColor;
  // a quarter that burns: what was felled is gone, what burns is charred and glows, what is wet is darker, foam is white
  if (uFires > 0.5) {
    vec4 f = texture2D(uFire, (vGround - uField.xy) / uField.zw);
    if (f.a > 0.5 && vUp > 0.04) discard;
    c = mix(c, vec3(0.09, 0.075, 0.07) + c * 0.12, f.r);
    c = f.b > 0.75 ? mix(c, vec3(0.93, 0.97, 1.0), 0.6) : mix(c, c * vec3(0.55, 0.72, 0.95), f.b);
    c = mix(c, vec3(1.0, 0.42, 0.12), f.g * 0.5);
  }
  // the ground that stops a walker, and the foot of what stands on it, are darker
  if (uMarks > 0.0) c *= 1.0 - 0.62 * uMarks * texture2D(uBlocked, (vGround - uField.xy) / uField.zw).r * (1.0 - smoothstep(0.15, 0.8, vUp));
  // by night: blue and dark, warm where a lamp shines
  if (uNight > 0.0) c = mix(c, mix(c * vec3(0.34, 0.41, 0.62), c * vec3(1.12, 0.98, 0.74), texture2D(uLight, (vGround - uField.xy) / uField.zw).r), uNight);
  // behind the player: what is far fades into the sky
  if (uHaze.a > 0.5) c = mix(c, uHaze.rgb, smoothstep(${HAZE.from.toFixed(1)}, ${HAZE.to.toFixed(1)}, -vView.z));
  gl_FragColor = vec4(c, 1.0);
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
  /** Shares: until it may dodge again, of a charged blow. */
  dodge: number;
  charge: number;
  seals: readonly Seal[];
  /** All of it. */
  arena: Arena;
  over: "" | "won" | "dead";
}

/** The step asked for, not one on the way to it. */
const isLast = ({ grows }: Packed) => !grows || grows.step >= grows.wanted;

/** Ms between two pictures, at least. */
const FASTEST = 10;

/** The sky of a feast seen from behind. */
const NIGHT_SKY = 0x26304d;
/** Css px the menus take on the sides of the window. */
export interface Room { top: number; bottom: number; right: number }

export class DungeonView {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);
  /** The steps of the ground do not shake the view. */
  private rise = new SoftRise(1.5 * LEVEL_Z);
  private look = new THREE.Vector3();
  private zoom = 10;
  /** Where the view is going, softly. */
  private aim: { at: THREE.Vector3; zoom: number } | null = null;
  private uniforms = { uTime: { value: 0 }, uPlayer: { value: new THREE.Vector4() }, uFeet: { value: 0 }, uNight: { value: 0 }, uLight: { value: null as THREE.Texture | null }, uField: { value: new THREE.Vector4(0, 0, 1, 1) }, uMarks: { value: 0 }, uBlocked: { value: null as THREE.Texture | null }, uFires: { value: 0 }, uFire: { value: null as THREE.Texture | null }, uHaze: { value: new THREE.Vector4() } };
  private material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms });
  private mesh: THREE.Mesh | null = null;
  private clouds = new Clouds(OUT, UP);
  /** The steps of a dungeon that grows that wait for the one shown to be built. */
  private queue: { made: Packed; level: Level; night?: Contest | Heist }[] = [];
  /** Told of each dungeon as it begins to appear. */
  shows: (made: Packed) => void = () => {};
  /** Told when the last step asked for is all made (it may be shown at once: `skip`), and when all of it stands. */
  whole = { made: () => {}, built: () => {} };
  private stands = true;
  private player = new Player();
  private herd: Herd | null = null;
  /** Who keeps the outpost, once it stands whole. */
  private patrol: Patrol | null = null;
  /** Who fights the fire of a quarter, once it stands whole. */
  private brigade: Brigade | null = null;
  /** The workshops, the stores and the carts, once all stands. */
  private freight: Freight | null = null;
  /** The feast of a quarter, once all stands. */
  private carnival: Carnival | null = null;
  /** All the games of « La Grande Arène », once it is played. */
  private grand: GrandView | null = null;
  /** The town of « Les Mauvais Coups », once it is played. */
  private city: CityView | null = null;
  /** The dash was asked. */
  dash = false;
  get town(): boolean {
    return !!this.city;
  }
  /** Told of the town at each picture while it is played, with where a point of it is on the page. */
  prowled: (h: Heist, seen: (x: number, y: number, z: number) => [number, number]) => void = () => {};
  /** Told of the night at each picture while it is played, with where a point of it is on the page. */
  fought: (c: Contest, seen: (x: number, y: number, z: number) => [number, number]) => void = () => {};
  /** Who strolls in the arena one builds; from one of its steps to the next they stay. */
  private life: Life | null = null;
  /** How dark it is over an arena, and is to be. */
  private eve = 0;
  /** Told of each picture of an arena, with where a point of it is on the page. */
  raised: (seen: (x: number, y: number, z: number) => [number, number]) => void = () => {};
  /** Told of the tile that was pressed, as long as an arena is built. */
  planted: ((at: { x: number; y: number }) => void) | null = null;
  /** Css px the menus take: over an arena, and over a place before one goes in. */
  room = (): Room => ({ top: 85, bottom: 85, right: 0 });
  /** Ms until which the view stays where a finger put it. */
  private mine = 0;
  /** What is hidden there; told when it is taken. */
  relic: Relic | null = null;
  found: () => void = () => {};
  /** Told how near it is, 0 to 1, and whether it was taken. */
  felt: (near: number, got: boolean) => void = () => {};
  /** Nothing moves: a menu lies over the game. */
  paused = false;
  /** Seconds a short touch still sprays. */
  private spurt = 0;
  /** A mission, or a fire, is by night. */
  night = true;
  private lights: { above: THREE.HemisphereLight; sun: THREE.DirectionalLight; was: [number, number] };
  /** The blow that throws the player, and the seconds since. */
  private blow = { x: 0, y: 0, since: 9 };
  private was = 0;
  /** Seconds since the player fell. */
  private fallen = 0;
  /** Seconds all is still held by a blow; how far the view shakes. */
  private stop = 0;
  private shake = 0;
  /** Somebody asked the phone for less motion. */
  private slow = matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** The smoke of what is built, the shaking, the blows that hold all still, the fireworks: only if they are asked for. */
  effects = false;
  private get calm(): boolean {
    return this.slow || !this.effects;
  }
  private dirty = true;
  private made: Packed | null = null;
  /** Where the player is, or null: nobody walks yet. */
  at: { x: number; y: number; z: number } | null = null;
  /** The way asked for, on the ground, 1 long at most. */
  way: [number, number] = [0, 0];
  /** The same on the screen: x right, y up. */
  private pushed: [number, number] = [0, 0];
  /** The player of a 3D game is seen from behind. */
  third = false;
  private behind: Behind | null = null;
  /** How high and how far that camera is; told when a hand changed it. */
  sight: Sight = { ...SIGHT };
  sighted: (sight: Sight) => void = () => {};
  /** The blow is asked for: as long as a key is held, or once. */
  striking = false;
  once = false;
  /** The dodge is asked for. */
  rolling = false;
  /** Crouched: as long as a key is held; or until it is asked for again. */
  low = false;
  /** The pointer that asks for water, css px: on a flame it is followed there, else (`free`) the jet goes where it is. */
  hose: { x: number; y: number; free: boolean } | null = null;
  /** Where the mouse is, css px. */
  hover: { x: number; y: number } | null = null;
  /** The great wave is asked for. */
  wave = false;
  /** The flame it holds. */
  private flame = -1;
  /** A mission goes FAST times as fast, until the alarm. */
  fast = false;
  private crouched = false;
  /** Told of the fight at each picture while somebody walks. */
  told: (fight: Fight) => void = () => {};
  /** The same of a mission. */
  spied: (watch: Watch, seen: (x: number, y: number, z: number) => [number, number]) => void = () => {};
  /** The same of a fire. */
  burnt: (blaze: Blaze) => void = () => {};
  /** The same of the deliveries, with where a point of the place is on the page. */
  hauled: (round: Round, seen: (x: number, y: number, z: number) => [number, number]) => void = () => {};
  /** The same of the feast. */
  marched: (parade: Parade, seen: (x: number, y: number, z: number) => [number, number]) => void = () => {};
  /** Px drawn for one of the page. */
  private ratio = 2;
  /** The picture in pixel art, if it is. */
  private pixels: Pixels | null = null;
  private art = false;
  /** Behind the player: soft edges and soft shadows (finish.ts), if they are asked for and the graphics card can. */
  get fine(): boolean {
    return this.wants;
  }
  set fine(on: boolean) {
    this.wants = on, this.size();
  }
  private wants = true;
  private get finishes(): boolean {
    return !!this.behind && this.wants && this.renderer.capabilities.isWebGL2;
  }
  private finish: Finish | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x1b1a22);
    const { sky, ground, sun, skyIntensity, sunIntensity, sunDir } = DEFAULT_LIGHT, color = (c: readonly number[]) => new THREE.Color(c[0], c[1], c[2]);
    const above = new THREE.HemisphereLight(color(sky), color(ground), skyIntensity * 1.35), light = new THREE.DirectionalLight(color(sun), sunIntensity);
    above.position.set(0, 0, 1), light.position.set(sunDir[0], sunDir[1], sunDir[2]);
    this.lights = { above, sun: light, was: [above.intensity, light.intensity] };
    this.player.body.visible = false;
    this.scene.add(above, light, this.player.body, this.clouds.points);
    this.size();
    addEventListener("resize", () => (this.size(), this.at || this.fit()));
  }

  private size(): void {
    this.renderer.setPixelRatio(this.drawn);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.dirty = true;
  }

  /** Px really drawn for one of the page. */
  private get drawn(): number {
    // (finished, what is far is too small for a coarse picture: twice as fine)
    const ratio = this.finishes ? Math.min(2, this.ratio * 2) : this.ratio;
    return this.art ? artRatio(ratio, devicePixelRatio) : Math.min(ratio, devicePixelRatio || 1);
  }

  /** Draws as fine as this from now on; under one px for one, the px stay square. `art`: in the colours of pixel art, without soft edges. */
  define(ratio: number, art: boolean): void {
    this.ratio = ratio, this.art = art;
    if (art) this.pixels ??= new Pixels();
    this.canvas.style.imageRendering = ratio < 1 ? "pixelated" : "";
    this.size();
  }

  /** The same after the one that is being built, if there is one: nothing is cut short. */
  then(made: Packed, level: Level, night?: Contest | Heist): void {
    this.queue.push({ made, level, night });
    if (isLast(made)) this.whole.made();
    this.next();
  }
  /** The last step there is, all of it standing. */
  skip(): void {
    const last = this.queue.pop();
    this.queue = [];
    if (last) this.show(last.made, last.level, last.night);
    if (this.made) this.uniforms.uTime.value = this.made.shown, this.dirty = true;
    this.settled();
  }
  /** Tells once that all of it stands. */
  private settled(): void {
    const { made } = this;
    if (this.stands || !made || !isLast(made) || this.uniforms.uTime.value < made.shown) return;
    this.stands = true;
    // (what went is no longer drawn)
    if (made.lasts) this.mesh?.geometry.setDrawRange(0, made.lasts.index);
    this.whole.built();
  }
  private next(): void {
    if (this.made && this.uniforms.uTime.value < this.made.built) return;
    const first = this.queue.shift();
    if (first) this.show(first.made, first.level, first.night);
  }

  /** Another dungeon in place of the one shown (null: none): it starts to appear, and nobody is in it. A step more of the same: the view glides to it. */
  show(made: Packed | null, level: Level = "normal", night?: Contest | Heist): void {
    const more = !!made?.grows?.step && !!this.made;
    this.leave();
    if (this.mesh) this.scene.remove(this.mesh), this.mesh.geometry.dispose(), this.mesh = null;
    if (this.herd) this.scene.remove(this.herd.group), this.herd.dispose(), this.herd = null;
    if (this.patrol) this.scene.remove(this.patrol.group), this.patrol.dispose(), this.patrol = null, this.uniforms.uLight.value?.dispose();
    if (this.brigade) this.scene.remove(this.brigade.group), this.brigade.dispose(), this.brigade = null, this.uniforms.uFire.value = this.uniforms.uLight.value = null;
    if (this.freight) this.scene.remove(this.freight.group), this.freight.dispose(), this.freight = null, this.uniforms.uFire.value = this.uniforms.uLight.value = null;
    if (this.carnival) this.scene.remove(this.carnival.group), this.carnival.dispose(), this.carnival = null, this.uniforms.uLight.value = null;
    if (this.life && !(made?.arena && more)) this.scene.remove(this.life.group), this.life.dispose(), this.life = null, this.uniforms.uLight.value?.dispose(), this.uniforms.uLight.value = null;
    this.disband();
    this.bury();
    this.uniforms.uFires.value = 0, this.paused = false;
    this.dusk(0), this.uniforms.uMarks.value = 0;
    this.made = made;
    this.dirty = true;
    if (!made) return void (this.queue = [], this.clouds.points.visible = false);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(made.position, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(made.color, 4, true));
    g.setAttribute("aTile", new THREE.BufferAttribute(made.tile, 4));
    g.setIndex(new THREE.BufferAttribute(made.index, 1));
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    if (isLast(made)) this.block(made.grid);
    if (made.id) this.herd = new Herd({ ...made, id: made.id }, level, new Arena({ ...made, id: made.id }, level, undefined, undefined, this.third ? THIRD_SCALE : 1)), this.scene.add(this.herd.group);
    else if (made.mission && isLast(made)) this.guard(new Watch({ ...made, mission: made.mission }, level, this.night, undefined, undefined, this.third ? THIRD_SCALE : 1), made.built);
    else if (made.fire && isLast(made)) this.kindle(new Blaze(made, level, { scale: this.third ? THIRD_SCALE : 1 }), made.built);
    else if (made.haul && isLast(made)) this.load(new Round(made, level, { scale: this.third ? THIRD_SCALE : 1 }), made.built);
    else if (made.feast && isLast(made)) this.carnival = new Carnival(new Parade(made, level, { scale: this.third ? THIRD_SCALE : 1 }), made.built), this.scene.add(this.carnival.group), this.uniforms.uLight.value = this.carnival.light;
    else if (night) this.rally(night, made.built);
    // (a step of a played arena: nobody strolls in it)
    else if (made.arena && isLast(made)) this.dwell(made);
    // somebody who asked for less motion sees it whole at once
    this.uniforms.uTime.value = matchMedia("(prefers-reduced-motion: reduce)").matches ? made.shown : 0;
    this.stands = false;
    if (!more || performance.now() > this.mine) this.fit();
    if (!more) this.jump();
    this.shows(made);
  }

  /** A map over the ground, so many points for one tile. */
  private map(data: Uint8Array<ArrayBuffer>, { w, h }: { w: number; h: number }, fine: number): THREE.DataTexture {
    const t = new THREE.DataTexture(data, w * fine, h * fine, THREE.LuminanceFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter, t.unpackAlignment = 1, t.needsUpdate = true;
    return t;
  }
  /** What stops a walker there is marked, once somebody walks. */
  private block(g: Grid): void {
    this.uniforms.uBlocked.value?.dispose();
    this.uniforms.uBlocked.value = this.map(blockedMap(g), g, DOTS), this.uniforms.uField.value.set(g.x, g.y, g.w, g.h);
  }
  /** They come to the outpost, and the light of its lamps. */
  private guard(watch: Watch, born: number): void {
    this.uniforms.uLight.value = this.map(watch.light.data, watch.light, FINE);
    // (its lamps and its look-outs stop one too)
    this.block(watch.grid);
    this.patrol = new Patrol(watch, born), this.scene.add(this.patrol.group);
  }
  /** The fire is there, and what it does to the walls. */
  private kindle(blaze: Blaze, born: number): void {
    const { uniforms: u } = this;
    this.brigade = new Brigade(blaze, born), this.scene.add(this.brigade.group);
    u.uFires.value = 1, u.uFire.value = this.brigade.marks, u.uLight.value = this.brigade.light;
  }
  /** The carts come, and the mud there may be. */
  private load(round: Round, born: number): void {
    const { uniforms: u } = this;
    this.freight = new Freight(round, born), this.scene.add(this.freight.group);
    u.uFires.value = round.place.twist === "mud" ? 1 : 0, u.uFire.value = this.freight.marks, u.uLight.value = this.freight.light;
  }
  private disband(): void {
    if (this.city) this.scene.remove(this.city.group), this.city.dispose(), this.city = null, this.player.flash(false);
    if (!this.grand) return;
    this.scene.remove(this.grand.group), this.grand.dispose(), this.grand = null;
    this.uniforms.uFire.value = this.uniforms.uLight.value = null;
  }
  /** The games of an arena, all at once. */
  private rally(night: Contest | Heist, born: number): void {
    if (night instanceof Heist) return void (this.city = new CityView(night), this.scene.add(this.city.group));
    const { uniforms: u } = this, grand = this.grand = new GrandView(night, born);
    this.scene.add(grand.group);
    u.uLight.value = grand.light, u.uFire.value = grand.marks, u.uFires.value = grand.marks ? 1 : 0;
  }
  /** Another night of the arena that stands: all of its games anew. */
  play(night: Contest | Heist): void {
    if (this.grand?.contest === night || this.city?.heist === night) return;
    this.disband(), this.rally(night, 0), this.dirty = true;
  }
  /** Its people, and its lights if it is night. */
  private dwell(made: Packed): void {
    if (!this.life) this.life = new Life(), this.scene.add(this.life.group), this.darkness = this.eve = this.night ? EVENING : 0;
    this.life.set(made), this.uniforms.uLight.value?.dispose();
    const { data, fine } = shining(made);
    this.uniforms.uLight.value = this.map(data, made.grid, fine), this.dusk(this.darkness);
  }
  /** Of the arena, as it is now: it goes on from a step to the next. */
  private darkness = 0;
  /** The flag of an arena. */
  flag(at: { x: number; y: number } | null): void {
    this.life?.plant(at), this.dirty = true;
  }
  /** The tile under a point of the window, on the ground as it lies there. */
  tileUnder(x: number, y: number): { x: number; y: number } {
    const { made } = this, p = new THREE.Vector3(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0).unproject(this.camera), at = (z: number) => { const k = (p.z - z) / OUT.z; return { x: Math.floor(p.x - OUT.x * k), y: Math.floor(p.y - OUT.y * k) }; };
    let tile = at(0);
    for (let n = 0; made && n < 3; n++) tile = at(Math.max(0, levelAt(made.grid, tile.x + 0.5, tile.y + 0.5)) * LEVEL_Z);
    return tile;
  }
  press(x: number, y: number): void {
    if (this.made?.arena && !this.paused) this.planted?.(this.tileUnder(x, y));
  }
  /** All that is asked for stands. */
  get still(): boolean {
    return !this.queue.length && !!this.made && this.uniforms.uTime.value >= this.made.built;
  }
  /** The evening falls on the arena that is done, and its feast begins. */
  celebrate(): void {
    if (!this.made || !this.life) return;
    const { x, y, wide } = this.made.arena!.frame;
    this.eve = EVENING, this.mine = 0, this.flag(null), this.fit();
    if (!this.calm) this.life.celebrate(x, y, wide, this.drawn);
  }
  /** A picture of the arena, four by three, `wide` px across, as an address. */
  photo(wide: number): string {
    if (!this.made?.arena) return "";
    const { x, y, wide: over, deep, tall } = this.made.arena.frame, w = Math.min(innerWidth, innerHeight * 4 / 3), h = w * 3 / 4;
    const zoom = Math.min(NEAR, w / over, h / (deep * OUT.z + tall * FLAT)), at = new THREE.Vector3(x, y, tall * 0.5);
    // (in pixel art one px drawn for one of the photograph: it is not enlarged)
    if (this.art) this.renderer.setPixelRatio(wide / w);
    aimCamera(this.camera, at, zoom, innerWidth, innerHeight), this.render();
    const { width, height } = this.canvas, k = width / innerWidth, to = document.createElement("canvas");
    to.width = wide, to.height = wide * 3 / 4;
    // (at once: what is drawn is gone after this turn)
    to.getContext("2d")!.drawImage(this.canvas, (width - w * k) / 2, (height - h * k) / 2, w * k, h * k, 0, 0, to.width, to.height);
    this.size();
    return to.toDataURL("image/jpeg", 0.78);
  }

  /** The relic of the place before is gone. */
  private bury(): void {
    if (this.relic) this.scene.remove(this.relic.group), this.relic.dispose(), this.relic = null;
  }
  /** How far the night has come, 0 to 1. */
  private dusk(k: number): void {
    const { above, sun, was } = this.lights;
    this.uniforms.uNight.value = k, above.intensity = was[0] * (1 - 0.35 * k), sun.intensity = was[1] * (1 - 0.6 * k);
  }

  /** The whole dungeon in the window. */
  fit(): void {
    if (!this.made) return;
    const { x0, x1, y0, y1 } = this.made.box, wide = (x1 - x0 + y1 - y0) * Math.SQRT1_2;
    if (this.made.arena) {
      const { x, y, wide, deep, tall } = this.made.arena.frame, { top, bottom, right } = this.room(), free = Math.max(120, innerHeight - top - bottom), zoom = Math.max(ZOOM_MIN, Math.min(NEAR, (innerWidth - right) / wide, free / (deep * OUT.z + tall * FLAT)));
      this.aim = { at: new THREE.Vector3(x, y, tall * 0.5).addScaledVector(UP, (top - bottom) / 2 / zoom).addScaledVector(RIGHT, right / 2 / zoom), zoom };
      return;
    }
    const { top, bottom, right } = this.room(), zoom = Math.max(ZOOM_MIN, Math.min((innerWidth - right) / (wide + 2), (innerHeight - top - bottom) / (wide * OUT.z + 6)));
    this.aim = { at: new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, 0.6).addScaledVector(UP, (top - bottom) / 2 / zoom).addScaledVector(RIGHT, right / 2 / zoom), zoom };
  }
  private jump(): void {
    if (this.aim) this.look.copy(this.aim.at), this.zoom = this.aim.zoom, this.aim = null;
  }

  /** The player stands before the gate; the dungeon is whole at once. */
  enter(): void {
    if (!this.made) return;
    // nobody walks in an arena being built: one looks at it from above
    if (this.made.arena && !this.grand && !this.city) return this.fit();
    const { start, grid, shown } = this.made;
    this.uniforms.uTime.value = Math.max(this.uniforms.uTime.value, shown);
    this.at = { ...start, z: Math.max(0, levelAt(grid, start.x, start.y)) * LEVEL_Z };
    this.way = [0, 0], this.pushed = [0, 0], this.blow.since = 9;
    this.stop = this.shake = this.spurt = 0;
    this.player.flash(false);
    this.striking = this.once = this.rolling = this.wave = this.dash = false, this.hose = null;
    this.canvas.style.cursor = this.brigade && !this.third ? "crosshair" : "";
    this.crouched = this.low = this.fast = false;
    if (this.third && (this.herd || this.patrol || this.brigade || this.freight || this.carnival || this.grand || this.city)) this.follows(new Behind(this.made, this.sight));
    this.herd?.arena.reset(), this.patrol?.watch.enter(), this.brigade?.blaze.enter(), this.freight?.round.enter(), this.carnival?.parade.enter();
    if (!this.relic && !this.grand && !this.city && !this.behind) {
      const spot = relicSpot(this.patrol?.watch.grid ?? this.brigade?.blaze.grid ?? grid, start, this.made.seed);
      if (spot) this.relic = new Relic(spot), this.scene.add(this.relic.group);
    }
    this.relic?.reset(), this.paused = false;
    this.player.face();
    this.player.body.visible = true;
    this.aim = { at: this.feet(), zoom: Math.max(this.zoom, this.patrol || this.freight || this.carnival || this.grand || this.city ? OVERSEE : NEAR) };
  }
  /** The player in these colours, by the parts of its body. */
  dress(colors: Record<string, string>): void {
    const { body } = this.player;
    this.scene.remove(body);
    this.player = new Player(colors), this.player.body.visible = body.visible, this.player.body.position.copy(body.position), this.player.body.scale.copy(body.scale);
    this.scene.add(this.player.body), this.dirty = true;
  }
  leave(): void {
    this.follows(null);
    this.at = this.hose = null;
    this.canvas.style.cursor = "";
    this.way = [0, 0], this.pushed = [0, 0];
    this.player.body.visible = false;
    this.uniforms.uPlayer.value.w = 0;
    this.dirty = true;
  }

  /** The camera behind the player, or the fixed one again: with it come the sky, the haze and the land about. */
  private follows(behind: Behind | null): void {
    if (this.behind) this.scene.remove(this.behind.land), this.behind.dispose();
    if (this.behind !== behind) this.behind = behind, this.size();
    third.action = behind ? this.city ? this.crook : this.grand ? this.every : this.carnival ? this.drum : this.brigade ? this.water : this.freight ? this.hands : this.patrol ? this.thrown : this.blows : null, this.player.body.scale.setScalar(behind ? THIRD_SCALE : 1);
    const { scene, uniforms: { uHaze } } = this;
    if (!behind) return void (scene.background = null, scene.fog = null, uHaze.value.set(0, 0, 0, 0));
    const { sky } = behind;
    // (the feast is at night, and so are most missions: the sky and the land about are dark too)
    if (this.carnival || this.grand || (this.patrol && this.night)) sky.setHex(NIGHT_SKY), behind.land.material.color.multiply(new THREE.Color(0.34, 0.41, 0.62));
    scene.add(behind.land), scene.background = sky, scene.fog = new THREE.Fog(sky.getHex(), HAZE.from, HAZE.to), uHaze.value.set(sky.r, sky.g, sky.b, 1);
    this.look.copy(this.feet()), this.rise.reset();
  }
  /** Whether a finger or the mouse turns the view. */
  get turns(): boolean {
    return !!this.behind;
  }
  turn(dx: number): void {
    if (!this.paused) this.behind?.turn(dx);
  }
  tilt(dy: number): void {
    if (!this.paused && this.behind) this.behind.tilt(dy), this.sighted(this.sight);
  }
  /** Behind the player a tap acts only if it can (strikes somebody in reach, throws water there is); whether it does. */
  hits(): boolean {
    return third.action?.act() ?? false;
  }
  /** Whether the blow can be struck now: somebody is in reach. */
  private canAct(): boolean {
    return !this.paused && !!this.at && !!this.behind && !!this.herd?.arena.foeOf(this.behind.heading);
  }
  /** What the action button does in each 3D game (shared/third.ts): the blow, the water. */
  private readonly blows: ThirdAction = { icon: "sword", label: "Frapper", can: () => this.canAct(), act: () => this.canAct() && (this.once = true) };
  private readonly water: ThirdAction = {
    icon: "drop", label: "Arroser", can: () => this.canDouse(), act: () => this.canDouse() && (this.once = true),
    hold: (on) => this.striking = on && this.canDouse(),
  };
  /** The feast has nothing to press, as seen from above (one wakes, finds and takes by running): the button only turns the view. */
  private readonly drum: ThirdAction = { icon: "feast", label: "Tourner la vue", can: () => false, act: () => false };
  /** The deliveries: take, leave or mend where one stands, as the button of 2D (haul/panel.ts). */
  private readonly hands: ThirdAction = ((doable: () => ReturnType<Round["can"]>) => ({
    get icon() { return doable()?.act ?? "take"; },
    get label() { return DOES[doable()?.act ?? "take"]; },
    can: () => !!doable(), act: () => !!doable() && (this.once = true),
  }))(() => this.doable());
  /** A mission: the tool of the place is thrown, once the next one is ready; crouching keeps its own button. */
  private readonly thrown: ThirdAction = ((name: () => string) => ({
    icon: "", get label() { return `Lancer : ${name()}`; },
    can: () => this.canThrow(), act: () => this.canThrow() && (this.once = true),
  }))(() => this.patrol?.watch.tool.name ?? "");
  /** « La Grande Arène »: one button for all of its games, that of grand/button.ts; water is held. Its sign and word are the panel's. */
  private readonly every: ThirdAction = ((does: () => Contest["button"] | undefined, can: () => boolean, press: (on: boolean) => void, held: () => boolean) => ({
    icon: "", get label() { return does()?.word ?? ""; },
    can, act: () => can() && (this.once = true),
    get hold() { return does()?.does === "water" || held() ? press : undefined; },
  }))(() => this.grand?.contest.button, () => this.canAll(), (on) => this.striking = on && this.canAll(), () => this.striking);
  /** « Les Mauvais Coups »: the one button does what the town says it does (city/heist.ts). */
  private readonly crook: ThirdAction = ((button: () => Heist["button"] | undefined, can: () => boolean) => ({
    icon: "", get label() { return button()?.label ?? ""; },
    can, act: () => can() && (this.once = true),
  }))(() => this.city?.heist.button, () => !this.paused && !!this.at && !!this.behind && !!this.city?.heist.button.can);
  private canAll(): boolean {
    const c = this.grand?.contest;
    if (this.paused || !this.at || !this.behind || !c || c.over) return false;
    return c.button.does === "strike" ? !!c.arena.foeOf(this.behind.heading) : c.button.does !== "throw" || c.watch.hero!.cool <= 0;
  }
  private canThrow(): boolean {
    const w = this.patrol?.watch, hero = w?.hero;
    return !this.paused && !!this.at && !!hero && hero.cool <= 0 && hero.lives > 0 && !w.won && w.back <= 0;
  }
  private doable(): ReturnType<Round["can"]> {
    return !this.paused && this.at ? this.freight?.round.can() ?? null : null;
  }
  private canDouse(): boolean {
    return !this.paused && !!this.at && !!this.brigade?.blaze.canSpray;
  }
  /** The button that turns the view, -1 (left) to 1, and has it look a little up (-1) or down; 0: it is let go. */
  spin(way: number, nod = 0): void {
    if (this.behind) this.behind.spin = way, this.behind.nod = nod;
  }
  /** The way asked for, on the screen: x right, y up, 1 long at most. */
  steer(x: number, y: number): void {
    this.pushed = [x, y], this.way = this.behind ? this.behind.way(x, y) : onGround(x, y);
  }
  /** What one looks through now. */
  private get eye(): THREE.Camera {
    return this.behind?.camera ?? this.camera;
  }

  /** Whether water is of use here. */
  get wet(): boolean {
    return !!this.brigade && !!this.at;
  }
  /** The flame seen under a point of the window; -1: none. */
  flameAt(x: number, y: number, tiles = 0.8): number {
    // (behind the player no flame is picked on the screen: the jet goes where one looks)
    if (this.behind) return -1;
    const blaze = this.brigade?.blaze, p = new THREE.Vector3(), onScreen = (cx: number, cy: number, z: number): [number, number] => (p.set(cx, cy, z).project(this.camera), [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]);
    let best = Math.max(28, this.zoom * tiles), on = -1;
    blaze?.cells.forEach((c, i) => {
      if (!blaze.burns(i)) return;
      // (its flames stand from the ground to over its roof, straight up on the screen)
      const [px, low] = onScreen(c.x, c.y, c.z), [, high] = onScreen(c.x, c.y, c.z + c.top + 0.8), d = Math.hypot(px - x, y > low ? y - low : y < high ? high - y : 0);
      if (d < best) best = d, on = i;
    });
    return on;
  }
  /** The flame a press there is for: the one under it, else one in reach of the jet not far beside. */
  flameBy(x: number, y: number): number {
    const own = this.flameAt(x, y), blaze = this.brigade?.blaze, near = own < 0 ? this.flameAt(x, y, BESIDE) : own, c = blaze?.cells[near];
    return own >= 0 || (c && this.at && Math.hypot(c.x - this.at.x, c.y - this.at.y) < blaze!.reach) ? near : -1;
  }
  /** The ground under a point of the window, as high as the feet. */
  private groundAt(x: number, y: number): { x: number; y: number } {
    const p = new THREE.Vector3(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0).unproject(this.camera), k = (p.z - this.at!.z) / OUT.z;
    return { x: p.x - OUT.x * k, y: p.y - OUT.y * k };
  }
  /** Where the pointer wants the water; undefined: the jet finds its flames by itself. */
  private wanted(blaze: Blaze): { x: number; y: number; to?: number } | undefined {
    const { hose, hover } = this;
    if (this.behind) return;
    if (!hose) {
      // the flame under the mouse comes first, as long as the keys do not turn the jet
      const over = hover && Math.hypot(...this.way) < 0.3 ? this.flameAt(hover.x, hover.y) : -1, c = blaze.cells[this.flame = over];
      return c && Math.hypot(c.x - this.at!.x, c.y - this.at!.y) < blaze.reach ? { x: c.x, y: c.y, to: over } : undefined;
    }
    // it passes to each flame the pointer comes over
    const over = this.flameAt(hose.x, hose.y);
    if (hose.free || over >= 0) this.flame = over;
    else if (!blaze.burns(this.flame)) this.flame = this.flameBy(hose.x, hose.y);
    const c = blaze.cells[this.flame];
    return c ? { x: c.x, y: c.y, ...(hose.free ? {} : { to: this.flame }) } : hose.free ? this.groundAt(hose.x, hose.y) : undefined;
  }

  /** What dodges in a fight crouches in a mission, until it is asked for again. */
  duck(): void {
    if (this.patrol) this.crouched = !this.crouched;
    else this.rolling = true;
  }

  private feet = () => new THREE.Vector3(this.at!.x, this.at!.y, this.at!.z + WAIST);

  /** The view moved by hand, css px: only while nobody walks. */
  drag(dx: number, dy: number): void {
    if (this.at) return;
    this.aim = null, this.mine = performance.now() + 6000;
    // on the ground: a px up the screen is longer there
    this.look.addScaledVector(RIGHT, -dx / this.zoom).addScaledVector(new THREE.Vector3(Math.SQRT1_2, Math.SQRT1_2, 0), dy / this.zoom / OUT.z);
    this.dirty = true;
  }
  zoomBy(k: number): void {
    if (this.behind) return this.behind.zoom(k), this.sighted(this.sight);
    const to = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, (this.aim?.zoom ?? this.zoom) * k));
    if (this.aim) this.aim.zoom = to;
    else this.zoom = to;
    this.mine = performance.now() + 6000;
    this.dirty = true;
  }

  /** The picture asked for; 0: none, the page is not seen. */
  private asked = 0;
  /** Pictures are made one after the other, or no more at all. */
  runs(on: boolean): void {
    cancelAnimationFrame(this.asked);
    this.asked = on ? requestAnimationFrame(this.frame) : 0;
  }
  private frame = (now: number): void => {
    this.asked = requestAnimationFrame(this.frame);
    // (a screen of 120 pictures a second gets 60: half the heat)
    if (now - this.was < FASTEST) return;
    const real = Math.min(0.05, (now - this.was) / 1000), dt = this.at && this.stop > 0 ? real * 0.12 : real, { made, at, uniforms } = this;
    this.was = now;
    if (this.paused && (this.at || this.life)) {
      if (this.dirty) this.dirty = false, this.draw();
      return;
    }
    // (the view turned since: ahead is another way on the ground)
    if (this.behind) this.way = this.behind.way(...this.pushed);
    this.stop -= real, this.shake *= Math.exp(-9 * real);
    // (a little faster while another step waits)
    if (made && uniforms.uTime.value < made.shown) uniforms.uTime.value += dt * PACE * (this.queue.length ? HURRY : 1), this.dirty = true;
    if (this.queue.length) this.next();
    this.settled();
    if (at && uniforms.uMarks.value < 1) uniforms.uMarks.value = Math.min(1, uniforms.uMarks.value + real * 2);
    if (this.city && made) {
      this.prowl(this.city.heist, at, dt), this.dirty = true;
    } else if (this.grand && made) {
      if (uniforms.uNight.value < 1 && uniforms.uTime.value > made.built) this.dusk(Math.min(1, uniforms.uNight.value + dt * 1.2));
      this.strive(this.grand.contest, at, dt), this.dirty = true;
    } else if (this.patrol && made) {
      if (this.night && uniforms.uNight.value < 1 && uniforms.uTime.value > made.built) this.dusk(Math.min(1, uniforms.uNight.value + dt * 1.2));
      this.sneak(this.patrol.watch, at, dt), this.dirty = true;
    } else if (this.brigade && made) {
      if (this.night && uniforms.uNight.value < 1 && uniforms.uTime.value > made.built) this.dusk(Math.min(1, uniforms.uNight.value + dt * 1.2));
      this.douse(this.brigade.blaze, at, dt), this.dirty = true;
    } else if (this.freight && made) {
      if (this.night && uniforms.uNight.value < 1 && uniforms.uTime.value > made.built) this.dusk(Math.min(1, uniforms.uNight.value + dt * 1.2));
      this.haul(this.freight.round, at, dt), this.dirty = true;
    } else if (this.carnival && made) {
      if (uniforms.uNight.value < 1 && uniforms.uTime.value > made.built) this.dusk(Math.min(1, uniforms.uNight.value + dt * 1.2));
      this.march(this.carnival.parade, at, dt), this.dirty = true;
    } else if (made && at && this.herd) {
      const { blow } = this, [dx, dy] = this.way, left = Math.max(0, 1 - blow.since / THROWN), arena = this.herd.arena, { hero } = arena;
      const goes = Math.hypot(dx, dy) > 0.05, toward = Math.atan2(dy, dx), free = blow.since > THROWN;
      if (this.rolling && free) arena.dodge(goes ? toward : this.player.facing);
      // (behind the player a blow goes to the one that is near, not where one runs)
      const foe = this.behind && arena.foeOf(this.behind.heading);
      if (free) arena.hold(this.striking, this.once, foe ? Math.atan2(foe.y - at.y, foe.x - at.x) : this.player.facing, dt, foe);
      // (thrown back, the press waits: it is not lost)
      this.once &&= !free && !!this.behind, this.rolling = false;
      // it goes on, slower, while it strikes or gathers its strength
      const rolls = hero.dodge < DODGE.time, own = !free || hero.dead || rolls ? 0 : SPEED * arena.scale * hero.pace * (hero.swing !== null ? 0.45 : hero.charge > 0 ? 0.6 : 1), roll = rolls ? DODGE.speed * arena.scale : 0, { leap } = arena;
      const to = walk(made.grid, stroll(made.grid, at, dx * own * dt, dy * own * dt), (Math.cos(hero.way) * roll + blow.x * left + arena.pull.x + leap.x) * dt, (Math.sin(hero.way) * roll + blow.y * left + arena.pull.y + leap.y) * dt, SLIM * arena.scale);
      const prey = { x: to.x, y: to.y, z: at.z, vx: (to.x - at.x) / dt || 0, vy: (to.y - at.y) / dt || 0 };
      at.x = to.x, at.y = to.y, blow.since += dt;
      at.z += (levelAt(made.grid, to.x, to.y) * LEVEL_Z - at.z) * (1 - Math.exp(-16 * dt));
      arena.update(dt, prey);
      const hit = arena.taken(), touched = arena.touched();
      if (touched) this.behind?.leads(touched);
      for (const k of arena.hits) {
        // (a blow of this very picture)
        if (k.age > 0 || this.calm) continue;
        this.stop = Math.max(this.stop, STOP[k.on]), this.shake = Math.max(this.shake, SHAKE[k.on]);
      }
      if (hit) this.blow = { ...hit, since: 0 };
      // a dodge at the last moment: all but stops, to strike back
      if (arena.evaded && !this.slow) this.stop = 0.22;
      if (hero.dead) this.fallen += dt;
      else this.fallen = 0;
      const { lands, long, pose, stick } = hero.blows[hero.held];
      const held: Held | undefined = hero.dead ? { name: "Die", at: this.fallen * 4 } : hero.swing !== null ? { name: pose, stick, at: hero.swing < lands ? hero.swing / lands : 1 + (hero.swing - lands) / (long - lands) * 2, angle: hero.angle } : rolls ? { name: "Roll", at: hero.dodge / DODGE.time * 2.999, angle: hero.way } : blow.since < STRUCK ? { name: "Hurt", at: blow.since / STRUCK * 3 } : hero.charge > 0.12 ? { name: pose, stick, at: Math.min(0.95, hero.charge / CHARGED), angle: goes ? toward : undefined } : undefined;
      this.player.update(dt, dx, dy, held);
      this.player.flash(hero.struck < 0.16);
      // it blinks as long as nothing can touch it
      this.player.body.visible = hero.dead || blow.since > 1 || blow.since < 0.2 || blow.since * 12 % 2 < 1.3;
      this.player.body.position.set(at.x, at.y, at.z);
      const boss = arena.beasts.find((b) => b.role === "boss");
      this.told({
        life: hero.life / HERO_LIFE, boosts: hero.boosts, struck: hero.struck, weapon: hero.weapon, dodge: Math.min(1, hero.dodge / hero.rest), charge: Math.min(1, hero.charge / CHARGED), seals: arena.seals, arena, over: hero.dead ? "dead" : arena.won ? "won" : "",
        boss: boss && boss.life > 0 && !["rest", "home"].includes(boss.state) ? { name: arena.folk.name, life: boss.life / boss.whole, wild: boss.phase === 2, struck: boss.struck } : null,
      });
      this.follow(dt);
    } else if (made && this.life) {
      const { eve } = this;
      if (this.darkness !== eve) this.dusk(this.darkness = eve > this.darkness ? Math.min(eve, this.darkness + dt * 0.9) : eve);
      this.life.update(dt), this.dirty = true;
    } else if (made && this.herd) this.herd.arena.update(dt, null), this.dirty = true;
    if (this.at && this.relic) {
      const { relic } = this;
      if (relic.update(dt, now / 1000, this.at)) this.found();
      this.felt(relic.near, relic.got);
    }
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
    if (this.life) this.raised(this.seen);
  };

  /** The view goes with the player. */
  private follow(dt: number): void {
    const feet = this.feet(), { look } = this;
    if (this.behind) this.aim = null;
    if (this.aim) this.aim.at.copy(feet), this.rise.reset();
    else {
      const z = this.rise.step(look.z, feet.z, dt);
      look.lerp(feet, 1 - Math.exp(-(this.behind ? 16 : 9) * dt)).setZ(z);
    }
    this.behind?.update(dt, look, this.pushed[0]);
    this.dirty = true;
  }
  /** One step of the night in an arena; `at`: null as long as nobody came in. */
  private strive(c: Contest, at: { x: number; y: number; z: number } | null, dt: number): void {
    if (!at) return;
    const [dx, dy] = this.way;
    // (3D: a tap on the water goes on a moment; the camera says where one aims)
    const view = this.behind?.heading;
    if (view !== undefined) this.spurt = this.once && c.button.does === "water" ? 0.7 : this.spurt - dt;
    c.step(dt, { dx, dy, held: this.striking || (view !== undefined && this.spurt > 0), press: this.once, dodge: this.rolling, view });
    this.once = this.rolling = false;
    const touched = this.behind && c.arena.touched();
    if (touched) this.behind!.leads(touched);
    if (!this.calm && c.events.includes("hurt")) this.stop = STOP.hero, this.shake = SHAKE.hero;
    else if (!this.calm && c.events.includes("thing")) this.shake = SHAKE.boss;
    const { hero } = c, walks = !c.over && Math.hypot(hero.x - at.x, hero.y - at.y) > 0.3 * dt;
    at.x = hero.x, at.y = hero.y, at.z = hero.z;
    this.player.update(dt, walks ? dx : 0, walks ? dy : 0, poseOf(c));
    this.player.flash(c.arena.hero.struck < 0.16);
    this.player.body.visible = true, this.player.body.position.set(at.x, at.y, at.z);
    this.follow(dt);
    this.aimed(), this.fought(c, this.seen);
  }

  /** One step in the town of « Les Mauvais Coups »; `at`: null as long as nobody came in. */
  private prowl(c: Heist, at: { x: number; y: number; z: number } | null, dt: number): void {
    if (!at) return;
    const [dx, dy] = this.way, { hero } = c;
    // (the other button, Shift or the right button of the mouse: on foot or running)
    if (this.rolling) c.toggleRun();
    c.step(dt, { dx, dy, press: this.once, view: this.behind?.heading });
    // (after the step: what it tells is heard with the rest)
    if (this.dash) c.leap(dx, dy);
    this.once = this.rolling = this.dash = false;
    const happens = (...e: HeistEvent[]) => !this.calm && e.some((x) => c.events.includes(x));
    if (happens("arrest", "robbed")) this.stop = STOP.hero, this.shake = SHAKE.hero;
    else if (happens("knock", "seen", "coup", "store", "miss")) this.shake = SHAKE.boss;
    at.x = hero.x, at.y = hero.y, at.z = hero.z;
    const walks = !c.over && !c.choice && hero.moves, runs = hero.running;
    const held: Held | undefined = hero.dashing ? { name: "Roll", at: c.time * 9 % 2.999, angle: hero.look } : c.over ? { name: c.over === "won" ? "Cheer" : "Tired", at: c.time * 3 % 3 } : hero.swing > 0 ? { name: "Punch", at: (1 - hero.swing) * 2.999, angle: hero.look } : !walks && c.button.progress > 0 ? { name: "Plant", at: c.time * 3 % 3 } : undefined;
    this.player.update(dt, walks ? Math.cos(hero.look) : 0, walks ? Math.sin(hero.look) : 0, held, hero.hidden, !runs);
    this.player.body.visible = true, this.player.body.position.set(at.x, at.y, at.z);
    // (lost in the crowd: pale, so that one sees it at once)
    this.player.flash(hero.covered, COVERED);
    this.follow(dt);
    this.aimed(), this.prowled(c, this.seen);
  }

  /** One step of a mission; `at`: null as long as nobody came in. */
  private sneak(watch: Watch, at: { x: number; y: number; z: number } | null, dt: number): void {
    const [dx, dy] = this.way, { hero } = watch;
    if (!at || !hero) return watch.update(dt, null);
    const struck = hero.struck;
    // (behind the player, one who stands still throws where one looks)
    if (this.behind && this.once && !dx && !dy) hero.facing = this.behind.heading;
    // (one step after the other: none is longer than usual)
    for (let n = this.fast ? FAST : 1; n > 0; n--) watch.update(dt, { dx, dy, sneaks: this.low !== this.crouched, throws: this.once }), this.once = false;
    if (watch.mood === "alarm" || watch.won || watch.dead) this.fast = false;
    this.striking = this.once = this.rolling = false;
    if (hero.struck < struck && !this.calm) this.stop = STOP.hero, this.shake = SHAKE.hero;
    at.x = hero.x, at.y = hero.y, at.z += (watch.ground(at.x, at.y) - at.z) * (1 - Math.exp(-16 * dt));
    this.fallen = watch.dead ? this.fallen + dt : 0;
    const still = watch.dead || watch.won || watch.back > 0;
    this.player.update(dt, still ? 0 : dx, still ? 0 : dy, watch.dead ? { name: "Die", at: this.fallen * 4 } : hero.struck < STRUCK || watch.back > 0 ? { name: "Hurt", at: Math.min(3, hero.struck / STRUCK * 3) } : undefined, hero.sneaks);
    this.player.flash(hero.struck < 0.16);
    this.player.body.visible = watch.dead || hero.struck > SAFE || hero.struck < 0.2 || hero.struck * 12 % 2 < 1.3;
    this.player.body.position.set(at.x, at.y, at.z);
    this.follow(dt);
    this.aimed();
    this.spied(watch, this.seen);
  }

  /** One step of a fire; `at`: null as long as nobody came in. */
  private douse(blaze: Blaze, at: { x: number; y: number; z: number } | null, dt: number): void {
    const [dx, dy] = this.way, { hero } = blaze;
    if (!at || !hero) return blaze.update(dt, null);
    const { shocked, back } = hero, was = { x: hero.x, y: hero.y };
    this.spurt = this.once ? 0.7 : this.spurt - dt;
    blaze.update(dt, { dx, dy, sprays: this.striking || !!this.hose || this.spurt > 0, wave: this.wave, facing: this.player.facing, aim: this.wanted(blaze), view: this.behind?.heading });
    this.once = this.rolling = this.wave = false;
    // a blast, the great wave: all holds its breath, the view shakes
    if (!this.calm && blaze.flashes.some((f) => f.kind === "blast" && f.age === 0)) this.stop = 0.16, this.shake = SHAKE.hero * 2;
    if (!this.calm && blaze.flashes.some((f) => f.kind === "wave" && f.age === 0)) this.stop = 0.12, this.shake = SHAKE.hero * 1.2;
    if (!this.calm && hero.shocked < shocked) this.shake = SHAKE.hero;
    at.x = hero.x, at.y = hero.y, at.z += (blaze.ground(at.x, at.y) - at.z) * (back > 0 && hero.back <= 0 ? 1 : 1 - Math.exp(-16 * dt));
    const down = blaze.dead === "fell" || hero.back > 0;
    this.fallen = down ? this.fallen + dt : 0;
    const still = down || blaze.won || !!blaze.dead;
    const held: Held | undefined = down ? { name: "Die", at: this.fallen * 4 } : hero.shocked < 0.7 ? { name: "Hurt", at: hero.shocked / 0.7 * 3 } : blaze.won ? { name: "Cheer", at: blaze.time * 4 % 3 } : hero.sprays ? { name: "Aim", at: 1.5, stick: 0.8, angle: hero.look } : undefined;
    // (it may go by itself, to the flame that is held)
    const walks = !still && Math.hypot(hero.x - was.x, hero.y - was.y) > 0.3 * dt, goes = Math.max(0.6, Math.min(1, Math.hypot(dx, dy) || 1));
    this.player.update(dt, walks ? Math.cos(hero.look) * goes : 0, walks ? Math.sin(hero.look) * goes : 0, held);
    this.player.flash(hero.hurt < 0.1 && blaze.time * 8 % 2 < 1);
    this.player.body.visible = true;
    this.player.body.position.set(at.x, at.y, at.z);
    this.burnt(blaze);
    this.follow(dt);
  }

  /** One step of the deliveries; `at`: null as long as nobody came in. */
  private haul(round: Round, at: { x: number; y: number; z: number } | null, dt: number): void {
    const [dx, dy] = this.way, { hero } = round;
    if (!at || !hero) return round.update(dt, null);
    // (any of the keys and buttons: there is but one thing to do where one stands)
    round.update(dt, { dx, dy, held: this.striking || this.low, press: this.once || this.rolling });
    this.once = this.rolling = false;
    if (!this.calm) for (const e of round.events) {
      if (e === "put") this.shake = Math.max(this.shake, SHAKE.boss * 0.6);
      else if (e === "done" || e === "quick" || e === "perfect") this.stop = 0.07, this.shake = SHAKE.boss * 1.6;
      else if (e === "cut" || e === "lost") this.shake = SHAKE.hero;
    }
    at.x = hero.x, at.y = hero.y, at.z += (round.ground(at.x, at.y) - at.z) * (1 - Math.exp(-16 * dt));
    const still = round.won || round.lost, walks = !still && hero.goes > 0.3, share = Math.max(0.5, Math.min(1, Math.hypot(dx, dy)));
    this.player.update(dt, walks ? Math.cos(hero.look) * share : 0, walks ? Math.sin(hero.look) * share : 0, round.won ? { name: "Cheer", at: round.time * 4 % 3 } : round.lost ? { name: "Tired", at: round.time * 2 % 3 } : undefined);
    this.player.body.visible = true;
    this.player.body.position.set(at.x, at.y, at.z);
    this.follow(dt);
    this.aimed();
    this.hauled(round, this.seen);
  }
  /** One step of the feast; `at`: null as long as nobody came in. */
  private march(parade: Parade, at: { x: number; y: number; z: number } | null, dt: number): void {
    const [dx, dy] = this.way, { hero } = parade;
    if (!at || !hero) return parade.update(dt, null);
    parade.update(dt, { dx, dy }), this.once = this.rolling = false;
    if (!this.calm) for (const e of parade.events) if (e === "snap" || e === "grump") this.stop = 0.12, this.shake = SHAKE.hero;
      else if (e === "arrive") this.shake = SHAKE.boss * 1.6;
    at.x = hero.x, at.y = hero.y, at.z += (parade.ground(at.x, at.y) - at.z) * (1 - Math.exp(-16 * dt));
    const walks = !parade.over && hero.goes > 0.3, share = Math.max(0.5, Math.min(1, Math.hypot(dx, dy)));
    this.player.update(dt, walks ? Math.cos(hero.look) * share : 0, walks ? Math.sin(hero.look) * share : 0, parade.won ? { name: "Cheer", at: parade.time * 4 % 3 } : parade.lost ? { name: "Tired", at: parade.time * 2 % 3 } : undefined);
    this.player.body.visible = true, this.player.body.position.set(at.x, at.y, at.z);
    this.follow(dt);
    // (the feast is seen as a whole once it is won)
    if (parade.won) this.look.lerp(new THREE.Vector3(parade.square.x, parade.square.y, parade.square.z + 2), 0.25);
    this.aimed(), this.marched(parade, this.seen);
  }
  private point = new THREE.Vector3();
  /** Where a point of the place is on the page, css px, as the camera stands. */
  private seen = (x: number, y: number, z: number): [number, number] => {
    this.point.set(x, y, z).project(this.eye);
    // (behind the camera of a 3D game: it is thrown mirrored; told as below, on its side)
    if (this.behind && this.point.z > 1) return [(1 - this.point.x) / 2 * innerWidth, 2 * innerHeight];
    return [(this.point.x + 1) / 2 * innerWidth, (1 - this.point.y) / 2 * innerHeight];
  };

  /** The camera as the view is now. */
  private aimed(): void {
    const t = this.was / 1000;
    if (this.behind) return this.behind.aim(this.look, innerWidth / innerHeight, [this.shake * 0.4 * Math.sin(t * 90), this.shake * 0.4 * Math.sin(t * 71 + 1)]);
    const look = this.look.clone().addScaledVector(RIGHT, this.shake * Math.sin(t * 90)).addScaledVector(UP, this.shake * Math.sin(t * 71 + 1));
    // in pixel art the land goes by whole px: else its edges tremble while one walks
    if (this.art) {
      const px = 1 / (this.zoom * this.drawn);
      for (const way of [RIGHT, UP]) { const far = look.dot(way); look.addScaledVector(way, Math.round(far / px) * px - far); }
    }
    aimCamera(this.camera, look, this.zoom, innerWidth, innerHeight);
  }
  private render(): void {
    if (this.behind && this.finishes) (this.finish ??= new Finish()).draw(this.renderer, this.scene, this.behind.camera, this.art);
    else if (this.art) this.pixels!.draw(this.renderer, this.scene, this.eye);
    else this.renderer.render(this.scene, this.eye);
  }
  private draw(): void {
    this.aimed();
    if (this.at) {
      const p = this.feet().applyMatrix4(this.eye.matrixWorldInverse);
      this.uniforms.uPlayer.value.set(p.x, p.y, p.z, 1), this.uniforms.uFeet.value = this.at.z;
    }
    this.herd?.draw(this.uniforms.uTime.value), this.patrol?.draw(this.uniforms.uTime.value), this.brigade?.draw(this.uniforms.uTime.value), this.freight?.draw(this.uniforms.uTime.value), this.carnival?.draw(this.uniforms.uTime.value), this.grand?.draw(this.uniforms.uTime.value), this.city?.draw(this.uniforms.uTime.value);
    if (!this.effects || this.behind) this.clouds.points.visible = false;
    else if (this.made) this.clouds.draw(this.made.puffs, this.uniforms.uTime.value, this.zoom * this.renderer.getPixelRatio());
    this.render();
  }
}
