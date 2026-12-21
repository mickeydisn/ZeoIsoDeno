/// <reference lib="dom" />
/**
 * The "top" view of the game: the camera high above the player, turned a fixed way (no turning with
 * the mouse), looking down at about 58 degrees through a narrow lens, so the ground looks almost flat.
 * It follows the player softly. The wheel zooms from very near (about 10 tiles seen in height) to
 * far (about 80). Screen up is the world's -z, screen right is +x.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** Pitch under the horizontal, and the lens (degrees). */
export const TOP_PITCH = 58;
export const TOP_FOV = 28;
/** Tiles seen in height at the player, nearest, farthest, at the start. */
export const TOP_MIN = 10, TOP_MAX = 80, TOP_START = 26;
/** Wheel pixels to a zoom factor (a 100-pixel notch: x 1.15). */
const ZOOM = 0.0014;

/** Distance of the camera from its focus for `tiles` tiles seen in height. Pure, tested. */
export function distanceFor(tiles: number, pitchDeg = TOP_PITCH, fovDeg = TOP_FOV): number {
  const half = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);
  return (tiles * Math.sin(THREE.MathUtils.degToRad(pitchDeg))) / (2 * half);
}

export class TopView {
  /** Tiles wanted in height, and the ones shown now (it glides). */
  tiles = TOP_START;
  private shown = TOP_START;
  /** What the camera looks at, gliding toward the player. */
  readonly focus = new THREE.Vector3();
  private placed = false;
  private last = 0;

  /** The wheel turned by `delta` pixels (> 0 = out). */
  zoom(delta: number): void {
    this.tiles = THREE.MathUtils.clamp(this.tiles * Math.exp(delta * ZOOM), TOP_MIN, TOP_MAX);
  }

  /** The camera above `target` (the player's body). */
  place(camera: THREE.PerspectiveCamera, target: THREE.Vector3): void {
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, this.last ? now - this.last : 0);
    this.last = now;
    // a jump of the player (a new world, back from far) is not followed slowly
    if (!this.placed || this.focus.distanceTo(target) > 30) {
      this.focus.copy(target);
      this.placed = true;
    } else this.focus.lerp(target, 1 - Math.exp(-dt * 7));
    this.shown += (this.tiles - this.shown) * (1 - Math.exp(-dt * 10));
    const d = distanceFor(this.shown), pitch = THREE.MathUtils.degToRad(TOP_PITCH);
    camera.position.set(this.focus.x, this.focus.y + d * Math.sin(pitch), this.focus.z + d * Math.cos(pitch));
    camera.lookAt(this.focus);
    if (camera.fov !== TOP_FOV || camera.near !== 1) {
      camera.fov = TOP_FOV;
      camera.near = 1;
      camera.updateProjectionMatrix();
    }
  }

  /** The next time the camera is placed, it starts on the player (entering the view). */
  reset(): void {
    this.placed = false;
    this.last = 0;
  }

  /** Distance from the focus now (the shadows and the haze follow it). */
  get distance(): number {
    return distanceFor(this.shown);
  }
}
