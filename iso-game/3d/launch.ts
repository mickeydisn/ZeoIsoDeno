/// <reference lib="dom" />
/**
 * The launch of the rocket: smoke during the countdown, flame, climb, the camera
 * follows and the sky darkens, then the view goes back to the town. The times are
 * pure (`launchAt`); `Launch` draws them.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { flameGroup, groundGlow, Sprites } from "./launchFx.ts";

/** Seconds of each stage: countdown, climb, the look back to the town. */
export const COUNTDOWN = 5, CLIMB = 9, RETURN = 2.5;
export const LAUNCH_TIME = COUNTDOWN + CLIMB + RETURN;
/** How high the rocket ends (units), and the smoke puffs. */
const TOP = 140, PUFFS = 420;
/** Puffs born each second, and their life (s): the trail. */
const RATE = 45, LIFE = PUFFS / RATE;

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
  private flame = flameGroup();
  private floor = groundGlow();
  private smoke = new Sprites(PUFFS);
  readonly glow = new THREE.PointLight(0xffb060, 0, 40, 2);
  private eye = new THREE.Vector3();
  private look = new THREE.Vector3();
  private target = new THREE.Vector3();
  private onDone: () => void = () => {};
  /** Called each second of the countdown (5 to 1), then 0 at lift-off. */
  onCount: (n: number) => void = () => {};
  private count = -1;

  constructor() {
    // the light stays in the scene, dark: a change of the number of lights would recompile every material
    this.group.add(this.flame, this.floor, this.smoke.points);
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

  /**
   * Once per frame while it runs. `from`: where the camera stands without the launch, `home`: what it looks at;
   * it leaves them for a place below the rocket, looks up after it, then comes back.
   */
  update(dt: number, camera: THREE.PerspectiveCamera, from: THREE.Vector3, home: THREE.Vector3): void {
    if (this.t < 0) return;
    this.t += dt;
    const s = launchAt(this.t), y = this.pad.y + s.height;
    if (s.stage === "countdown" && s.count !== this.count) this.onCount(this.count = s.count);
    if (s.stage === "climb" && this.count !== 0) this.onCount(this.count = 0);
    if (this.rocket) this.rocket.position.y = y;
    const lit = this.t > COUNTDOWN - 1.2 && s.stage !== "done";
    const flicker = 0.85 + 0.3 * Math.abs(Math.sin(this.t * 23));
    this.flame.visible = lit;
    this.flame.position.set(this.pad.x, y, this.pad.z);
    this.flame.scale.set(1, flicker * Math.min(1, 0.3 + s.height / 12), 1);
    this.glow.position.set(this.pad.x, y - 0.5, this.pad.z);
    this.glow.intensity = lit ? 3 * flicker : 0;
    const near = lit ? Math.max(0, 1 - s.height / 30) : 0;
    this.floor.position.set(this.pad.x, this.pad.y + 0.12, this.pad.z);
    this.floor.scale.setScalar(14 + s.height * 0.6);
    (this.floor.material as THREE.ShaderMaterial).uniforms.uPower.value = near * flicker;
    this.puffs(s.height);
    // below and aside, so the sky is behind the rocket as it goes
    const follow = s.follow;
    this.eye.set(this.pad.x + 17, this.pad.y + 7 + s.height * 0.8, this.pad.z + 17);
    camera.position.copy(from).lerp(this.eye, Math.max(follow, s.stage === "countdown" ? Math.min(1, this.t / 2) : 0));
    const at = s.stage === "countdown" ? Math.min(1, this.t / 2) : follow;
    camera.lookAt(this.target.copy(home).lerp(this.look.set(this.pad.x, y + 3, this.pad.z), at));
    if (s.stage !== "done") return;
    if (this.rocket) this.rocket.position.y = this.pad.y;
    camera.position.copy(from);
    this.t = -1;
    this.group.visible = false;
    this.glow.intensity = 0;
    this.onDone();
  }

  /** Puffs born one after the other under the rocket: they spread on the ground, then make the trail; they grow and fade. */
  private puffs(height: number): void {
    const born = COUNTDOWN - 1.5;
    for (let i = 0; i < PUFFS; i++) {
      // the i-th slot: the time since its last birth
      const age = (((this.t - i / RATE) % LIFE) + LIFE) % LIFE, birth = this.t - age;
      if (birth < born) {
        this.smoke.put(i, 0, -1e4, 0, 0, 0, 0);
        continue;
      }
      const h = launchAt(birth).height, ground = Math.max(0, 1 - h / 8);
      const a = i * 2.4, lump = 0.5 + ((i * 0.618) % 1);
      const r = (0.3 + age * (ground ? 1.5 * ground : 0.25)) * lump;
      const size = (1 + age * 0.9) * (0.6 + 0.5 * lump);
      const y = this.pad.y + Math.min(h, height) + (ground ? 0.5 + age * 0.25 * lump : -1 - age * 0.3);
      const fade = Math.min(1, age * 8) * (1 - age / LIFE);
      this.smoke.put(i, this.pad.x + Math.cos(a) * r, y, this.pad.z + Math.sin(a) * r, size, fade * 0.75, Math.max(0, 1 - age * 1.8));
    }
    this.smoke.done((globalThis.innerHeight ?? 720) / 2);
  }
}
