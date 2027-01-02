/**
 * The cursor of « La Fonderie »: the tile one is on, a bright frame seen through everything, with a post down to the ground
 * when it stands high. It beats, and slides from tile to tile.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Drive } from "./drive.ts";
import { Solid } from "./solid.ts";
import { centre, UP } from "./shape.ts";
import type { Plant } from "./types.ts";

function frame(hex: number, r: number, wide: number, corners: boolean): THREE.BufferGeometry {
  const s = new Solid(), i = r - wide;
  for (const [x0, y0, x1, y1] of [[-r, -r, r, -i], [-r, i, r, r], [-r, -i, -i, i], [i, -i, r, i]]) s.quad(hex, [x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]);
  if (corners) for (const x of [-r, r]) for (const y of [-r, r]) s.box(0xffffff, x - 0.05, y - 0.05, 0, x + 0.05, y + 0.05, 0.3);
  return s.geometry();
}
export class Cursor {
  readonly group = new THREE.Group();
  private material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.95 });
  private top = new THREE.Mesh(frame(0xffe14a, 0.52, 0.1, true), this.material);
  private foot = new THREE.Mesh(frame(0xffffff, 0.42, 0.05, false), this.material);
  private post: THREE.Mesh;
  private at = new THREE.Vector3(NaN, 0, 0);
  private to = new THREE.Vector3();
  constructor() {
    const s = new Solid();
    s.box(0xffffff, -0.025, -0.025, 0, 0.025, 0.025, 1);
    this.post = new THREE.Mesh(s.geometry(), this.material);
    for (const m of [this.foot, this.post, this.top]) m.renderOrder = 5, m.frustumCulled = false, this.group.add(m);
    this.group.visible = false;
  }
  draw(p: Plant, drive: Drive | undefined, dt: number, clock: number): void {
    this.group.visible = !!drive;
    if (!drive) return;
    const ground = p.grid.level[drive.cell], [x, y, z] = centre(p, drive.cell, drive.h);
    this.to.set(x, y, drive.track ? z + 0.06 : z - UP + 0.06);
    if (this.at.x !== this.at.x) this.at.copy(this.to);
    this.at.lerp(this.to, Math.min(1, dt * 18));
    const low = centre(p, drive.cell, ground)[2] - UP + 0.04, high = this.at.z - low;
    this.top.position.copy(this.at), this.top.scale.setScalar(1 + Math.sin(clock * 6) * 0.05);
    this.foot.visible = this.post.visible = high > 0.4;
    this.foot.position.set(this.at.x, this.at.y, low), this.post.position.copy(this.foot.position), this.post.scale.set(1, 1, Math.max(0.01, high));
  }
  close(): void {
    for (const m of [this.top, this.foot, this.post]) m.geometry.dispose();
    this.material.dispose();
  }
}
