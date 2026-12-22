/// <reference lib="dom" />
/** The drops thrown up by one who wades: a few points that rise and fall back. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

const DROPS = 60, LIFE = 0.45;

export class Splash {
  readonly points: THREE.Points;
  private pos = new Float32Array(DROPS * 3).fill(-1e4);
  private vel = new Float32Array(DROPS * 3);
  private age = new Float32Array(DROPS).fill(LIFE);
  private next = 0;
  private due = 0;

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdcebf2, size: 0.05, transparent: true, opacity: 0.85, depthWrite: false }));
    this.points.frustumCulled = false;
  }

  /** Once per frame: `at` the feet, on the water; drops are born only while `wading`. */
  update(dt: number, at: THREE.Vector3, wading: boolean): void {
    this.due = wading ? this.due + dt * 70 : 0;
    for (; this.due >= 1; this.due--) {
      const i = this.next = (this.next + 1) % DROPS, a = Math.random() * Math.PI * 2;
      this.pos.set([at.x + Math.cos(a) * 0.12, at.y + 0.05, at.z + Math.sin(a) * 0.12], i * 3);
      this.vel.set([Math.cos(a) * 0.5, 0.7 + Math.random() * 0.8, Math.sin(a) * 0.5], i * 3);
      this.age[i] = 0;
    }
    for (let i = 0; i < DROPS; i++) {
      if (this.age[i] >= LIFE) continue;
      this.age[i] += dt;
      this.vel[i * 3 + 1] -= 5 * dt;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt;
      if (this.age[i] >= LIFE) this.pos[i * 3 + 1] = -1e4;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}
