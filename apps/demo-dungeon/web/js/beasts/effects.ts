/**
 * What the beasts throw and raise, in cubes: the ground that is marked then comes up as the buildings do when the dungeon
 * appears, the shots and their trail, dust and light, the halo of a boss in its rage. And the emojis over the heads.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { type Boost, BOOSTS } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import { grown } from "../pack.ts";
import { CHARGED } from "./hero.ts";
import { ALTAR, type Seal } from "./seals.ts";
import { type Arena, type Beast, type Gift, type Hit, RED, STAY, TOLD } from "./arena.ts";

const MOST = 5000;
/** The signs of the boosts, in cubes of CELL tiles: a bolt, a sword, a shield, a heart. */
const CELL = 0.085;
const SIGNS: Record<Boost, string[]> = {
  speed: ["...###.", "..###..", ".###...", ".#####.", "...##..", "..##...", ".#....."],
  damage: ["...#...", "..###..", "..###..", "..###..", "#######", "...#...", "...#..."],
  armor: ["#######", "#######", "#######", ".#####.", ".#####.", "..###..", "...#..."],
  life: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."],
  lance: ["....###", ".....##", "....#.#", "...#...", "..#....", ".#.....", "#......"],
  staff: ["..###..", "..###..", "..###..", "...#...", "...#...", "...#...", "...#..."],
  hammer: ["#######", "#######", "#######", "...#...", "...#...", "...#...", "...#..."],
  boomerang: ["#####..", "######.", "....##.", ".....##", ".....##", ".....##", ".....##"],
  fan: ["#..#..#", "#..#..#", "##.#.##", ".#.#.#.", ".#####.", "..###..", "...#..."],
  dagger: ["...#...", "...#...", "...#...", "...#...", "..###..", "...#...", "......."],
  chain: ["....##.", "...##..", "..##...", ".#####.", "...##..", "..##...", ".##...."],
  bomb: [".....#.", "....#..", "..###..", ".#####.", ".#####.", ".#####.", "..###.."],
  frost: ["#..#..#", ".#.#.#.", "..###..", "#######", "..###..", ".#.#.#.", "#..#..#"],
};
/** Seconds a boost takes to come out of the ground, and before that its court calls it. */
const COMES = 0.6, CALLS = 1.5;
/** The figures of the blows, three cubes by five. */
export const DIGITS = ["####.##.##.####", ".#.##..#..#.###", "###..#####..###", "###..####..####", "#.##.####..#..#", "####..###..####", "####..####.####", "###..#..#.#..#.", "####.#####.####", "####.####..####"];
/** Along the screen, on the ground. */
const SIDE = Math.SQRT1_2;
const CUBE = new THREE.BoxGeometry(1, 1, 1);
const FLAT = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);

/** Many cubes drawn at once, laid again for each picture. */
export class Cubes {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private at = new THREE.Vector3();
  private size = new THREE.Vector3();
  private turn = new THREE.Quaternion();
  private m = new THREE.Matrix4();

  constructor(material: THREE.Material) {
    this.mesh = new THREE.InstancedMesh(CUBE, material, MOST);
    // (the colours are there from the first picture: the material is made with them)
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }
  start(): void {
    this.n = 0;
  }
  add(x: number, y: number, z: number, w: number, tall: number, color: THREE.Color, angle = 0): void {
    if (this.n >= MOST) return;
    this.m.compose(this.at.set(x, y, z), angle ? this.turn.setFromAxisAngle(Z, angle) : FLAT, this.size.set(w, w, tall));
    this.mesh.setMatrixAt(this.n, this.m);
    this.mesh.setColorAt(this.n++, color);
  }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
  dispose = () => (this.mesh.dispose(), (this.mesh.material as THREE.Material).dispose());
}

/** The cubes of one who draws several games at once (grand/view.ts). */
export interface Lent { solid: Cubes; bright: Cubes; smoke: Cubes; beacons: Cubes }
/** The same cubes, lent to one who lays its own in them: their owner starts, ends and frees them. */
export const lend = (c: Cubes): Cubes => ({ mesh: new THREE.Object3D(), add: c.add.bind(c), start() {}, end() {}, dispose() {} }) as unknown as Cubes;

export class Effects {
  readonly group = new THREE.Group();
  private solid: Cubes;
  private light: Cubes;
  private body = new THREE.Color();
  private glow = new THREE.Color();
  private white = new THREE.Color("#ffffff");
  /** Of what the player raises. */
  private low = new THREE.Color("#8fa3c2");
  private pale = new THREE.Color("#eaf6ff");
  private red = new THREE.Color(RED);
  private gold = new THREE.Color("#ffe14d");
  private named = new Map<string, THREE.Color>();
  private color(hex: string): THREE.Color {
    const had = this.named.get(hex) ?? new THREE.Color(hex);
    this.named.set(hex, had);
    return had;
  }
  private tints = Object.fromEntries(Object.entries(BOOSTS).map(([b, c]) => [b, new THREE.Color(c)])) as Record<Boost, THREE.Color>;

  /** `lent`: of an arena, where the one arrow is not drawn here. */
  constructor(private lent?: Lent) {
    this.solid = lent ? lend(lent.solid) : new Cubes(new THREE.MeshLambertMaterial());
    this.light = lent ? lend(lent.bright) : new Cubes(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.72, depthWrite: false }));
    this.group.add(this.solid.mesh, this.light.mesh);
  }

  draw({ folk, zones, shots, bits, beasts, gifts, hits, hero, prey, time, seals, ready, won }: Arena): void {
    const { solid, light, body, glow, white } = this;
    body.set(folk.colors[0]), glow.set(folk.colors[1]);
    solid.start(), light.start();
    for (const g of gifts) this.gift(g, time);
    for (const z of zones) {
      const [low, top] = z.by < 0 ? [this.low, z.held === "sword" ? this.pale : this.tints[z.held]] : [body, glow];
      for (const c of z.cells) {
        const left = c.when - z.age;
        if (left > 0) {
          // a small mark in each half tile, which fills it as the blow comes, white at the last moment
          const k = 1 - left / Math.max(0.01, c.when);
          light.add(c.x, c.y, c.z + 0.04, 0.16 + 0.3 * k * k, 0.03, left < 0.12 ? white : glow);
          continue;
        }
        const up = Math.min(1, -left / 0.22), down = Math.max(0, (-left - (z.stay - 0.2)) / 0.2), tall = c.tall * grown(up) * (1 - Math.min(1, down));
        if (tall < 0.01) continue;
        solid.add(c.x, c.y, c.z + tall / 2, 0.42, tall, low, c.tall * 9);
        light.add(c.x, c.y, c.z + tall + 0.02, 0.34, 0.05, top, c.tall * 9);
      }
    }
    for (const s of shots) {
      const turn = s.age * 9, glow = s.mine && s.mine.held !== "sword" ? this.tints[s.mine.held] : this.glow;
      solid.add(s.x, s.y, s.h, s.size, s.size, s.mine ? this.pale : body, turn);
      light.add(s.x, s.y, s.h, s.size * 1.5, s.size * 1.5, glow, -turn);
      for (let k = 1; k <= 4; k++) light.add(s.x - s.vx * k * 0.03, s.y - s.vy * k * 0.03, s.h - s.vh * k * 0.03, s.size * (1.1 - k * 0.2), s.size * (1.1 - k * 0.2), glow, turn + k);
    }
    for (const p of bits) {
      const size = p.size * (1 - (p.age / p.life) ** 2);
      (p.light ? light : solid).add(p.x, p.y, p.h, size, size, p.tint ? this.color(p.tint) : p.light ? glow : body, p.age * 8);
    }
    for (const b of beasts) if (b.role === "boss" && b.phase === 2 && b.life > 0 && b.lift > -0.5) this.halo(b, time);
    for (const b of beasts) if (b.masked && b.life > 0 && b.lift > -0.5 && !b.shut) this.mask(b);
    for (const k of hits) this.hit(k);
    const shut = seals.filter((s) => !s.done);
    if (ready && !won) {
      for (const s of shut) this.seal(s, time);
      const boss = beasts.find((b) => b.shut);
      if (boss) this.cage(boss, shut.length, time);
    }
    if (prey) {
      // the weapon it holds for a while turns round its feet
      if (hero.weapon !== "sword") for (let i = 0; i < 6; i++) {
        const a = time * 4 + i / 6 * 2 * Math.PI;
        light.add(prey.x + Math.cos(a) * 0.5, prey.y + Math.sin(a) * 0.5, prey.z + 0.08, 0.1, 0.05, this.tints[hero.weapon], a);
      }
      // the strike is held: strength gathers, then it is all there
      if (hero.charge > 0.12) {
        const k = Math.min(1, hero.charge / CHARGED), full = k === 1, r = full ? 0.62 + 0.05 * Math.sin(time * 20) : 1.5 - 0.9 * k;
        for (let i = 0; i < 10; i++) {
          const a = time * (full ? 9 : 5) + i / 10 * 2 * Math.PI;
          light.add(prey.x + Math.cos(a) * r, prey.y + Math.sin(a) * r, prey.z + 0.15 + 0.5 * k, 0.07 + 0.08 * k, 0.07 + 0.08 * k, full ? this.gold : this.pale, a);
        }
      }
      // the nearest seal is pointed at, then the boss
      const goals = won || this.lent ? [] : (shut.length ? shut : beasts.filter((b) => b.role === "boss" && b.life > 0)).map((s) => ({ x: s.x, y: s.y, near: Math.hypot(s.x - prey.x, s.y - prey.y) }));
      if (goals.length) {
        const to = goals.reduce((a, b) => b.near < a.near ? b : a), a = Math.atan2(to.y - prey.y, to.x - prey.x), c = Math.cos(a), s = Math.sin(a), beat = 0.08 * Math.sin(time * 6);
        if (to.near > 5) for (const [u, v] of [[1.5, 0], [1.3, 0.15], [1.3, -0.15], [1.1, 0.3], [1.1, -0.3]]) light.add(prey.x + c * (u + beat) - s * v, prey.y + s * (u + beat) + c * v, prey.z + 0.12, 0.16, 0.06, this.gold, a);
      }
    }
    solid.end(), light.end();
  }
  /** Where a seal is, and how much of it is done: a light over it, and a ring that fills. */
  private seal(s: Seal, time: number): void {
    const { light } = this, r = s.kind === "altar" ? ALTAR.reach : s.kind === "camp" ? 1.6 : 0.95, n = Math.round(r * 14), beat = 0.5 + 0.5 * Math.sin(time * 4);
    for (let i = 0; i < n; i++) {
      const a = i / n * 2 * Math.PI, on = i / n < (s.kind === "run" && s.waves ? s.left * 0.25 : s.share);
      light.add(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, s.z + 0.06, on ? 0.26 : 0.15, on ? 0.12 : 0.04, on ? this.gold : this.pale, a);
    }
    // over the head of the elite, over the ground elsewhere
    const low = s.kind === "elite" ? 1.9 : 0.7;
    for (let i = 0; i < 9; i++) light.add(s.x, s.y, s.z + low + i * 0.3, (0.2 - i * 0.016) * (0.8 + 0.3 * beat), 0.2, this.gold, time * 2 + i * 0.5);
    // the altar itself
    if (s.kind === "altar") for (let i = 0; i < 3; i++) this.solid.add(s.x, s.y, s.z + 0.1 + i * 0.17, 0.9 - i * 0.22, 0.17, this.low, i % 2 ? Math.PI / 4 : 0);
  }
  /** The bars round the boss: a part of them goes with each seal. */
  private cage(b: Beast, seals: number, time: number): void {
    const n = seals * 5;
    for (let i = 0; i < n; i++) {
      const a = time * 0.35 + i / n * 2 * Math.PI, x = b.x + Math.cos(a) * 1.25, y = b.y + Math.sin(a) * 1.25;
      for (let k = 0; k < 7; k++) this.light.add(x, y, b.z + 0.1 + k * 0.28, 0.13, 0.24, k === 6 ? this.pale : this.gold, a);
    }
  }
  /** A blow that landed: a star of cubes that opens, and what it took, which rises. All along the screen. */
  private hit({ x, y, h, harm, age, on }: Hit): void {
    const { light } = this, big = on === "beast" ? 1 : 1.5, star = age / 0.22, tint = on === "hero" ? this.red : this.white;
    // before the body, seen from the screen
    const at = (u: number, v: number, w: number, color: THREE.Color) => light.add(x - 0.5 + u * SIDE, y - 0.5 - u * SIDE, h + 0.1 + v, w, w, color, -Math.PI / 4);
    if (star < 1) for (let i = 0; i < 8; i++) {
      const a = i / 8 * 2 * Math.PI + 0.39, w = 0.17 * big * (1 - star);
      for (const r of [0.25, 0.42]) at(Math.cos(a) * r * big * (0.5 + 1.6 * star), Math.sin(a) * r * big * (0.5 + 1.6 * star), w, tint);
    }
    const text = String(Math.max(1, Math.round(harm))), cell = 0.065 * big * grown(Math.min(1, age / 0.12)) * Math.min(1, (TOLD - age) / 0.2), wide = text.length * 4 - 1;
    [...text].forEach((d, n) => [...DIGITS[Number(d)]].forEach((dot, i) => dot === "#" && at((n * 4 + i % 3 - (wide - 1) / 2) * cell, 0.75 + age * 0.9 + (4 - Math.floor(i / 3)) * cell, cell, on === "hero" ? this.red : this.gold)));
  }
  dispose = () => (this.solid.dispose(), this.light.dispose());

  /** A boost over its court: its sign in cubes, which sways before the eye, and a ring on the ground. */
  private gift(g: Gift, time: number): void {
    const { solid, light } = this, tint = this.tints[g.boost], age = -g.away, ring = (r: number, w: number, tall: number) => {
      for (let i = 0; i < 16; i++) {
        const b = -time * 2 + i / 16 * 2 * Math.PI;
        light.add(g.x + Math.cos(b) * r, g.y + Math.sin(b) * r, g.z + 0.05 + tall / 2, w, tall, tint, b);
      }
    };
    if (age < 0) {
      // soon there: a ring closes on the court and rises
      const k = 1 + age / CALLS;
      if (k > 0) ring(1.9 - 1.6 * k * k, 0.06 + 0.1 * k, 0.05 + 0.5 * k * k);
      return;
    }
    // it comes out of the ground turning, a little too big first, and a ring runs away from it
    const come = Math.min(1, age / COMES), late = (1 - come) ** 2, cell = CELL * Math.max(0.02, grown(come)), wave = age / 0.5;
    if (wave < 1) ring(0.4 + 1.8 * wave, 0.2 * (1 - wave), 0.35 * (1 - wave));
    const a = -Math.PI / 4 + Math.sin(time * 1.6) * 0.5 + late * 12, c = Math.cos(a), s = Math.sin(a), h = g.z + 0.55 * (1 - late) + 0.9 * Math.sin(come * Math.PI) + 0.07 * Math.sin(time * 3);
    SIGNS[g.boost].forEach((row, j) => [...row].forEach((on, i) => on === "#" && solid.add(g.x + c * (i - 3) * cell, g.y + s * (i - 3) * cell, h + (SIGNS[g.boost].length - 1 - j) * cell, cell, cell, tint, a)));
    for (let i = 0; i < 12; i++) {
      const b = time + i / 12 * 2 * Math.PI, r = 0.72 + 0.06 * Math.sin(time * 4);
      light.add(g.x + Math.cos(b) * r, g.y + Math.sin(b) * r, g.z + 0.06, 0.12, 0.04, tint, b);
    }
  }

  /** A golden mask: an arc before it, on the side where blows do nothing. */
  private mask(b: Beast): void {
    for (let i = -3; i <= 3; i++) {
      const a = b.heading + i * 0.28;
      this.light.add(b.x + Math.cos(a) * (b.half + 0.25), b.y + Math.sin(a) * (b.half + 0.25), b.z + b.lift + 0.55, 0.14, i ? 0.18 : 0.34, this.gold, a);
    }
  }

  /** Stones that turn round it, and a ring of light on the ground. */
  private halo(b: Beast, time: number): void {
    const { solid, light, body, glow } = this;
    for (let i = 0; i < 10; i++) {
      const a = time * 1.8 + i / 10 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), h = b.z + b.lift + 0.7 + 0.3 * Math.sin(time * 3 + i * 2);
      solid.add(b.x + c * 1.25, b.y + s * 1.25, h, 0.17, 0.17, body, a);
      light.add(b.x + c * 1.25, b.y + s * 1.25, h + 0.12, 0.13, 0.05, glow, a);
    }
    for (let i = 0; i < 28; i++) {
      const a = -time * 0.6 + i / 28 * 2 * Math.PI, r = 1.5 + 0.12 * Math.sin(time * 5);
      light.add(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, b.z + 0.05, 0.16, 0.03, glow, a);
    }
  }
}

/** The life of a beast over its head, along the screen: only once it was struck. */
export class Bar {
  readonly group = new THREE.Group();
  private back = bar("#1d1d1f", 8);
  private full = bar("#ff5a4d", 9);

  constructor(private beast: Beast, private tall: number) {
    this.group.add(this.back, this.full);
  }
  update(): void {
    const { beast: b, group, full, back } = this, share = b.life / b.whole;
    // that of the boss is at the top of the screen
    group.visible = share > 0 && share < 1 && b.role !== "boss" && b.lift > -0.5;
    if (!group.visible) return;
    group.position.set(b.x - LONG / 2 * Math.SQRT1_2, b.y + LONG / 2 * Math.SQRT1_2, b.z + b.lift + this.tall + 0.14);
    back.scale.set(LONG, 0.13, 1), full.scale.set(LONG * share, 0.08, 1);
  }
  dispose = () => (this.back.material.dispose(), this.full.material.dispose());
}
const LONG = 0.8;
function bar(color: string, order: number): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthTest: false, transparent: true }));
  s.center.set(0, 0.5), s.renderOrder = order;
  return s;
}

/** Tiles across a bubble, and the px it is drawn with. */
const BUBBLE = 0.62, PX = 128;
const pictures = new Map<string, THREE.Texture>();
function pictureOf(emoji: string): THREE.Texture {
  const had = pictures.get(emoji);
  if (had) return had;
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!;
  canvas.width = canvas.height = PX;
  g.fillStyle = "rgba(255, 255, 255, .92)";
  g.beginPath(), g.arc(PX / 2, PX / 2, PX / 2 - 3, 0, 7), g.fill();
  g.font = `${PX * 0.6}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  g.fillStyle = "#1d1d1f", g.textAlign = "center", g.textBaseline = "middle";
  g.fillText(emoji, PX / 2, PX * 0.54);
  const made = new THREE.CanvasTexture(canvas);
  pictures.set(emoji, made);
  return made;
}

/** The emoji a beast shows over its head, in front of everything. */
export class Bubble {
  readonly sprite = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
  private shown = "";

  constructor(private beast: Pick<Beast, "x" | "y" | "z" | "lift" | "emoji" | "said" | "role">, private tall: number) {
    this.sprite.renderOrder = 10;
    this.sprite.visible = false;
  }
  update(): void {
    const { sprite, beast: b } = this;
    sprite.visible = b.said > 0 && b.emoji !== "" && b.lift > -0.5;
    if (!sprite.visible) return void (this.shown = "");
    if (this.shown !== b.emoji) this.shown = b.emoji, this.since = 0, sprite.material.map = pictureOf(b.emoji), sprite.material.needsUpdate = true;
    this.since = Math.min(1, this.since + 0.09);
    sprite.scale.setScalar(BUBBLE * (b.role === "boss" ? 1.5 : 1) * grown(this.since) * Math.min(1, b.said * 6));
    sprite.position.set(b.x, b.y, b.z + b.lift + this.tall + 0.42);
  }
  private since = 0;
  dispose = () => this.sprite.material.dispose();
}
