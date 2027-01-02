/// <reference lib="dom" />
/**
 * What « Le Rempart » adds to the picture of « La Fonderie » (foundry/view.ts): turrets and boxes, how far each turret
 * reaches, the ore in the ground and the mines on it, the ways the next wave will walk, monsters, shots, blasts, and the tiles where the thing in hand may stand. The monsters are the still figures of « Sept âges ».
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { OUTPOST_PALETTE } from "@iso-engine/generator/voxelBuilding/kits/outposts/outposts.ts";
import { MINE_BLOCKS } from "@iso-engine/generator/voxelBuilding/kits/outposts/cut/outpostsCutMine.ts";
import { modelFaces } from "@iso-engine/asset/voxelEnv/stylize.ts";
import type { DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { FOLK } from "../beasts/catalog.ts";
import { Solid } from "../foundry/solid.ts";
import type { View } from "../foundry/view.ts";
import { type Baked, bakes } from "../horde/bake.ts";
import { PAINT_HEX } from "../foundry/types.ts";
import { behind, BOXES, type FoeRole, FOES, isBox, isWeapon, type Kind, MINE, MOST, type Siege, WEAPONS } from "./rules.ts";
import { GOOD_ITEMS } from "../linked/core.ts";
import { ORE, ORES } from "./field.ts";
import { AXES, LONG, MID, WALL } from "./walls.ts";

const ROLES: readonly FoeRole[] = ["hunter", "brute", "caster", "boss"];
const DARK = 0x2c2833, STEEL = 0x9aa4b6, GOLD = 0xffc94a, RED = 0xff4d63;
const hex = (s: string) => parseInt(s.slice(1), 16);

/** A turret of one tile: a dark foot and a head in the colour of its weapon, that looks along +x. */
function shapeOf(weapon: Kind, open: readonly boolean[] = [], picks = 0): { foot: THREE.BufferGeometry; head: THREE.BufferGeometry } {
  const foot = new Solid(), head = new Solid();
  if (isBox(weapon)) {
    // (a low box, its arrows on the lid: one way in from behind, and its ways out; of a sorter, in the colour of what leaves there)
    const c = hex(BOXES[weapon].color);
    foot.box(DARK, -0.46, -0.46, 0, 0.46, 0.46, 0.5), head.box(c, -0.42, -0.42, 0.5, 0.42, 0.42, 0.68);
    // (of a join, those of the sides look in)
    const arrow = (hue: number, x: number, y: number) => weapon === "join" && y ? head.quad(hue, [0, y * 0.12, 0.7], [0.15, y * 0.36, 0.7], [0, y * 0.36, 0.7], [-0.15, y * 0.36, 0.7]) : head.quad(hue, [x * 0.38, y * 0.38, 0.7], [x * 0.14 - y * 0.15, y * 0.14 + x * 0.15, 0.7], [x * 0.14, y * 0.14, 0.7], [x * 0.14 + y * 0.15, y * 0.14 - x * 0.15, 0.7]);
    if (behind(weapon, open)) head.box(0xffffff, -0.4, -0.05, 0.68, 0, 0.05, 0.7);
    else head.box(0xffffff, -0.05, -0.4, 0.68, 0.05, 0.4, 0.7);
    for (const [i, x, y] of [[0, 1, 0], [1, 0, 1], [2, 0, -1]]) if (open[i]) arrow(weapon === "sort" ? parseInt(PAINT_HEX[(open.indexOf(true) === i) === !picks ? 1 : 2].slice(1), 16) : 0xffffff, x, y);
    return { foot: foot.geometry(), head: head.geometry() };
  }
  if (!isWeapon(weapon)) {
    // (the foot of a wall: a low tray for the stones, with a yellow rim; the wall itself stands on it)
    foot.box(0x6f675c, -0.46, -0.46, 0, 0.46, 0.46, 0.2);
    for (const [x0, y0, x1, y1] of [[-0.46, -0.46, 0.46, -0.36], [-0.46, 0.36, 0.46, 0.46], [-0.46, -0.36, -0.36, 0.36], [0.36, -0.36, 0.46, 0.36]]) head.box(GOLD, x0, y0, 0.2, x1, y1, 0.3);
    return { foot: foot.geometry(), head: head.geometry() };
  }
  const c = hex(WEAPONS[weapon].color);
  foot.box(DARK, -0.4, -0.4, 0, 0.4, 0.4, 0.22), foot.round(STEEL, 0, 0, 0.22, 0.55, 0.26, 0.2);
  head.box(c, -0.24, -0.24, 0.55, 0.24, 0.24, 0.82);
  if (weapon === "arrow") head.box(0xffffff, 0, -0.06, 0.82, 0.55, 0.06, 0.92), head.box(c, 0.2, -0.42, 0.84, 0.32, 0.42, 0.94);
  else if (weapon === "fire") head.round(DARK, 0, 0, 0.82, 1, 0.22, 0.3), head.round(0xff6a2a, 0, 0, 1, 1.35, 0.2, 0.02);
  else if (weapon === "lance") head.box(0xffffff, -0.1, -0.05, 0.84, 0.8, 0.05, 0.94), head.box(c, 0.78, -0.12, 0.83, 0.95, 0.12, 0.95);
  else if (weapon === "hammer") head.box(DARK, -0.06, -0.06, 0.82, 0.06, 0.06, 1.2), head.box(c, -0.2, -0.34, 1.1, 0.2, 0.34, 1.42);
  else head.round(c, 0, 0, 0.82, 1.35, 0.1, 0.06), head.round(0xffffff, 0, 0, 1.35, 1.52, 0.16, 0.16);
  return { foot: foot.geometry(), head: head.geometry() };
}
/** A tile of wall along x, one high: two courses of stones and a tooth on top. */
function masonry(): THREE.BufferGeometry {
  const s = new Solid(), joint = 0x6f675c, tones = [0xd9cdb2, 0xc4b798, 0xe9dfc6];
  s.box(joint, -0.5, -0.2, 0, 0.5, 0.2, 0.8);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 2; i++) { const x = (row % 2 ? -0.5 : -0.48) + i * 0.5; s.box(tones[(row + i) % 3], x, -0.24, row * 0.27 + 0.02, x + 0.46, 0.24, row * 0.27 + 0.25); }
  s.box(tones[2], -0.3, -0.22, 0.8, 0.3, 0.22, 1);
  return s.geometry();
}
/** Ore in the ground of these tiles, each at its height: a stain, and rough stones with the ore shining in them. */
function lode(s: Solid, hue: number, tiles: readonly (readonly [number, number, number])[]): void {
  for (const [x, y, z] of tiles) {
    const roll = (n: number) => { const v = Math.sin(x * 12.9898 + y * 78.233 + n * 37.719) * 43758.5453; return v - Math.floor(v); };
    s.tone = 0.75, s.round(hue, x, y, z, z + 0.035, 0.56, 0.5, 8), s.tone = 1;
    for (let i = 0; i < 4; i++) {
      const a = (i + roll(i)) * 1.57, r = 0.1 + 0.26 * roll(i + 9), k = 0.12 + 0.13 * roll(i + 5), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, high = k * (1 + roll(i + 3));
      s.round(i % 2 ? hue : 0x7d766b, px, py, z, z + high, k, k * 0.45, 5 + i % 2);
      if (!(i % 2)) s.round(hue, px - k * 0.45, py - k * 0.45, z + high * 0.3, z + high * 0.75, k * 0.42, k * 0.16, 4);
    }
  }
}
/** The mine of the high miners (the outposts of the game), two tiles by two, about its middle. */
function adit(): THREE.BufferGeometry {
  const at: number[] = [], color: number[] = [];
  let n = 7;
  for (const f of modelFaces(MINE_BLOCKS.mineAdit(() => (n = n * 16807 % 2147483647) / 2147483647))) {
    const hex = parseInt((OUTPOST_PALETTE[f.role] ?? "#9a9a9a").slice(1), 16), [a, b, c] = f.pts, u = [0, 1, 2].map((i) => b[i] - a[i]), v = [0, 1, 2].map((i) => c[i] - a[i]);
    const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], lit = 0.76 + 0.24 * (nx * -0.3 + ny * -0.5 + nz * 0.8) / (Math.hypot(nx, ny, nz) || 1);
    for (let i = 1; i < f.pts.length - 1; i++) for (const p of [a, f.pts[i], f.pts[i + 1]]) at.push(...p), color.push(...[16, 8, 0].map((k) => (hex >> k & 255) / 255 * lit));
  }
  const g = new THREE.BufferGeometry();
  return g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)), g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3)), g;
}
/** A figure with its light painted in: the picture has no lamp. */
function figure(b: Baked): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), color = new Float32Array(b.color.length);
  for (let i = 0; i < color.length; i += 3) {
    const lit = 0.72 + 0.28 * Math.max(-1, Math.min(1, (b.normal[i] * -0.5 + b.normal[i + 1] * -0.25 + b.normal[i + 2] * 0.8) / 127));
    for (let k = 0; k < 3; k++) color[i + k] = b.color[i + k] / 255 * lit;
  }
  g.setAttribute("position", new THREE.BufferAttribute(b.position, 3)), g.setAttribute("color", new THREE.BufferAttribute(color, 3)), g.setIndex(new THREE.BufferAttribute(b.index, 1));
  return g;
}

/** The steps of each monster, made once. */
const baked = new Map<string, Baked[]>();
/** The monsters of these places, a step at each `next`: made while the town is built (shared/slices.ts). */
export function* foesAhead(folks: readonly DungeonId[]): Generator<void, void> {
  for (const id of folks) for (const role of ROLES) {
    const { species } = FOLK[id][role], all: Baked[] = [];
    if (baked.has(species)) continue;
    for (const b of bakes(species, "Walk")) all.push(b), yield;
    baked.set(species, all);
  }
}

interface Bar { group: THREE.Group; ammo: THREE.Mesh; warn: THREE.Mesh }
interface Turreted extends Bar { foot: THREE.Mesh; head: THREE.Mesh; ring: THREE.Mesh; kind?: string }
/** What is shown for the player's hand: the tiles where the thing in hand may stand, the turret whose reach stands out, the ways of the wave shown. */
export interface Hand { spots: readonly number[]; ring?: number; rings: boolean; /** The ways of the monsters, even without the rings. */ ways?: boolean }

export class Battle {
  private group = new THREE.Group();
  private painted = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private box = new THREE.BoxGeometry(1, 1, 1);
  private disc = new THREE.CircleGeometry(1, 24);
  private hoop = new THREE.RingGeometry(0.965, 1, 64);
  private shapes = new Map<string, ReturnType<typeof shapeOf>>();
  private steps: THREE.InstancedMesh;
  private foes: THREE.InstancedMesh[][][] = [];
  private turrets: Turreted[] = [];
  private stones = new THREE.InstancedMesh(masonry(), this.painted, MOST.boxes * LONG);
  private mine = adit();
  private ruined = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0x6a625c });
  private mines: (Bar & { house: THREE.Mesh })[] = [];
  private ground = new THREE.Mesh(new THREE.BufferGeometry(), this.painted);
  private covered = "";
  private beams: THREE.Mesh[] = [];
  private blasts: THREE.Mesh[] = [];
  private spots: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private time = 0;

  /** `ready`: whether the monsters are made (foesAhead); what is not, is when the first one comes. */
  constructor(view: View, private folks: readonly DungeonId[], private ready: () => boolean) {
    // (the view keeps its world to itself: this is the one thing added to it from outside)
    (view as unknown as { scene: THREE.Scene }).scene.add(this.group);
    this.spots = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.8, 0.8), this.flat(0x7dff9a, 0.45), 2600), this.spots.frustumCulled = false, this.spots.count = 0;
    // (the ways of the monsters: a red arrow on each tile, pointing where they go)
    const arrow = new THREE.BufferGeometry();
    arrow.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.28, 0.3, 0, 0.02, 0, 0, 0.3, 0, 0, -0.28, 0.3, 0, 0.3, 0, 0, -0.02, 0.3, 0, -0.28, -0.3, 0, 0.3, 0, 0, 0.02, 0, 0, -0.28, -0.3, 0, -0.02, -0.3, 0, 0.3, 0, 0]), 3));
    this.steps = new THREE.InstancedMesh(arrow, this.flat(0xff4a3a, 0.75), 400), this.steps.frustumCulled = false, this.steps.count = 0;
    this.stones.frustumCulled = false, this.stones.count = 0;
    this.group.add(this.stones, this.ground, this.spots, this.steps);
  }
  private muster(): void {
    for (const _ of foesAhead(this.folks));
    this.foes = this.folks.map((id) => ROLES.map((role) => baked.get(FOLK[id][role].species)!.map((frame) => {
      const m = new THREE.InstancedMesh(figure(frame), this.painted, role === "boss" ? 2 : MOST.foes);
      m.frustumCulled = false, m.count = 0, this.group.add(m);
      return m;
    })));
  }
  private flat(color: number, opacity = 1): THREE.MeshBasicMaterial {
    return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: THREE.DoubleSide });
  }
  /** A bar that empties, and a red cube that hops when nothing is left. */
  private bar(): Bar {
    const group = new THREE.Group(), ammo = new THREE.Mesh(this.box, this.flat(0x7dff9a)), warn = new THREE.Mesh(this.box, this.flat(RED));
    warn.scale.setScalar(0.22), group.add(ammo, warn);
    return { group, ammo, warn };
  }
  private fills(b: Bar, full: number, z: number, wide = 0.7, warns = !full): void {
    b.ammo.visible = full > 0, b.ammo.scale.set(wide * full, 0.1, 0.1), b.ammo.position.set(-wide / 2 * (1 - full), -0.35, z);
    (b.ammo.material as THREE.MeshBasicMaterial).color.setHex(full < 0.3 ? 0xffb04a : 0x7dff9a);
    b.warn.visible = warns, b.warn.position.set(0, 0, z + 0.2 + 0.18 * Math.abs(Math.sin(this.time * 5))), b.warn.rotation.z = this.time * 2;
  }
  /** As many things of the list as are needed. */
  private many<T>(had: T[], n: number, make: () => T, object: (t: T) => THREE.Object3D): void {
    while (had.length < n) { const t = make(); had.push(t), this.group.add(object(t)); }
    had.forEach((t, i) => object(t).visible = i < n);
  }

  draw(r: Siege, hand: Hand, dt: number): void {
    this.time += dt;
    if (!this.foes.length && (r.foes.length || this.ready())) this.muster();
    const { grid } = r.p, now = this.time;
    const high = (x: number, y: number) => Math.max(0, grid.level[(Math.floor(y) - grid.y) * grid.w + Math.floor(x) - grid.x] ?? 0) * LEVEL_Z;
    const at = (cell: number): [number, number, number] => [grid.x + cell % grid.w + 0.5, grid.y + Math.floor(cell / grid.w) + 0.5, Math.max(0, grid.level[cell]) * LEVEL_Z];

    const boxes = r.boxes.filter((t) => !t.gone && t.kind !== "mine");
    this.many(this.turrets, boxes.length, () => {
      const b = this.bar(), foot = new THREE.Mesh(this.box, this.painted), head = new THREE.Mesh(this.box, this.painted), ring = new THREE.Mesh(this.hoop, this.flat(0xffffff, 0.5));
      b.group.add(foot, head, ring), ring.position.z = 0.14;
      // (seen over the steps of the ground and the walls: it is what one plans with)
      (ring.material as THREE.MeshBasicMaterial).depthTest = false, ring.renderOrder = 4;
      return { ...b, foot, head, ring };
    }, (t) => t.group);
    boxes.forEach((t, i) => {
      const v = this.turrets[i], gun = isWeapon(t.kind) ? WEAPONS[t.kind] : undefined;
      const key = !isBox(t.kind) ? t.kind : `${t.kind} ${t.open} ${t.picks}`;
      if (v.kind !== key) {
        const shape = this.shapes.get(key) ?? shapeOf(t.kind, t.open, t.picks);
        this.shapes.set(key, shape), v.kind = key, v.foot.geometry = shape.foot, v.head.geometry = shape.head;
      }
      v.group.position.set(...at(t.cell)), v.ring.visible = !!gun && hand.rings;
      // (a wall shows what it has in store, and calls when it lacks stones to be whole)
      if (t.kind === "wall") return v.head.rotation.z = 0, this.fills(v, t.ammo / WALL.holds, 1.6, 0.7, !t.ammo);
      if (!gun) return void (v.head.rotation.z = Math.PI / 2 * t.toward, v.ammo.visible = v.warn.visible = false);
      const on = hand.ring === t.cell, mat = v.ring.material as THREE.MeshBasicMaterial;
      v.ring.scale.setScalar(gun.reach), mat.opacity = on ? 1 : 0.4, mat.color.set(on ? "#ffffff" : gun.color);
      v.head.rotation.z = t.aim, this.fills(v, t.ammo / gun.holds, 1.6);
    });
    // (each tile of wall as high as it is whole)
    let w = 0;
    for (const t of boxes) {
      if (t.kind !== "wall") continue;
      const [dx, dy] = AXES[t.axis];
      t.parts.forEach((life, i) => {
        if (life <= 0) return;
        const o = i - MID, [x, y, z] = at(t.cell + o * (dx + dy * grid.w)), { dummy: d } = this;
        d.position.set(x, y, z), d.rotation.set(0, 0, Math.atan2(dy, dx)), d.scale.set(Math.hypot(dx, dy), 1, 0.35 + 0.75 * life / WALL.life), d.updateMatrix(), this.stones.setMatrixAt(w++, d.matrix);
      });
    }
    this.stones.count = w, this.stones.visible = w > 0, this.stones.instanceMatrix.needsUpdate = true;
    // (the ore lies bare where nothing stands on it)
    const { mines } = r, over = new Set([...mines.flatMap((b) => r.p.machines[b.m].cells), ...r.boxes.filter((b) => !b.gone).map((b) => b.cell), ...r.p.tracks.flatMap((t) => t.path.map((q) => q.cell))]);
    const bare = r.field.patches.map((o) => o.cells.filter((c) => !over.has(c))), key = bare.join(";");
    if (key !== this.covered || !this.ground.geometry.attributes.position) {
      const s = new Solid();
      bare.forEach((cells, i) => lode(s, ORES[GOOD_ITEMS[r.field.goods[ORE + r.field.patches[i].ore].good]] ?? 0xaaa79e, cells.map(at)));
      this.covered = key, this.ground.geometry.dispose(), this.ground.geometry = s.geometry(), this.ground.frustumCulled = false;
    }
    this.many(this.mines, mines.length, () => { const b = this.bar(), house = new THREE.Mesh(this.mine, this.painted); return b.group.add(house), { ...b, house }; }, (m) => m.group);
    mines.forEach((b, i) => {
      const v = this.mines[i], [x, y, z] = at(b.cell), life = b.parts[0] / MINE.life;
      v.group.position.set(x + 0.5, y + 0.5, z), v.house.scale.z = life > 0 ? 1 : 0.35, v.house.material = life > 0 ? this.painted : this.ruined;
      this.fills(v, life, 2.1, 1.7);
    });

    const all = this.foes.flat(2), d = this.dummy;
    for (const m of all) m.count = 0;
    for (const f of r.foes) {
      const frames = this.foes[f.folk]?.[ROLES.indexOf(f.role)];
      if (!frames) continue;
      const m = frames[Math.floor((f.turn - Math.floor(f.turn)) * frames.length) % frames.length];
      d.position.set(f.x, f.y, high(f.x, f.y) + Math.abs(Math.sin(f.turn * 6.283)) * 0.06), d.rotation.set(0, 0, f.look + Math.PI / 2);
      d.scale.setScalar(FOES[f.role].size * (f.struck < 0.1 ? 1.18 : 1)), d.updateMatrix(), m.setMatrixAt(m.count++, d.matrix);
    }
    for (const m of all) m.visible = m.count > 0, m.instanceMatrix.needsUpdate = true;

    let n = 0;
    if (hand.rings || hand.ways) {
      for (const lane of r.ways) {
        for (let k = 0; k < lane.length - 1 && n < 400; k++) {
          const a = at(lane[k]), b = at(lane[k + 1]), wave = Math.sin(now * 5 - k * 0.9);
          d.position.set(a[0], a[1], a[2] + 0.07), d.rotation.set(0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])), d.scale.setScalar(0.75 + 0.25 * wave), d.updateMatrix(), this.steps.setMatrixAt(n++, d.matrix);
        }
      }
    }
    this.steps.count = n, this.steps.visible = n > 0, this.steps.instanceMatrix.needsUpdate = true;

    const shots = r.sparks.filter((s) => s.kind === "shot").slice(0, 40), booms = r.sparks.filter((s) => s.kind === "blast").slice(0, 16);
    this.many(this.beams, shots.length, () => new THREE.Mesh(this.box, this.flat(0xffffff)), (m) => m);
    shots.forEach((s, i) => {
      const m = this.beams[i], dx = s.bx - s.ax, dy = s.by - s.ay;
      m.position.set(s.ax + dx / 2, s.ay + dy / 2, high(s.ax, s.ay) + 0.85), m.rotation.z = Math.atan2(dy, dx), m.scale.set(Math.hypot(dx, dy), 0.08, 0.08);
      (m.material as THREE.MeshBasicMaterial).color.set(s.color);
    });
    this.many(this.blasts, booms.length, () => new THREE.Mesh(this.disc, this.flat(0xffa040, 0.5)), (m) => m);
    booms.forEach((s, i) => {
      const m = this.blasts[i], k = 1 - s.left / 0.3;
      m.position.set(s.x, s.y, high(s.x, s.y) + 0.25), m.scale.setScalar(s.r * (0.4 + 0.6 * k)), (m.material as THREE.MeshBasicMaterial).opacity = 0.65 * (1 - k);
    });

    const spots = hand.spots.slice(0, 2600);
    this.spots.count = spots.length, this.spots.visible = spots.length > 0;
    spots.forEach((cell, i) => { const [x, y, z] = at(cell); d.position.set(x, y, z + 0.05), d.rotation.set(0, 0, 0), d.scale.setScalar(1), d.updateMatrix(), this.spots.setMatrixAt(i, d.matrix); });
    this.spots.instanceMatrix.needsUpdate = true;
  }

  close(): void {
    this.group.parent?.remove(this.group);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose(), (m.material as THREE.Material).dispose();
    });
    for (const g of [this.box, this.disc, this.hoop, this.mine]) g.dispose();
    for (const { foot, head } of this.shapes.values()) foot.dispose(), head.dispose();
  }
}
