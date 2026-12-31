/**
 * The camera behind the player (the bonus « 3e personne »). It turns by hand and with the way one goes; how high it looks
 * from and how far it is are chosen by hand and never change by themselves: what comes between is seen through (scene.ts,
 * FRAGMENT). There are a sky and a land as far as one sees. The place must be packed whole (pack.ts): seen from all sides.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { EDGE, KINDS, type Packed } from "./pack.ts";
import { faces } from "./shared/facing.ts";

/** What one chose, kept from a game to the next: radians over the ground, tiles from the player. */
export interface Sight { pitch: number; far: number }
export const SIGHT: Sight = { pitch: 0.36, far: 4.6 };
const LOWEST = 0.02, HIGHEST = 1.25, NEAREST = 1.8, FARTHEST = 20;
/** Radians for one px drawn by hand; a second, when one goes sideways and with the button at its end; seconds a hand keeps it still. */
const BY_PX = 0.0055, ASIDE = 1.05, SPIN = 3.8, HELD = 0.25;
/** After a blow: how fast it turns to the one that was touched (1/s), the same against a hand, and seconds it goes on. */
const LEADS = 5, YIELDS = 2.5, LED = 0.9;
/** The thumb on the blow: radians it looks higher or lower at most, and how fast it goes there and comes back (1/s). */
const NOD = 15 * Math.PI / 180, NODS = 3;
/** Tiles over the waist it looks at. */
const OVER = 0.5;
const SKY = 0xa9c9dd;
/** Tiles: where the haze begins, and where nothing else is seen. */
export const HAZE = { from: 20, to: 75 };

export class Behind {
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.15, 260);
  readonly sky = new THREE.Color(SKY);
  readonly land: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  /** The player looks into the dungeon first: along +y. */
  private yaw = Math.PI / 2;
  private rest = HELD;
  /** The button that turns it, -1 (left) to 1. */
  spin = 0;
  /** The same up and down, -1 (it looks up) to 1; let go, it comes back to the height that was chosen. */
  nod = 0;
  private nodded = 0;
  /** The one that was just touched, seconds since; radians a second it turns to it: never at once, whatever comes. */
  private foe: { x: number; y: number } | null = null;
  private since = 0;
  private pace = 0;

  constructor(made: Packed, private sight: Sight) {
    const { grid: g, color, index } = made, sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i];
      if (color[a * 4 + 3] === KINDS.ground) { n++; for (let k = 0; k < 3; k++) sum[k] += color[a * 4 + k]; }
    }
    const [red, green, blue] = sum.map((v) => v / Math.max(1, n) / 255);
    this.land = new THREE.Mesh(new THREE.CircleGeometry(240, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(red, green, blue) }));
    this.land.position.set(g.x + g.w / 2, g.y + g.h / 2, -EDGE * 0.5);
    this.camera.up.set(0, 0, 1);
    faces(this.yaw);
  }

  /** A direction on the screen (x right, y away) as one on the ground. */
  way = (x: number, y: number): [number, number] => {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return [c * y + s * x, s * y - c * x];
  };
  /** Turned by hand, css px. */
  turn(dx: number): void {
    this.yaw -= dx * BY_PX, this.rest = 0;
    faces(this.yaw);
  }
  /** Looks from higher or lower, css px. */
  tilt(dy: number): void {
    this.sight.pitch = Math.max(LOWEST, Math.min(HIGHEST, this.sight.pitch + dy * BY_PX * 0.7));
  }
  zoom(k: number): void {
    this.sight.far = Math.max(NEAREST, Math.min(FARTHEST, this.sight.far / k));
  }

  /** The way it looks, radians on the ground. */
  get heading(): number {
    return this.yaw;
  }
  /** A blow touched that one: it turns to it, softly. */
  leads(foe: { x: number; y: number }): void {
    this.foe = foe, this.since = 0;
  }

  /** One picture later; `at`: the player; `aside`: how much the player goes to the right of the screen. */
  update(dt: number, at: { x: number; y: number }, aside: number): void {
    this.rest += dt, this.since += dt;
    this.nodded += (this.nod * NOD - this.nodded) * (1 - Math.exp(-NODS * dt));
    if (this.since > LED) this.foe = null;
    const { foe } = this, dx = foe ? foe.x - at.x : 0, dy = foe ? foe.y - at.y : 0, near = Math.hypot(dx, dy) < 0.4, off = foe && !near ? Math.atan2(dy, dx) - this.yaw : 0;
    // a spring that does not swing back: a new blow on the way changes where it goes, not how fast it goes now
    const k = this.spin || this.rest < HELD ? YIELDS : LEADS;
    this.pace = (this.pace + k * k * Math.atan2(Math.sin(off), Math.cos(off)) * dt) / (1 + 2 * k * dt);
    if (Math.abs(this.pace) > 1e-3) this.yaw += this.pace * dt, faces(this.yaw);
    const by = this.spin ? this.spin * SPIN : this.rest > HELD && !foe && Math.abs(aside) > 0.05 ? aside * ASIDE : 0;
    if (by) this.yaw -= by * dt, faces(this.yaw);
  }
  /** The camera as it is now; `shake`: tiles aside and up. */
  aim(look: THREE.Vector3, wide: number, [aside, up]: [number, number]): void {
    const { camera: c, yaw, sight: { far } } = this, pitch = Math.max(LOWEST, Math.min(HIGHEST, this.sight.pitch + this.nodded)), flat = Math.cos(pitch) * far;
    const x = look.x + Math.sin(yaw) * aside, y = look.y - Math.cos(yaw) * aside, z = look.z + OVER + up;
    c.position.set(x - Math.cos(yaw) * flat, y - Math.sin(yaw) * flat, z + Math.sin(pitch) * far);
    c.lookAt(x, y, z);
    if (c.aspect !== wide) c.aspect = wide, c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
  }
  dispose(): void {
    this.land.geometry.dispose(), this.land.material.dispose(), faces();
  }
}
