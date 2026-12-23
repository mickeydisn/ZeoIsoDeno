/**
 * The straps and belts in 3D: a worn frame on legs with rollers, two lanes of objects riding on it, and a
 * mechanical arm where it meets a building. Three instanced drawings in all (boxes, rounds, objects).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { beltState } from "@iso-engine/game/belts.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { along, tileOf } from "./trainCurve.ts";

/** The top of the belt over the ground: about half a person. */
const TOP = 0.3;
/** Tiles a second, and the look: steam strap of wood and leather, electric belt of dark iron. */
const LOOKS = {
  strap: { speed: 0.6, bed: 0x5a4030, frame: 0x6b4a2e, trim: 0x8a6a3a },
  belt: { speed: 1.6, bed: 0x232326, frame: 0x3a3d42, trim: 0x9a7a32 },
};
const IRON = 0x34363a, RUST = 0x6e4a34, STEEL = 0x74767a;
/** Objects a lane can show in a tile. */
const PER_TILE = 2, MAX_ITEMS = 3000, MAX_ARM_PARTS = 600;

interface Line {
  tiles: string[];
  look: (typeof LOOKS)["belt"];
  running: boolean;
  item: string | null;
  way: number;
}
interface Arm {
  /** The foot of the arm, where it takes and where it puts. */
  foot: THREE.Vector3;
  from: THREE.Vector3;
  to: THREE.Vector3;
  line: Line;
}

const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), dir = new THREE.Vector3(), mid = new THREE.Vector3(), size = new THREE.Vector3(), tint = new THREE.Color();

/** Puts instance `i` as a box stretched from `a` to `b`. */
function stretch(mesh: THREE.InstancedMesh, i: number, a: THREE.Vector3, b: THREE.Vector3, h: number, w: number, color: number): void {
  dir.subVectors(b, a);
  const len = dir.length();
  q.setFromUnitVectors(X, dir.normalize());
  mesh.setMatrixAt(i, m.compose(mid.addVectors(a, b).multiplyScalar(0.5), q, size.set(len, h, w)));
  mesh.setColorAt(i, tint.setHex(color));
}

export class BeltView {
  readonly group = new THREE.Group();
  private box = new THREE.BoxGeometry(1, 1, 1);
  private round = new THREE.CylinderGeometry(0.5, 0.5, 1, 9);
  private chunk = new THREE.IcosahedronGeometry(0.085, 0);
  private paint = new THREE.MeshLambertMaterial({ color: 0xffffff });
  private frame: THREE.InstancedMesh[] = [];
  private items: THREE.InstancedMesh;
  private parts: THREE.InstancedMesh;
  private lines: Line[] = [];
  private arms: Arm[] = [];
  private sig = "";
  private due = 0;
  private time = 0;
  private colors = new Map<string, string>();

  constructor(private y: (x: number, z: number) => number) {
    const moving = (geo: THREE.BufferGeometry, n: number) => {
      const mesh = new THREE.InstancedMesh(geo, this.paint, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, tint.setHex(IRON));
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };
    this.items = moving(this.chunk, MAX_ITEMS);
    this.parts = moving(this.box, MAX_ARM_PARTS);
    this.group.name = "belts";
  }

  update(dt: number, s: GameState, rules: Rules): void {
    this.time += dt;
    this.due -= dt;
    if (this.due <= 0) {
      this.due = 0.5;
      this.read(s, rules);
    }
    this.ride(dt);
    this.work();
  }

  private read(s: GameState, rules: Rules): void {
    if (!this.colors.size) for (const it of rules.items) this.colors.set(it.id, it.color ?? "#888888");
    const arms: Arm[] = [];
    this.lines = (s.belts ?? []).map((belt, i) => {
      const state = beltState(s, rules, belt);
      const look = s.paths[belt.tiles[0]] === "strap" ? LOOKS.strap : LOOKS.belt;
      const old = this.lines[i];
      const line: Line = { tiles: belt.tiles, look, running: !state.why, item: belt.item ?? null, way: old?.way ?? 0 };
      const end = (p: Placed | null, k: string, takes: boolean) => {
        const at = p && this.arm(p, k, line, takes);
        if (at) arms.push(at);
      };
      end(state.from, belt.tiles[0], true);
      // the end of the line, or the workshop it passes beside
      const near = (k: string) => !!state.to?.cells.some((c) => Math.max(Math.abs(c.x + 0.5 - tileOf(k).x), Math.abs(c.y + 0.5 - tileOf(k).z)) <= 1);
      end(state.to, [...belt.tiles].reverse().find(near) ?? belt.tiles[belt.tiles.length - 1], false);
      return line;
    });
    this.arms = arms.slice(0, MAX_ARM_PARTS / 6);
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
    // beside the belt, on the side of the building
    const belt = this.point(t.x, t.z, TOP + 0.08), house = this.point(t.x + (dx / d) * 0.8, t.z + (dz / d) * 0.8, TOP + 0.25);
    const foot = this.point(t.x + (dx / d) * 0.42, t.z + (dz / d) * 0.42, 0);
    return { foot, from: takes ? house : belt, to: takes ? belt : house, line };
  }

  /** The parts that do not move: built again when a line changes. */
  private build(): void {
    for (const mesh of this.frame) (this.group.remove(mesh), mesh.dispose());
    const boxes: [THREE.Vector3, THREE.Vector3, number, number, number][] = [], rolls: [THREE.Vector3, number, number][] = [];
    for (const line of this.lines) {
      const { look, tiles } = line;
      for (let i = 0; i < tiles.length; i++) {
        const from = i === 0 ? -0.25 : -0.5, to = i === tiles.length - 1 ? 0.25 : 0.5;
        for (let u = from; u < to - 0.01; u += 0.25) {
          const a = along(tiles, i + u), b = along(tiles, i + u + 0.25);
          const at = (p: typeof a, side: number, lift: number) => this.point(p.x + Math.cos(p.yaw) * side, p.z - Math.sin(p.yaw) * side, lift);
          boxes.push([at(a, 0, TOP - 0.03), at(b, 0, TOP - 0.03), 0.04, 0.42, look.bed]);
          for (const side of [-0.25, 0.25]) {
            boxes.push([at(a, side, TOP - 0.02), at(b, side, TOP - 0.02), 0.09, 0.055, look.frame]);
            boxes.push([at(a, side * 1.1, TOP + 0.005), at(a, side * 1.1, TOP + 0.04), 0.03, 0.03, RUST]);
          }
          rolls.push([at(a, 0, TOP - 0.085), a.yaw, look === LOOKS.strap ? 0x7a5a36 : STEEL]);
        }
        const c = along(tiles, i);
        for (const side of [-0.22, 0.22]) {
          const x = c.x + Math.cos(c.yaw) * side, z = c.z - Math.sin(c.yaw) * side;
          boxes.push([this.point(x, z, 0), this.point(x, z, TOP - 0.05), 0.07, 0.07, look.frame]);
          boxes.push([this.point(x, z, 0), this.point(x, z, 0.035), 0.13, 0.13, IRON]);
        }
        boxes.push([this.point(c.x - Math.cos(c.yaw) * 0.22, c.z + Math.sin(c.yaw) * 0.22, 0.11), this.point(c.x + Math.cos(c.yaw) * 0.22, c.z - Math.sin(c.yaw) * 0.22, 0.11), 0.035, 0.035, look.trim]);
      }
    }
    const body = new THREE.InstancedMesh(this.box, this.paint, Math.max(1, boxes.length));
    boxes.forEach(([a, b, h, w, color], i) => stretch(body, i, a, b, h, w, color));
    body.count = boxes.length;
    const rollers = new THREE.InstancedMesh(this.round, this.paint, Math.max(1, rolls.length));
    const lie = new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), turn = new THREE.Quaternion();
    rolls.forEach(([p, yaw, color], i) => {
      // across the belt
      q.setFromAxisAngle(UP, yaw + Math.PI / 2).multiply(turn.copy(lie));
      rollers.setMatrixAt(i, m.compose(p, q, size.set(0.1, 0.58, 0.1)));
      rollers.setColorAt(i, tint.setHex(color));
    });
    rollers.count = rolls.length;
    this.frame = [body, rollers];
    for (const mesh of this.frame) (mesh.frustumCulled = false, mesh.castShadow = true, this.group.add(mesh));
  }

  /** The objects on the two lanes: they ride while the line runs, and stay where they are when it stops. */
  private ride(dt: number): void {
    let n = 0;
    for (const line of this.lines) {
      if (line.running) line.way += dt * line.look.speed;
      if (!line.item) continue;
      const color = this.colors.get(line.item) ?? "#888888", last = line.tiles.length - 1;
      for (let lane = 0; lane < 2; lane++) {
        for (let k = (line.way + lane * 0.25) % (1 / PER_TILE); k <= last && n < MAX_ITEMS; k += 1 / PER_TILE) {
          const p = along(line.tiles, k), side = lane ? 0.11 : -0.11;
          const at = this.point(p.x + Math.cos(p.yaw) * side, p.z - Math.sin(p.yaw) * side, TOP + 0.05);
          q.setFromAxisAngle(UP, p.yaw);
          this.items.setMatrixAt(n, m.compose(at, q, size.set(1, 0.8, 1)));
          this.items.setColorAt(n++, tint.set(color));
        }
      }
    }
    this.items.count = n;
    this.items.instanceMatrix.needsUpdate = true;
    if (this.items.instanceColor) this.items.instanceColor.needsUpdate = true;
  }

  /** The arms swing from where they take to where they put, and back. */
  private work(): void {
    let n = 0;
    const part = (a: THREE.Vector3, b: THREE.Vector3, w: number, color: number) => stretch(this.parts, n++, a, b, w, w, color);
    for (const { foot, from, to, line } of this.arms) {
      const k = line.running ? (1 - Math.cos(this.time * 3)) / 2 : 0;
      const hand = from.clone().lerp(to, k).setY(from.y + (to.y - from.y) * k + Math.sin(k * Math.PI) * 0.25);
      const shoulder = foot.clone().setY(foot.y + 0.48);
      const elbow = shoulder.clone().add(hand).multiplyScalar(0.5);
      elbow.y += 0.28;
      part(foot, foot.clone().setY(foot.y + 0.1), 0.3, IRON);
      part(foot, shoulder, 0.13, line.look.frame);
      part(shoulder, elbow, 0.09, line.look.trim);
      part(elbow, hand, 0.065, STEEL);
      part(hand, hand.clone().setY(hand.y - 0.09), 0.11, IRON);
      part(shoulder.clone().setY(shoulder.y - 0.05), shoulder.clone().setY(shoulder.y + 0.07), 0.17, RUST);
    }
    this.parts.count = n;
    this.parts.instanceMatrix.needsUpdate = true;
    if (this.parts.instanceColor) this.parts.instanceColor.needsUpdate = true;
  }
}
