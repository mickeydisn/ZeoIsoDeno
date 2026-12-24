/**
 * The straps and belts in 3D (kits/beltParts.ts): frame, legs, pulleys and band, the pieces that ride it as
 * the rules hold them (state.belts[i].line: one drawing for each, where it is), and a mechanical arm where a
 * line meets a building. A line that goes under has two mouths and nothing between them. Instanced: one drawing for each sort of part, however long the lines.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { armEnds, armsOf } from "@iso-engine/game/arms.ts";
import { beltState } from "@iso-engine/game/belts.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { BED, type BeltKind, legs, mouth, piece, type PieceShape, pulley, seam, SECTION, section, shapeOf } from "@iso-engine/generator/voxelBuilding/kits/beltParts.ts";
import { armParts, poseArm } from "./beltArm.ts";
import { kitGeometry, tintedMaterial } from "./trainMesh.ts";
import { along, type Spot, tileOf } from "@iso-engine/game/trainCurve.ts";

/** Tiles of line a second the seams run (the pace of the pieces in the rules: beltRate x GAP). */
const PACE = { strap: 0.5, belt: 2 };
const SHAPES: PieceShape[] = ["heap", "ingots", "planks", "crate"];
const MAX_PIECES = 3000, MAX_ARMS = 60;

interface Line {
  tiles: string[];
  /** For each tile: is it under something? */
  hidden: boolean[];
  kind: BeltKind;
  moving: boolean;
  way: number;
  /** The pieces as the rules held them when last looked at: the same list later = nothing moved. */
  last: unknown;
  /** The same, at the last reading of the rules (every half second): unchanged = the line is jammed. */
  read: unknown;
  /** The way of the line sampled once: x, y, z, yaw every 1/STEPS tile, from half a tile before the first. */
  path: Float32Array;
  around: THREE.Sphere;
  seen: boolean;
}
interface Arm {
  foot: THREE.Vector3;
  from: THREE.Vector3;
  to: THREE.Vector3;
  line: Line;
}

const STEPS = 8;
const UP = new THREE.Vector3(0, 1, 0);
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
const tint = new THREE.Color(), view = new THREE.Frustum(), spot = new Float32Array(4);

/** Is a piece at `pos` tiles from the start out of sight: under, or inside a mouth? */
function sunk(hidden: boolean[], pos: number): boolean {
  const i = Math.floor(pos), f = pos - i;
  return !!hidden[i] || (f > 0.75 && !!hidden[i + 1]) || (f < 0.25 && !!hidden[i - 1]);
}

/** The spot `u` tiles from the start of a line, read in its samples (into `spot`). */
function spotAt(path: Float32Array, u: number): Float32Array {
  const max = path.length / 4 - 1, f = Math.max(0, Math.min(max, u * STEPS)), i = Math.min(max - 1, f | 0), t = f - i;
  for (let k = 0; k < 3; k++) spot[k] = path[i * 4 + k] * (1 - t) + path[i * 4 + 4 + k] * t;
  spot[3] = path[i * 4 + 3];
  return spot;
}

/** One instance turned `yaw` round the upright, `big` times as large, written straight into the mesh. */
function write(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, yaw: number, big: number): void {
  const a = mesh.instanceMatrix.array as Float32Array, o = i * 16, c = Math.cos(yaw) * big, s = Math.sin(yaw) * big;
  a[o] = c, a[o + 1] = 0, a[o + 2] = -s, a[o + 3] = 0;
  a[o + 4] = 0, a[o + 5] = big, a[o + 6] = 0, a[o + 7] = 0;
  a[o + 8] = s, a[o + 9] = 0, a[o + 10] = c, a[o + 11] = 0;
  a[o + 12] = x, a[o + 13] = y, a[o + 14] = z, a[o + 15] = 1;
}

/** Sends to the card only the instances in use. */
function upload(mesh: THREE.InstancedMesh, colors: boolean): void {
  for (const [attr, size] of [[mesh.instanceMatrix, 16], [colors ? mesh.instanceColor : null, 3]] as const) {
    if (!attr) continue;
    (attr as THREE.InstancedBufferAttribute).updateRange.count = mesh.count * size;
    attr.needsUpdate = mesh.count > 0;
  }
}

export class BeltView {
  readonly group = new THREE.Group();
  private fixed: THREE.InstancedMesh[] = [];
  private pieces = new Map<PieceShape, THREE.InstancedMesh>();
  private seams = new Map<BeltKind, THREE.InstancedMesh>();
  private claws: THREE.InstancedMesh[];
  private lines: Line[] = [];
  private arms: Arm[] = [];
  /** The arms the player placed, by building id, and where each claw is drawn. */
  private placed: number[] = [];
  private shown = new Map<number, number>();
  private colors = new Map<string, Float32Array>();
  /** Pieces of each sort on the lines: the ones in the claws of the arms are written after them. */
  private onLines = new Map<PieceShape, number>();
  private stale = true;
  private grey = new Float32Array([0.85, 0.85, 0.85]);
  private sig = "";
  private due = 0;
  private time = 0;
  private seamsDue = true;

  constructor(private y: (x: number, z: number) => number) {
    for (const shape of SHAPES) this.pieces.set(shape, this.instanced(`piece-${shape}`, () => piece(shape), MAX_PIECES));
    for (const kind of ["strap", "belt"] as const) this.seams.set(kind, this.instanced(`seam-${kind}`, () => seam(kind), MAX_PIECES));
    this.claws = armParts().map(([key, draw]) => this.instanced(key, draw, MAX_ARMS * 2));
    this.group.name = "belts";
  }

  private instanced(key: string, draw: Parameters<typeof kitGeometry>[1], n: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(kitGeometry(`belt-${key}`, draw), tintedMaterial(), n);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // white everywhere: a colour never set is black, and it tints the whole instance
    for (let i = 0; i < n; i++) mesh.setColorAt(i, tint.setRGB(1, 1, 1));
    mesh.count = 0;
    mesh.name = key;
    mesh.frustumCulled = false;
    // thin parts: their own shadow would turn them black
    mesh.castShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  /** Once per frame. With a `camera`, only the lines on screen are drawn. */
  update(dt: number, s: GameState, rules: Rules, camera?: THREE.Camera): void {
    this.time += dt;
    this.due -= dt;
    if (this.due <= 0 || (s.belts?.length ?? 0) !== this.lines.length) {
      this.due = 0.5;
      this.read(s, rules);
    }
    if (camera) view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let posed = false;
    this.lines.forEach((line, i) => {
      const seen = !camera || view.intersectsSphere(line.around), now = s.belts?.[i]?.line;
      if (seen !== line.seen || (seen && now !== line.last)) this.stale = true;
      line.seen = seen;
      line.last = now;
    });
    this.arms.forEach((a, i) => {
      if (!a.line.moving || !a.line.seen) return;
      poseArm(this.claws, i, a.foot, a.from, a.to, (1 - Math.cos(this.time * 3)) / 2, 1.25);
      posed = true;
    });
    this.ride(s);
    this.run(dt);
    if (this.swing(dt, s) || posed) { for (const mesh of this.claws) upload(mesh, false); }
  }

  /** The arms the player placed, as the rules hold them: the claw follows, with its piece in it. */
  private swing(dt: number, s: GameState): boolean {
    let n = 0, moved = false;
    for (const [shape, mesh] of this.pieces) mesh.count = this.onLines.get(shape) ?? 0;
    for (const id of this.placed) {
      const p = s.placed.find((x) => x.id === id);
      if (!p) continue;
      const { back, front } = armEnds(p), a = tileOf(back), b = tileOf(front), cell = p.cells[0], i = this.arms.length + n++;
      const want = p.arm?.k ?? 0, was = this.shown.get(id);
      // the rules move by steps: the drawing glides between them
      const k = was === undefined ? want : Math.abs(want - was) < 0.002 ? want : was + (want - was) * Math.min(1, dt * 12);
      if (k === was && !p.arm?.item) continue;
      this.shown.set(id, k);
      moved = true;
      const hand = poseArm(this.claws, i, this.point(cell.x + 0.5, cell.y + 0.5, 0.1), this.point(a.x, a.z, BED), this.point(b.x, b.z, BED), k);
      if (p.arm?.item) this.put(p.arm.item, hand.x, hand.y, hand.z, Math.atan2(b.x - a.x, b.z - a.z), 1.5);
    }
    for (const mesh of this.claws) mesh.count = this.arms.length + n;
    if (moved) { for (const mesh of this.pieces.values()) upload(mesh, true); }
    return moved;
  }

  /** One piece of `item`, after the others of its sort. */
  private put(item: string, x: number, y: number, z: number, yaw: number, big: number): void {
    const mesh = this.pieces.get(shapeOf(item))!;
    if (mesh.count >= MAX_PIECES) return;
    write(mesh, mesh.count, x, y, z, yaw, big);
    // the pale matter of the drawing takes the colour of the item
    (mesh.instanceColor!.array as Float32Array).set(this.colors.get(item) ?? this.grey, mesh.count++ * 3);
  }

  private read(s: GameState, rules: Rules): void {
    if (!this.colors.size) {
      for (const it of rules.items) this.colors.set(it.id, new Float32Array(tint.set(it.color ?? "#888888").multiplyScalar(1.6).toArray()));
    }
    const arms: Arm[] = [];
    this.lines = (s.belts ?? []).map((belt, i) => {
      const state = beltState(s, rules, belt), old = this.lines[i];
      // a full line whose pieces no longer move stands still, band and arms
      const same = old?.tiles === belt.tiles;
      const stuck = !!belt.line?.length && same && old.read === belt.line;
      const path = same ? old.path : this.sample(belt.tiles);
      const line: Line = {
        tiles: belt.tiles,
        hidden: belt.tiles.map((k) => !!belt.under?.includes(k)),
        kind: s.paths[belt.tiles[0]] === "strap" ? "strap" : "belt",
        moving: !state.why && !stuck,
        way: old?.way ?? 0,
        last: same ? old.last : null,
        read: belt.line,
        path,
        around: same ? old.around : new THREE.Box3().setFromPoints(belt.tiles.map((k) => this.point(tileOf(k).x, tileOf(k).z, 0))).getBoundingSphere(new THREE.Sphere()),
        seen: same ? old.seen : true,
      };
      const arm = (p: Placed | null, k: string, takes: boolean) => {
        const one = p && this.arm(p, k, line, takes);
        if (one) arms.push(one);
      };
      arm(state.from, belt.tiles[0], true);
      for (const x of state.passed) arm(x.p, belt.tiles[x.i], false);
      for (const p of state.ends) { if (p !== state.from && !state.passed.some((x) => x.p === p)) arm(p, belt.tiles[belt.tiles.length - 1], false); }
      return line;
    });
    this.arms = arms.slice(0, MAX_ARMS);
    this.placed = armsOf(s, rules).slice(0, MAX_ARMS).map((p) => p.id);
    // the arms may have changed places: all posed again, the standing ones only here
    this.arms.forEach((a, i) => poseArm(this.claws, i, a.foot, a.from, a.to, 0, 1.25));
    this.shown.clear();
    this.stale = true;
    for (const mesh of this.claws) upload(mesh, false);
    const sig = (s.belts ?? []).map((b) => `${s.paths[b.tiles[0]]}${b.tiles.join(";")}|${b.under?.join(";") ?? ""}`).join("/");
    if (sig !== this.sig) {
      this.sig = sig;
      this.build();
    }
  }

  private point(x: number, z: number, lift: number): THREE.Vector3 {
    return new THREE.Vector3(x, this.y(x, z) + lift, z);
  }

  private arm(p: Placed, k: string, line: Line, takes: boolean): Arm | null {
    const t = tileOf(k);
    const near = p.cells.map((c) => ({ x: c.x + 0.5, z: c.y + 0.5 })).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
    if (!near) return null;
    const dx = near.x - t.x, dz = near.z - t.z, d = Math.hypot(dx, dz) || 1;
    const on = this.point(t.x, t.z, BED + 0.1), house = this.point(t.x + (dx / d) * 0.8, t.z + (dz / d) * 0.8, BED + 0.2);
    const foot = this.point(t.x + (dx / d) * 0.34, t.z + (dz / d) * 0.34, 0.06);
    return { foot, from: takes ? house : on, to: takes ? on : house, line };
  }

  /** Puts instance `i` of `mesh` at the spot of a line, `lift` over the ground. */
  private set(mesh: THREE.InstancedMesh, i: number, p: Spot, lift: number): void {
    q.setFromAxisAngle(UP, p.yaw);
    mesh.setMatrixAt(i, m.compose(at.set(p.x, this.y(p.x, p.z) + lift, p.z), q, one));
  }

  /** The way of a line, sampled with the height of the ground. */
  private sample(tiles: string[]): Float32Array {
    const out = new Float32Array((tiles.length * STEPS + 1) * 4);
    for (let i = 0; i <= tiles.length * STEPS; i++) {
      const p = along(tiles, i / STEPS - 0.5);
      out.set([p.x, this.y(p.x, p.z), p.z, p.yaw], i * 4);
    }
    return out;
  }

  /** The parts that do not move: built again when a line changes. */
  private build(): void {
    for (const mesh of this.fixed) (this.group.remove(mesh), mesh.dispose());
    this.fixed = [];
    for (const kind of ["strap", "belt"] as const) {
      const lines = this.lines.filter((l) => l.kind === kind);
      if (!lines.length) continue;
      const n = lines.reduce((sum, l) => sum + l.tiles.length, 0);
      const body = this.instanced(`section-${kind}`, () => section(kind), n * 4);
      const feet = this.instanced(`legs-${kind}`, () => legs(kind), n);
      const ends = this.instanced(`pulley-${kind}`, () => pulley(kind), lines.length * 2);
      const ins = this.instanced(`mouth-in-${kind}`, () => mouth(kind, "in"), n);
      const outs = this.instanced(`mouth-out-${kind}`, () => mouth(kind, "out"), n);
      for (const { tiles, hidden } of lines) {
        for (let i = 0; i < tiles.length; i++) {
          if (hidden[i]) continue;
          if (hidden[i + 1]) this.set(ins, ins.count++, along(tiles, i), 0);
          if (hidden[i - 1]) {
            const p = along(tiles, i);
            this.set(outs, outs.count++, { ...p, yaw: p.yaw + Math.PI }, 0);
          }
          for (let u = -0.5 + SECTION / 2; u < 0.5; u += SECTION) this.set(body, body.count++, along(tiles, i + u), 0);
          this.set(feet, feet.count++, along(tiles, i), 0);
        }
        for (const u of [-0.5, tiles.length - 0.5]) this.set(ends, ends.count++, along(tiles, u), 0);
      }
      this.fixed.push(body, feet, ends, ins, outs);
    }
  }

  /** The pieces where the rules have them: written again only when a line on screen moved. */
  private ride(s: GameState): void {
    if (!this.stale) return;
    this.stale = false;
    for (const mesh of this.pieces.values()) mesh.count = 0;
    this.lines.forEach((line, i) => {
      if (!line.seen) return;
      for (const [item, pos] of s.belts?.[i]?.line ?? []) {
        if (sunk(line.hidden, pos)) continue;
        const p = spotAt(line.path, pos);
        this.put(item, p[0], p[1] + BED, p[2], p[3], 1.2);
      }
    });
    for (const [shape, mesh] of this.pieces) {
      this.onLines.set(shape, mesh.count);
      upload(mesh, true);
    }
    this.shown.clear(); // the pieces in the claws are written again after them
    this.seamsDue = true;
  }

  /** The seams of the bands that run. */
  private run(dt: number): void {
    if (!this.seamsDue && !this.lines.some((l) => l.moving && l.seen)) return;
    this.seamsDue = false;
    for (const mesh of this.seams.values()) mesh.count = 0;
    for (const line of this.lines) {
      if (line.moving) line.way += dt * PACE[line.kind];
      if (!line.seen) continue;
      const seams = this.seams.get(line.kind)!;
      for (let k = line.way % 0.5; k < line.tiles.length && seams.count < MAX_PIECES; k += 0.5) {
        if (sunk(line.hidden, k)) continue;
        const p = spotAt(line.path, k);
        write(seams, seams.count++, p[0], p[1] + 0.003, p[2], p[3], 1);
      }
    }
    for (const mesh of this.seams.values()) upload(mesh, false);
  }
}
