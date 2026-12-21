/// <reference lib="dom" />
/**
 * What happens to the plants on screen, without drawing the map again. A plant is a few copies
 * (instances) of a chunk's mesh; here we only rewrite those copies' matrices:
 *   - shake: the plant sways when it is hit;
 *   - hide: it shrinks away when it is taken, and stays at zero size (the chunk skips it if it draws again);
 *   - grow: it grows back when it regrows;
 *   - lower: trees between the camera and the player (or the aimed plant) sink, so they hide nothing.
 * Each touched copy has a record with its original matrix; the record goes when the copy is back to normal.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { ChunkWorld, PlantInstance } from "../chunks.ts";

/** Height factor of a lowered tree. */
export const LOWERED = 0.18;
const SHAKE_SECONDS = 0.4;

interface Rec {
  mesh: THREE.InstancedMesh;
  i: number;
  /** The matrix before any effect. */
  orig: Float32Array;
  /** Size now and wanted (1 = whole, 0 = gone), height factor now and wanted. */
  size: number;
  sizeTo: number;
  low: number;
  lowTo: number;
  shake: number;
  /** Seconds a shake is still running; its phase. */
  shakeLeft: number;
  /** A change was asked and not written yet. */
  dirty: boolean;
}

export class PlantFx {
  private recs = new Map<THREE.InstancedMesh, Map<number, Rec>>();
  private m = new THREE.Matrix4();
  private r = new THREE.Matrix4();
  private q = new THREE.Matrix4();
  private touched = new Set<THREE.InstancedMesh>();

  constructor(private world: ChunkWorld) {}

  private rec(p: PlantInstance): Rec {
    let byIndex = this.recs.get(p.mesh);
    if (!byIndex) this.recs.set(p.mesh, byIndex = new Map());
    let r = byIndex.get(p.i);
    if (!r) {
      const orig = new Float32Array(16);
      orig.set((p.mesh.instanceMatrix.array as Float32Array).subarray(p.i * 16, p.i * 16 + 16));
      byIndex.set(p.i, r = { mesh: p.mesh, i: p.i, orig, size: 1, sizeTo: 1, low: 1, lowTo: 1, shake: 0, shakeLeft: 0, dirty: true });
    }
    return r;
  }

  /** The plant of tile (x, y) sways. */
  shake(x: number, y: number): void {
    for (const p of this.world.tileInstances(x, y)) {
      const r = this.rec(p);
      r.shakeLeft = SHAKE_SECONDS;
      r.shake = Math.random() * 6;
    }
  }

  /** The plant of tile (x, y) is taken: it shrinks away (at once when `now`) and is not drawn again. */
  hide(x: number, y: number, now = false): void {
    this.world.hideTiles([{ x, y }]);
    for (const p of this.world.tileInstances(x, y)) {
      const r = this.rec(p);
      r.sizeTo = 0;
      if (now) {
        r.size = 0;
        r.dirty = true;
      }
    }
  }

  /** The plant of tile (x, y) is back: it grows again, or its chunk draws it again if it was not on screen. */
  grow(x: number, y: number): void {
    const found = this.world.tileInstances(x, y);
    const recs = found.filter((p) => this.recs.get(p.mesh)?.has(p.i));
    this.world.taken.delete(this.world.tileKeyOf(x, y));
    if (!recs.length) {
      this.world.showTiles([{ x, y }]); // not drawn now: the chunk draws it
      return;
    }
    for (const p of recs) this.rec(p).sizeTo = 1;
  }

  /** The trees of these copies sink; the ones sunk before and not in the list rise again. */
  lower(list: PlantInstance[]): void {
    const want = new Map<THREE.InstancedMesh, Set<number>>();
    for (const p of list) {
      if (!p.mesh.userData.tree) continue;
      let s = want.get(p.mesh);
      if (!s) want.set(p.mesh, s = new Set());
      s.add(p.i);
    }
    for (const [mesh, byIndex] of this.recs) for (const r of byIndex.values()) if (!want.get(mesh)?.has(r.i)) r.lowTo = 1;
    for (const p of list) if (p.mesh.userData.tree) this.rec(p).lowTo = LOWERED;
  }

  /** Is there anything to move? (the page skips the lookups when not) */
  get busy(): boolean {
    return this.recs.size > 0;
  }

  /** Moves the effects on by `dt` seconds and rewrites the matrices that changed. */
  update(dt: number): void {
    if (!this.recs.size) return;
    this.touched.clear();
    for (const [mesh, byIndex] of this.recs) {
      if (!this.world.alive(mesh)) {
        this.recs.delete(mesh); // its chunk drew its plants again: the records are about copies that are gone
        continue;
      }
      for (const [i, r] of byIndex) {
        const size = approach(r.size, r.sizeTo, dt * (r.sizeTo < r.size ? 7 : 1.6));
        const low = approach(r.low, r.lowTo, dt * 5);
        const moving = size !== r.size || low !== r.low || r.shakeLeft > 0 || r.dirty;
        r.size = size;
        r.low = low;
        r.dirty = false;
        if (!moving) {
          // at rest: normal again, record dropped (a plant that is gone keeps its record: zero size)
          if (size === 1 && low === 1) byIndex.delete(i);
          continue;
        }
        r.shakeLeft = Math.max(0, r.shakeLeft - dt);
        this.write(r);
        this.touched.add(mesh);
      }
      if (!byIndex.size) this.recs.delete(mesh);
    }
    for (const mesh of this.touched) mesh.instanceMatrix.needsUpdate = true;
  }

  /** The copy's matrix: the original, resized, lowered, swayed. */
  private write(r: Rec): void {
    const m = this.m.fromArray(r.orig);
    const e = m.elements;
    const k = r.size;
    for (let c = 0; c < 3; c++) {
      const f = c === 1 ? k * r.low : k;
      e[c * 4] *= f;
      e[c * 4 + 1] *= f;
      e[c * 4 + 2] *= f;
    }
    if (r.shakeLeft > 0) {
      // a sway that dies out: more or less 0.14 radians (8 degrees) at first
      const t = r.shakeLeft / SHAKE_SECONDS, a = Math.sin((SHAKE_SECONDS - r.shakeLeft) * 38 + r.shake) * 0.14 * t;
      this.q.makeRotationZ(a);
      this.r.makeRotationX(a * 0.7);
      m.premultiply(this.q.multiply(this.r));
      // the foot stays where it was
      e[12] = r.orig[12];
      e[13] = r.orig[13];
      e[14] = r.orig[14];
    }
    (r.mesh.instanceMatrix.array as Float32Array).set(e, r.i * 16);
  }
}

function approach(v: number, to: number, step: number): number {
  return v < to ? Math.min(to, v + step) : Math.max(to, v - step);
}
