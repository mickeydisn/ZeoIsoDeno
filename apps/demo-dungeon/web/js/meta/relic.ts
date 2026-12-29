/** The relic hidden in each place: where it lies, how near one is, and its drawing. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/dungeonScene.ts";
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { FAR, fieldTo, middle, roomAbout } from "../beasts/field.ts";
import type { Grid } from "../walk.ts";

/** Tiles from which it is taken, and from which one feels it. */
const TAKE = 0.9, FELT = 14;
export interface Spot { x: number; y: number; z: number }

/** A nook one can walk to, far from the start: against walls, never on the way of all. Null: no room for it. */
export function relicSpot(grid: Grid, start: { x: number; y: number }, seed: number): Spot | null {
  const way = fieldTo(grid, start.x, start.y), room = roomAbout(grid, 3), rng = subRng(seed, "relic"), all: { i: number; worth: number }[] = [];
  let most = 0;
  way.forEach((c) => { if (c < FAR) most = Math.max(most, c); });
  way.forEach((c, i) => {
    if (c >= FAR || c < most * 0.45) return;
    const x = i % grid.w, y = Math.floor(i / grid.w);
    // the more it is shut in, the better; not at the very edge of the land
    let walls = 0, edge = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const n = (y + dy) * grid.w + x + dx;
      if (x + dx < 0 || y + dy < 0 || x + dx >= grid.w || y + dy >= grid.h || grid.level[n] < 0) edge++;
      else if (grid.solid[n]) walls++;
    }
    all.push({ i, worth: Math.min(4, walls) - edge * 2 - room[i] * 0.5 + rng() * 1.5 });
  });
  const best = all.reduce((a, b) => b.worth > a.worth ? b : a, all[0]);
  return best ? { ...middle(grid, best.i), z: grid.level[best.i] * LEVEL_Z } : null;
}

/** It turns and shines once one is near; taken, it flies up. */
export class Relic {
  readonly group = new THREE.Group();
  /** 0 far away to 1 beside it. */
  near = 0;
  got = false;
  private since = 0;
  private gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshPhongMaterial({ color: 0xffd24a, emissive: 0x9a5a00, specular: 0xffffff, shininess: 60, flatShading: true }));
  private ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 24), new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, depthWrite: false }));
  private beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 3, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  constructor(readonly at: Spot) {
    this.gem.scale.z = 1.35, this.beam.rotation.x = Math.PI / 2, this.beam.position.z = 1.5, this.ring.position.z = 0.05;
    this.group.position.set(at.x, at.y, at.z), this.group.add(this.gem, this.ring, this.beam);
  }
  /** Hidden again. */
  reset(): void {
    this.got = false, this.near = this.since = 0;
  }
  /** `at`: where the player is; true: it takes it now. */
  update(dt: number, time: number, at: { x: number; y: number }): boolean {
    const d = Math.hypot(at.x - this.at.x, at.y - this.at.y), took = !this.got && d < TAKE;
    if (took) this.got = true;
    if (this.got) this.since += dt;
    this.near = this.got ? 1 : Math.max(0, 1 - Math.max(0, d - TAKE) / FELT);
    const k = Math.min(1, this.since / 0.7), glow = this.got ? 1 - k : Math.max(0, Math.min(1, (this.near - 0.45) * 2.5));
    this.group.visible = !this.got || k < 1;
    this.gem.position.z = 0.45 + 0.08 * Math.sin(time * 3) + k * 2.2, this.gem.rotation.z = time * 2 + k * 9;
    this.ring.scale.setScalar(1 + k * 5 + 0.12 * Math.sin(time * 4));
    this.ring.material.opacity = 0.8 * glow, this.beam.material.opacity = 0.35 * glow;
    return took;
  }
  dispose(): void {
    for (const m of [this.gem, this.ring, this.beam]) m.geometry.dispose(), (m.material as THREE.Material).dispose();
  }
}
