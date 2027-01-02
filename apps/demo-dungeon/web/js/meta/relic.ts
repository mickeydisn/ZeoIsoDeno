/** The relic hidden in each place: where it lies, how near one is, and its drawing. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Spot } from "./relicSpot.ts";

export { relicSpot, type Spot } from "./relicSpot.ts";

/** Tiles from which it is taken, and from which one feels it. */
const TAKE = 0.9, FELT = 14;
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
