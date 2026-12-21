/// <reference lib="dom" />
/**
 * The "top" view of the game: the camera high above the player, turned a fixed way (no turning with
 * the mouse), looking down at 60 degrees through a narrow lens, so the ground looks almost flat.
 * It follows the player softly. The zoom is in screen pixels per tile (Fable's chart): 64 at the start
 * (about 11 tiles seen in height at 720 p), 90 at the nearest, 24 at the farthest. Screen up is the world's -z, screen right is +x.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** Pitch under the horizontal, and the lens (degrees). */
export const TOP_PITCH = 60;
export const TOP_FOV = 25;
/** Pixels per tile at the start, nearest, farthest. */
export const TOP_PX = 64, TOP_PX_MAX = 90, TOP_PX_MIN = 24;
/** The arrival: pixels per tile up in the sky, and how long the fall lasts. */
const SKY_PX = 7, FALL_SECONDS = 2.6;
/** Wheel pixels to a zoom factor (a 100-pixel notch: x 1.15). */
const ZOOM = 0.0014;

/** Distance of the camera from its focus for `tiles` tiles seen in height. Pure, tested. */
export function distanceFor(tiles: number, pitchDeg = TOP_PITCH, fovDeg = TOP_FOV): number {
  const half = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);
  return (tiles * Math.sin(THREE.MathUtils.degToRad(pitchDeg))) / (2 * half);
}

export class TopView {
  /** Pixels per tile wanted, and the ones shown now (it glides, about 150 ms). */
  px = TOP_PX;
  /** Menus : vitesse de la caméra (suivi et zoom), 1 = d'origine. */
  speed = 1;
  private shown = TOP_PX;
  /** Height of the picture on the screen, in pixels (the page tells it each frame). */
  viewHeight = 720;
  /** What the camera looks at, gliding toward the player. */
  readonly focus = new THREE.Vector3();
  private placed = false;
  /** Coming down on the world: how far (0 to 1), or 1 when it is over. */
  private falling = 1;
  private last = 0;
  /** Un regard donné ailleurs (clic sur une alerte) : la caméra y reste jusqu'à `until`, ou jusqu'à ce que le joueur bouge. */
  private glance: { at: THREE.Vector3; from: THREE.Vector3 | null; until: number } | null = null;

  /** La caméra va voir `at` pendant `seconds` ; elle revient dès que le joueur marche. */
  look(at: THREE.Vector3, seconds = 4): void {
    this.glance = { at: at.clone(), from: null, until: performance.now() / 1000 + seconds };
  }

  /** The camera starts high in the sky and comes down on the player. */
  arrive(): void {
    this.falling = 0;
    this.shown = SKY_PX;
  }

  /** The wheel turned by `delta` pixels (> 0 = out). */
  zoom(delta: number): void {
    this.px = THREE.MathUtils.clamp(this.px * Math.exp(-delta * ZOOM * this.speed), TOP_PX_MIN, TOP_PX_MAX);
  }

  /** The camera above `target` (the player's body). */
  place(camera: THREE.PerspectiveCamera, target: THREE.Vector3): void {
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, this.last ? now - this.last : 0);
    this.last = now;
    const g = this.glance;
    if (g) {
      g.from ??= target.clone();
      if (now > g.until || target.distanceTo(g.from) > 0.15) this.glance = null;
      else target = g.at;
    }
    // a jump of the player (a new world, back from far) is not followed slowly
    if (!this.placed || this.focus.distanceTo(target) > 30) {
      this.focus.copy(target);
      this.placed = true;
    } else this.focus.lerp(target, 1 - Math.exp(-dt * 7 * this.speed));
    if (this.falling < 1) {
      this.falling = Math.min(1, this.falling + dt / FALL_SECONDS);
      const k = 1 - (1 - this.falling) ** 3;
      this.shown = SKY_PX * (this.px / SKY_PX) ** k;
    } else this.shown += (this.px - this.shown) * (1 - Math.exp(-dt * 15 * this.speed));
    const d = distanceFor(this.viewHeight / this.shown), pitch = THREE.MathUtils.degToRad(TOP_PITCH);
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

  /** Tiles seen in height now. */
  get tiles(): number {
    return this.viewHeight / this.shown;
  }

  /** Distance from the focus now (the shadows and the haze follow it). */
  get distance(): number {
    return distanceFor(this.viewHeight / this.shown);
  }
}
