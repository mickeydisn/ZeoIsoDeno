/// <reference lib="dom" />
/**
 * The unrevealed land under soft clouds: one instanced mesh of puffs on a grid
 * round the point looked at. `revealed(x, y)` (tiles) is asked on the grid only;
 * a place just revealed shrinks its cloud away instead of losing it at once.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export type Revealed = (x: number, y: number) => boolean;

/** Tiles between two puffs, puffs per side of the grid, seconds for a cloud to open. */
const STEP = 8, SIDE = 40, OPEN = 1.5;

/** A number from a place, the same each time. */
const hash = (x: number, y: number) => ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) / 0x100000000;

export class FogOfWar {
  readonly mesh: THREE.InstancedMesh;
  private revealed: Revealed | null = null;
  /** How much cloud is left on each revealed place, 1 to 0 (opening). */
  private opening = new Map<string, number>();
  /** Places seen under cloud: only those open with the transition. */
  private covered = new Set<string>();
  private key = "";
  private last = 0;
  private m = new THREE.Matrix4();

  constructor() {
    const material = new THREE.MeshLambertMaterial({ color: 0xdfe6ee, emissive: 0x39424e, transparent: true, opacity: 0.94 });
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(STEP * 0.85, 10, 6), material, SIDE * SIDE);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  /** Null: no fog of war. */
  set(revealed: Revealed | null): void {
    this.revealed = revealed;
    this.key = "";
  }

  /** Once per frame: `at` the point looked at, `height` the ground there, `now` in seconds. */
  update(at: THREE.Vector3, height: number, dist: number, now: number): void {
    const dt = Math.min(0.1, now - this.last);
    this.last = now;
    this.mesh.visible = !!this.revealed;
    if (!this.revealed) return;
    // from high above, the puffs are wider and farther apart (powers of 2, so they do not crawl)
    const wide = 2 ** Math.max(0, Math.ceil(Math.log2(dist / 120))), step = STEP * wide;
    const cx = Math.round(at.x / step), cz = Math.round(at.z / step);
    // the rules may reveal at any time: looked at again twice a second, and while a cloud opens
    const key = `${cx},${cz},${step},${Math.floor(now * 2)}`;
    if (key === this.key && !this.opening.size) return;
    this.key = key;
    let n = 0;
    for (let j = -SIDE / 2; j < SIDE / 2; j++) {
      for (let i = -SIDE / 2; i < SIDE / 2; i++) {
        const gx = cx + i, gz = cz + j, x = gx * step, z = gz * step, id = `${x},${z}`;
        let size = 1;
        if (this.revealed(x, z)) {
          if (!this.covered.has(id)) continue;
          size = (this.opening.get(id) ?? 1) - dt / OPEN;
          if (size <= 0) {
            this.opening.delete(id);
            this.covered.delete(id);
            continue;
          }
          this.opening.set(id, size);
        } else this.covered.add(id);
        const h = hash(gx, gz), s = size * wide * (0.95 + 0.4 * h);
        this.m.makeScale(s, s * 0.45, s).setPosition(x + (h - 0.5) * 3, height + 3 + h * 2 + (1 - size) * 4, z + (hash(gz, gx) - 0.5) * 3);
        this.mesh.setMatrixAt(n++, this.m);
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
