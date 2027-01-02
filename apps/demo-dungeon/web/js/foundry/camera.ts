/**
 * The camera of « La Fonderie »: the slant view of the game, the view from straight above, and the turn from one to the
 * other, with the same point kept in the middle. Each view has its own zoom.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { TO_CAMERA } from "@iso-engine/asset/voxelEnv/render.ts";

export type Mode = "iso" | "top";
/** Css px of one tile: at first, at least, at most. */
export const ZOOM = { iso: { first: 36, min: 10, max: 90 }, top: { first: 44, min: 12, max: 110 } };
const SLANT = Math.atan2(TO_CAMERA[2], Math.hypot(TO_CAMERA[0], TO_CAMERA[1]));
const FROM = Math.atan2(TO_CAMERA[1], TO_CAMERA[0]), ABOVE = -Math.PI / 2;
const SECONDS = 0.35;
/** Css px of one tile when one works on it, at least. */
const NEAR = 46;

export class Rig {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900);
  readonly look = new THREE.Vector3();
  /** Toward the camera. */
  readonly out = new THREE.Vector3();
  mode: Mode = "iso";
  /** 0: slant, 1: from above. */
  turned = 0;
  zooms = { iso: ZOOM.iso.first, top: ZOOM.top.first };
  get zoom(): number { return this.zooms.iso + (this.zooms.top - this.zooms.iso) * this.soft; }
  get soft(): number { return this.turned * this.turned * (3 - 2 * this.turned); }
  advance(dt: number): void {
    const to = this.mode === "top" ? 1 : 0, step = dt / SECONDS;
    this.turned = to > this.turned ? Math.min(to, this.turned + step) : Math.max(to, this.turned - step);
  }
  /** Where the camera glides to. */
  goal: THREE.Vector3 | null = null;
  private closer = 0;
  /** As near as one needs to lay a track; what is nearer stays. */
  near(): void {
    if (this.zooms[this.mode] < NEAR) this.closer = NEAR;
  }
  glide(dt: number): void {
    if (this.closer) {
      const z = this.zooms[this.mode];
      this.zooms[this.mode] = z + (this.closer - z) * Math.min(1, dt * 7);
      if (this.closer - z < 0.3) this.closer = 0;
    }
    if (!this.goal) return;
    this.look.lerp(this.goal, Math.min(1, dt * 7));
    if (this.look.distanceToSquared(this.goal) < 1e-4) this.goal = null;
  }
  /** The angle on the screen of each of the four ways (0: right, going down), as the view will be once turned. */
  angles(): number[] {
    const top = this.mode === "top", az = top ? ABOVE : FROM, s = top ? 1 : Math.sin(SLANT);
    return [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, y]) => Math.atan2(s * (x * Math.cos(az) + y * Math.sin(az)), -x * Math.sin(az) + y * Math.cos(az)));
  }
  aim(w: number, h: number): void {
    const s = this.soft, az = FROM + (ABOVE - FROM) * s, el = SLANT + (Math.PI / 2 - SLANT) * s, c = this.camera;
    this.out.set(Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el));
    c.right = w / 2 / this.zoom, c.top = h / 2 / this.zoom, c.left = -c.right, c.bottom = -c.top;
    c.up.set(-Math.sin(el) * Math.cos(az), -Math.sin(el) * Math.sin(az), Math.cos(el));
    c.position.copy(this.look).addScaledVector(this.out, 400);
    c.lookAt(this.look);
    c.updateProjectionMatrix(), c.updateMatrixWorld(true);
  }
  pinch(k: number): void {
    this.closer = 0;
    const z = ZOOM[this.mode];
    this.zooms[this.mode] = Math.max(z.min, Math.min(z.max, this.zooms[this.mode] * k));
  }
}
