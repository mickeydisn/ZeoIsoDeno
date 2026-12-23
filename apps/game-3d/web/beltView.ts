/**
 * The straps and belts in 3D (kits/beltParts.ts): frame, legs, pulleys and band, the pieces that ride it as
 * the rules hold them (state.belts[i].line: one drawing for each, where it is), and a mechanical arm where a
 * line meets a building. Instanced: one drawing for each sort of part, however long the lines.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { armEnds, armsOf } from "@iso-engine/game/arms.ts";
import { beltState } from "@iso-engine/game/belts.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { BED, type BeltKind, legs, piece, type PieceShape, pulley, seam, SECTION, section, shapeOf } from "@iso-engine/generator/voxelBuilding/kits/beltParts.ts";
import { armParts, poseArm } from "./beltArm.ts";
import { kitGeometry, trainMaterial } from "./trainMesh.ts";
import { along, type Spot, tileOf } from "./trainCurve.ts";

/** Tiles of line a second the seams run (the pace of the pieces in the rules: beltRate x GAP). */
const PACE = { strap: 0.5, belt: 2 };
const SHAPES: PieceShape[] = ["heap", "ingots", "planks", "crate"];
const MAX_PIECES = 3000, MAX_ARMS = 60;

interface Line {
  tiles: string[];
  kind: BeltKind;
  moving: boolean;
  way: number;
  last: string;
}
interface Arm {
  foot: THREE.Vector3;
  from: THREE.Vector3;
  to: THREE.Vector3;
  line: Line;
}

const UP = new THREE.Vector3(0, 1, 0);
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), size = new THREE.Vector3(), tint = new THREE.Color();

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
  private colors = new Map<string, string>();
  private sig = "";
  private due = 0;
  private time = 0;

  constructor(private y: (x: number, z: number) => number) {
    for (const shape of SHAPES) this.pieces.set(shape, this.instanced(`piece-${shape}`, () => piece(shape), MAX_PIECES));
    for (const kind of ["strap", "belt"] as const) this.seams.set(kind, this.instanced(`seam-${kind}`, () => seam(kind), MAX_PIECES));
    this.claws = armParts().map(([key, draw]) => this.instanced(key, draw, MAX_ARMS * 2));
    this.group.name = "belts";
  }

  private instanced(key: string, draw: Parameters<typeof kitGeometry>[1], n: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(kitGeometry(`belt-${key}`, draw), trainMaterial(), n);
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

  update(dt: number, s: GameState, rules: Rules): void {
    this.time += dt;
    this.due -= dt;
    if (this.due <= 0 || (s.belts?.length ?? 0) !== this.lines.length) {
      this.due = 0.5;
      this.read(s, rules);
    }
    this.ride(dt, s);
    this.arms.forEach((a, i) => poseArm(this.claws, i, a.foot, a.from, a.to, a.line.moving ? (1 - Math.cos(this.time * 3)) / 2 : 0, 1.25));
    const count = this.arms.length + this.swing(dt, s);
    for (const mesh of this.claws) (mesh.count = count, mesh.instanceMatrix.needsUpdate = true);
  }

  /** The arms the player placed, as the rules hold them: the claw follows, with its piece in it. */
  private swing(dt: number, s: GameState): number {
    let n = 0;
    for (const id of this.placed) {
      const p = s.placed.find((q) => q.id === id);
      if (!p) continue;
      const { back, front } = armEnds(p), a = tileOf(back), b = tileOf(front), cell = p.cells[0];
      const want = p.arm?.k ?? 0, was = this.shown.get(id) ?? want;
      // the rules move by steps: the drawing glides between them
      const k = was + (want - was) * Math.min(1, dt * 12);
      this.shown.set(id, k);
      const hand = poseArm(this.claws, this.arms.length + n++, this.point(cell.x + 0.5, cell.y + 0.5, 0.1), this.point(a.x, a.z, BED), this.point(b.x, b.z, BED), k);
      if (p.arm?.item) this.put(p.arm.item, hand, Math.atan2(b.x - a.x, b.z - a.z), 1.5);
    }
    for (const mesh of this.pieces.values()) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return n;
  }

  /** One piece of `item`, at `where`. */
  private put(item: string, where: THREE.Vector3, yaw: number, big: number): void {
    const mesh = this.pieces.get(shapeOf(item))!;
    if (mesh.count >= MAX_PIECES) return;
    q.setFromAxisAngle(UP, yaw);
    mesh.setMatrixAt(mesh.count, m.compose(where, q, size.setScalar(big)));
    // the pale matter of the drawing takes the colour of the item
    mesh.setColorAt(mesh.count++, tint.set(this.colors.get(item) ?? "#888888").multiplyScalar(1.6));
  }

  private read(s: GameState, rules: Rules): void {
    if (!this.colors.size) for (const it of rules.items) this.colors.set(it.id, it.color ?? "#888888");
    const arms: Arm[] = [];
    this.lines = (s.belts ?? []).map((belt, i) => {
      const state = beltState(s, rules, belt), old = this.lines[i];
      // a full line whose pieces no longer move stands still, band and arms
      const now = JSON.stringify(belt.line ?? []);
      const stuck = !!belt.line?.length && old?.last === now;
      const line: Line = { tiles: belt.tiles, kind: s.paths[belt.tiles[0]] === "strap" ? "strap" : "belt", moving: !state.why && !stuck, way: old?.way ?? 0, last: now };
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
    const sig = (s.belts ?? []).map((b) => `${s.paths[b.tiles[0]]}${b.tiles.join(";")}`).join("/");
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
      for (const { tiles } of lines) {
        for (let i = 0; i < tiles.length; i++) {
          for (let u = -0.5 + SECTION / 2; u < 0.5; u += SECTION) this.set(body, body.count++, along(tiles, i + u), 0);
          this.set(feet, feet.count++, along(tiles, i), 0);
        }
        for (const u of [-0.5, tiles.length - 0.5]) this.set(ends, ends.count++, along(tiles, u), 0);
      }
      this.fixed.push(body, feet, ends);
    }
  }

  /** The pieces where the rules have them, and the seams of the bands that run. */
  private ride(dt: number, s: GameState): void {
    for (const mesh of [...this.pieces.values(), ...this.seams.values()]) mesh.count = 0;
    this.lines.forEach((line, i) => {
      if (line.moving) line.way += dt * PACE[line.kind];
      const seams = this.seams.get(line.kind)!;
      for (let k = line.way % 0.5; k < line.tiles.length && seams.count < MAX_PIECES; k += 0.5) this.set(seams, seams.count++, along(line.tiles, k - 0.5), 0.003);
      for (const [item, pos] of s.belts?.[i]?.line ?? []) {
        const p = along(line.tiles, pos - 0.5);
        this.put(item, at.set(p.x, this.y(p.x, p.z) + BED, p.z).clone(), p.yaw, 1.2);
      }
    });
    for (const mesh of [...this.pieces.values(), ...this.seams.values()]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
