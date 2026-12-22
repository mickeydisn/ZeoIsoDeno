/**
 * What a vehicle leaves behind: the foam of a boat's wake and the smoke of a funnel. Everything is
 * worked out from the clock, nothing is kept from a frame to the next.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { pathLength, type Point, pointAt } from "./path.ts";

const FOAM = 1200, PUFFS = 200;

const soft = (geometry: THREE.BufferGeometry, color: number, opacity: number, count: number): THREE.InstancedMesh => {
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ color, transparent: true, opacity, depthWrite: false }), count);
  mesh.count = 0;
  mesh.frustumCulled = false;
  return mesh;
};

export class MoverFx {
  readonly group = new THREE.Group();
  private foam = soft(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2), 0xdbe6e4, 0.2, FOAM);
  private puffs = soft(new THREE.IcosahedronGeometry(1, 1), 0x8d8780, 0.35, PUFFS);
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private at = new THREE.Vector3();
  private size = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.group.add(this.foam, this.puffs);
  }

  clear(): void {
    this.foam.count = this.puffs.count = 0;
  }

  /** The foam behind a boat at `t` of its way: two arms that open and fade out, and a churn astern. */
  wake(points: Point[], t: number, length: number, beam: number, time: number): void {
    const all = pathLength(points);
    if (!all) return;
    for (let i = 0; i < 18; i++) {
      const k = (i + (time * 3.2) % 1) / 18, back = length * 0.4 + k * (1.2 + length * 0.7);
      const share = t - back / all;
      if (share <= 0) break;
      const p = pointAt(points, share), sx = Math.sin(p.yaw), sz = Math.cos(p.yaw), open = beam * 0.45 + k * 0.55, r = 0.045 * (1 - k * 0.6) + 0.012;
      for (const s of [-1, 1]) this.disc(this.foam, p.x + s * sx * open, p.y + 0.025, p.z + s * sz * open, r * 3.4, r, r * 0.8, p.yaw - s * 0.3);
      if (i < 9) this.disc(this.foam, p.x + sx * Math.sin(i * 7) * 0.08, p.y + 0.02, p.z + sz * Math.sin(i * 5) * 0.08, r * 1.6, r, beam * 0.22 * (1 - k), p.yaw);
    }
  }

  /** The smoke of a funnel whose mouth is at (x, y, z); it trails back along -(dx, dz) when under way. */
  smoke(x: number, y: number, z: number, dx: number, dz: number, size: number, time: number, seed: number): void {
    for (let i = 0; i < 9; i++) {
      const age = (time * 0.45 + i / 9 + seed * 0.37) % 1, r = size * (0.25 + age * 0.9) * (age > 0.75 ? (1 - age) * 4 : 1);
      const drift = age * age * 0.5, trail = age * 1.6;
      this.disc(this.puffs, x - dx * trail + drift, y + age * 1.1, z - dz * trail + Math.sin(i * 4 + time) * 0.07 * age, r, r * 0.85, r, i);
    }
  }

  done(): void {
    this.foam.instanceMatrix.needsUpdate = this.puffs.instanceMatrix.needsUpdate = true;
  }

  private disc(mesh: THREE.InstancedMesh, x: number, y: number, z: number, sx: number, sy: number, sz: number, turn: number): void {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    this.q.setFromAxisAngle(this.up, turn);
    mesh.setMatrixAt(mesh.count++, this.m.compose(this.at.set(x, y, z), this.q, this.size.set(sx, sy, sz)));
  }
}
