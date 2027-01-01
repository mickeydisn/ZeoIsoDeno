/** The player: the human of the Voxel Rigger that the game draws (libs/3d/character/isoCast.ts), here posed live. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { buildCharacter } from "../../../../libs/3d/character/buildCharacter.ts";
import { ROLE_COLORS } from "../../../../libs/3d/character/constants.ts";
import { PLAYER } from "../../../../libs/3d/character/isoCast.ts";
import { applyStyles } from "../../../../libs/3d/character/partStyle.ts";
import { blend } from "../../../../libs/3d/character/pose.ts";
import { buildPresets } from "../../../../libs/3d/character/presets.ts";
import { createSpecies, HUMAN_ROUND, SPECIES } from "../../../../libs/3d/character/species.ts";
import type { AppearanceConfig, Pose } from "../../../../libs/3d/character/types.ts";

/** Tiles for one unit of the rigger: the size the game gives its player (`unitPx` / PX_TILE). */
export const UNIT = 0.0456;
/** What it is held in, not its gait: the animation, and where in its four frames. */
export interface Held {
  name: string;
  at: number;
  /** The way it looks meanwhile, radians on the ground. */
  angle?: number;
  /** How long the stick in its hand is; 0: none. */
  stick?: number;
}
/** Turns of a gait a second, and how fast one turns about (1/s). */
const GAIT: Record<string, number> = { Idle: 0.5, Walk: 1.4, Run: 2.6, Sneak: 1.7, Low: 0 }, TURN = 14;

const STRUCK = new THREE.MeshBasicMaterial({ color: 0xff5a4d });

export class Player {
  readonly body = new THREE.Group();
  private rig = buildCharacter(new THREE.Scene());
  private made = new Map<string, Pose[]>();
  private make: (name: string) => Pose[];
  private gait = "Idle";
  private clock = 0;
  private heading = Math.PI;

  /** `colors`: of somebody else, by the parts of its body. */
  constructor(colors: Record<string, string> = {}) {
    const { rig } = this;
    const palette: Record<string, string> = { ...Object.fromEntries(Object.entries(ROLE_COLORS).map(([role, c]) => [role, `#${c.toString(16).padStart(6, "0")}`])), ...SPECIES[PLAYER].palette, ...colors };
    const species = createSpecies(rig, () => palette);
    species.apply(PLAYER);
    applyStyles({ palette, parts: {}, styles: {}, round: HUMAN_ROUND } as unknown as AppearanceConfig, rig.parts);
    for (const m of rig.marks) m.visible = false;
    const all = buildPresets(rig.joints, rig.jointNames);
    this.make = (name) => species.decorate(all[name]());
    // the rig has y up and looks along z: here z is up, and it looks along -y until it is turned
    rig.world.rotation.x = Math.PI / 2;
    rig.world.scale.setScalar(UNIT);
    const shade = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false }));
    shade.position.z = 0.03;
    this.body.add(rig.world, shade);
    this.update(0, 0, 0);
  }

  private poses(name: string): Pose[] {
    const had = this.made.get(name) ?? this.make(name);
    this.made.set(name, had);
    return had;
  }
  /** All of one colour (by default that of a blow), or as it is. */
  flash(on: boolean, look: THREE.Material = STRUCK): void {
    if (on === this.lit) return;
    this.lit = on;
    this.rig.world.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (on) this.own.set(o, o.material as THREE.Material), o.material = look;
      else o.material = this.own.get(o) ?? o.material;
    });
  }
  private lit = false;
  private own = new Map<THREE.Mesh, THREE.Material>();

  /** Back to the start, looking along +y. */
  face(): void {
    this.heading = Math.PI;
    this.gait = "Idle";
  }

  /** The way it looks, radians on the ground. */
  get facing(): number {
    return this.heading - Math.PI / 2;
  }
  /** Held in a frame of an animation, that goes round; upright, looking along -y. */
  pose(name: string, at: number): void {
    const poses = this.poses(name), n = poses.length, i = Math.floor(at) % n, { rig } = this;
    blend(rig.joints, rig.jointNames, poses[i], poses[(i + 1) % n], at - Math.floor(at));
    this.body.rotation.z = 0;
  }
  /** (dx, dy): the way it goes on the ground, its length the share of its speed; `low`: crouched. */
  update(dt: number, dx: number, dy: number, held?: Held, low = false, strolls = false): void {
    const go = held ? 0 : Math.hypot(dx, dy), gait = held ? held.name : go > 0.05 ? low ? "Sneak" : strolls ? "Walk" : "Run" : low ? "Low" : "Idle", { rig } = this;
    if (gait !== this.gait) this.gait = gait, this.clock = 0;
    rig.stick.visible = !!held?.stick;
    if (held?.stick) rig.stick.scale.z = held.stick;
    if (held?.angle !== undefined) this.heading = held.angle + Math.PI / 2;
    if (go > 0.05) {
      const to = Math.atan2(dy, dx) + Math.PI / 2, off = Math.atan2(Math.sin(to - this.heading), Math.cos(to - this.heading));
      this.heading += off * (1 - Math.exp(-TURN * dt));
    }
    // crouched and still: the first frame of its walk
    const poses = this.poses(gait === "Low" ? "Sneak" : gait), n = poses.length;
    this.clock = (this.clock + dt * (GAIT[gait] ?? 0) * n * (gait === "Run" ? Math.max(0.5, go) : 1)) % n;
    if (held) this.clock = Math.min(2.999, held.at);
    const i = Math.floor(this.clock);
    blend(rig.joints, rig.jointNames, poses[i], poses[(i + 1) % n], this.clock - i);
    this.body.rotation.z = this.heading;
  }
}
