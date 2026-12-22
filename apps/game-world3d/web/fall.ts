/// <reference lib="dom" />
/**
 * What falls from the sky with the season: leaves in autumn, snow in winter.
 * Points in a box that follows the view; each one falls, sways, and comes back
 * to the top when it reaches the ground. Cheap: 600 points, moved on the CPU.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { FALL } from "../../../libs/3d-web/look/season.ts";

const COUNT = 600;
/** Half-side of the box round the view, and its height. */
const REACH = 26, HEIGHT = 22;
const LEAVES = [0xc8561e, 0xd98a2b, 0xa83c1a, 0xe0b040];

export class Fall {
  readonly points: THREE.Points;
  private pos = new Float32Array(COUNT * 3);
  private col = new Float32Array(COUNT * 3);
  /** Per point: its own phase and speed. */
  private seed = new Float32Array(COUNT * 2);
  private kind: string = "";
  private last = 0;

  constructor() {
    const g = new THREE.BufferGeometry();
    for (let i = 0; i < COUNT; i++) {
      this.pos.set([(Math.random() - 0.5) * 2 * REACH, Math.random() * HEIGHT, (Math.random() - 0.5) * 2 * REACH], i * 3);
      this.seed[i * 2] = Math.random() * 6.28;
      this.seed[i * 2 + 1] = 0.6 + Math.random() * 0.8;
    }
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.PointsMaterial({ size: 0.15, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  /** `target` is the middle of the view; `player` where the person stands (the box follows them), or null. */
  update(target: THREE.Vector3, distance: number, now: number, player: THREE.Vector3 | null): void {
    const amount = FALL.kind === "none" ? 0 : FALL.amount;
    // from far the particles would be dust: only near views
    this.points.visible = amount > 0.02 && distance < 120;
    if (!this.points.visible) return;
    const dt = Math.min(0.1, this.last ? now - this.last : 0);
    this.last = now;
    const c = player ?? target, mat = this.points.material as THREE.PointsMaterial;
    if (this.kind !== FALL.kind) {
      this.kind = FALL.kind;
      mat.size = FALL.kind === "snow" ? 0.16 : 0.3;
      const col = new THREE.Color();
      for (let i = 0; i < COUNT; i++) {
        col.set(FALL.kind === "snow" ? 0xf4f8ff : LEAVES[i % LEAVES.length]);
        this.col.set([col.r, col.g, col.b], i * 3);
      }
      (this.points.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
    }
    this.points.geometry.setDrawRange(0, Math.floor(COUNT * amount));
    const fallSpeed = FALL.kind === "snow" ? 1.6 : 1.1, sway = FALL.kind === "snow" ? 0.5 : 1.4;
    const gy = c.y - 0.2; // the ground under the view
    for (let i = 0; i < COUNT; i++) {
      const p = i * 3, s = this.seed[i * 2], v = this.seed[i * 2 + 1];
      this.pos[p + 1] -= fallSpeed * v * dt;
      this.pos[p] += Math.sin(now * 0.9 + s) * sway * dt;
      this.pos[p + 2] += Math.cos(now * 0.7 + s * 1.7) * sway * dt;
      // the box follows the view: a point that left it comes back on the other side
      const wrap = (v0: number, mid: number) => ((((v0 - mid + REACH) % (2 * REACH)) + 2 * REACH) % (2 * REACH)) - REACH + mid;
      this.pos[p] = wrap(this.pos[p], c.x);
      this.pos[p + 2] = wrap(this.pos[p + 2], c.z);
      if (this.pos[p + 1] < gy) this.pos[p + 1] = gy + HEIGHT;
      else if (this.pos[p + 1] > gy + HEIGHT + 2) this.pos[p + 1] = gy + Math.random() * HEIGHT;
    }
    (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }
}
