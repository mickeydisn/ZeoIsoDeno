/// <reference lib="dom" />
/**
 * The launch of the rocket: smoke during the countdown, flame, climb, the camera
 * follows and the sky darkens, then the view goes back to the town. The times are
 * pure (`launchAt`); `Launch` draws them.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** Seconds of each stage: countdown, climb, the look back to the town. */
export const COUNTDOWN = 5, CLIMB = 9, RETURN = 2.5;
export const LAUNCH_TIME = COUNTDOWN + CLIMB + RETURN;
/** How high the rocket ends (units), and the smoke puffs. */
const TOP = 140, PUFFS = 90;

export type LaunchStage = "countdown" | "climb" | "return" | "done";

/** Where the launch is, `t` seconds after its start. */
export function launchAt(t: number): { stage: LaunchStage; count: number; height: number; dark: number; follow: number } {
  const climb = Math.min(1, Math.max(0, (t - COUNTDOWN) / CLIMB)), back = Math.min(1, Math.max(0, (t - COUNTDOWN - CLIMB) / RETURN));
  const stage = t < COUNTDOWN ? "countdown" : t < COUNTDOWN + CLIMB ? "climb" : t < LAUNCH_TIME ? "return" : "done";
  return {
    stage,
    count: Math.max(0, Math.ceil(COUNTDOWN - t)),
    // slow off the pad, then faster
    height: TOP * climb * climb,
    dark: Math.min(1, climb * 1.4) * (1 - back),
    follow: Math.min(1, climb * 3) * (1 - back * back * (3 - 2 * back)),
  };
}

export class Launch {
  readonly group = new THREE.Group();
  private t = -1;
  private pad = new THREE.Vector3();
  private rocket: THREE.Object3D | null = null;
  private flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 2.4, 10, 1, true).rotateX(Math.PI).translate(0, -1.2, 0),
    new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  private smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd8d4ce, transparent: true, opacity: 0.6, depthWrite: false }), PUFFS);
  private glow = new THREE.PointLight(0xffb060, 0, 30, 2);
  private look = new THREE.Vector3();
  private target = new THREE.Vector3();
  private onDone: () => void = () => {};
  /** Called each second of the countdown (5 to 1), then 0 at lift-off. */
  onCount: (n: number) => void = () => {};
  private count = -1;

  constructor() {
    this.smoke.frustumCulled = false;
    this.group.add(this.flame, this.smoke, this.glow);
    this.group.visible = false;
  }

  get running(): boolean {
    return this.t >= 0;
  }

  /** The sky's darkness now, 0 to 1. */
  get dark(): number {
    return this.running ? launchAt(this.t).dark : 0;
  }

  /** Starts from `pad`; `rocket` is moved up and put back at the end. */
  start(pad: THREE.Vector3, rocket: THREE.Object3D, done: () => void = () => {}): void {
    this.pad.copy(pad);
    this.rocket = rocket;
    this.onDone = done;
    this.t = 0;
    this.count = -1;
    this.group.visible = true;
  }

  /** Once per frame while it runs; `camera` looks up after the rocket, then back where it looked (`home`). */
  update(dt: number, camera: THREE.Camera, home: THREE.Vector3): void {
    if (this.t < 0) return;
    this.t += dt;
    const s = launchAt(this.t), y = this.pad.y + s.height;
    if (s.stage === "countdown" && s.count !== this.count) this.onCount(this.count = s.count);
    if (s.stage === "climb" && this.count !== 0) this.onCount(this.count = 0);
    if (this.rocket) this.rocket.position.y = y;
    const lit = this.t > COUNTDOWN - 1.2;
    this.flame.visible = lit && s.stage !== "done";
    this.flame.position.set(this.pad.x, y, this.pad.z);
    this.flame.scale.set(1, 0.85 + 0.3 * Math.abs(Math.sin(this.t * 23)), 1);
    this.glow.position.copy(this.flame.position);
    this.glow.intensity = lit ? 2.5 : 0;
    this.puffs(s.height);
    this.target.copy(home).lerp(this.look.set(this.pad.x, y, this.pad.z), s.follow);
    camera.lookAt(this.target);
    if (s.stage !== "done") return;
    if (this.rocket) this.rocket.position.y = this.pad.y;
    this.t = -1;
    this.group.visible = false;
    this.onDone();
  }

  /** Puffs born one after the other under the rocket, spreading on the ground and thinning. */
  private puffs(height: number): void {
    const m = new THREE.Matrix4(), rate = 14;
    for (let i = 0; i < PUFFS; i++) {
      const born = (this.t * rate + i) % PUFFS, age = born / rate;
      const a = i * 2.4, seen = this.t - age > 1;
      // the height the rocket had when this puff left it
      const h = launchAt(this.t - age).height;
      const r = age * (h < 4 ? 1.6 : 0.5);
      const size = seen ? Math.min(2.2, 0.25 + age * 0.45) * Math.max(0, 1 - age / (PUFFS / rate)) : 0;
      m.makeScale(size, size * 0.8, size).setPosition(this.pad.x + Math.cos(a) * r, this.pad.y + Math.min(h, height) + 0.3 - (h < 4 ? 0 : age * 0.4), this.pad.z + Math.sin(a) * r);
      this.smoke.setMatrixAt(i, m);
    }
    this.smoke.instanceMatrix.needsUpdate = true;
  }
}
