/** One person: a skeleton, the pieces worn (shared geometry), his mixer, what he holds. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Sex } from "./format.ts";
import type { People } from "./load.ts";
import { axe, type Body, dress, log } from "./gear.ts";
import { type Grains, makeGrains } from "./grain.ts";
import { reach } from "./ik.ts";

/** Piece -> material of the lumberjack. */
const LUMBERJACK: [string, string, number, string?][] = [
  ["ranger_body", "ranger", 0xd9c9b4, "ranger_normal"], ["ranger_arms", "ranger", 0xc8b9a2, "ranger_normal"],
  ["ranger_legs", "ranger", 0xb0a08a, "ranger_normal"], ["ranger_boots", "ranger", 0xb8a58c, "ranger_normal"],
  ["ranger_belts", "ranger", 0xc0a888, "ranger_normal"], ["ranger_bracer", "ranger", 0xc0a888, "ranger_normal"],
  ["ranger_pauldron", "ranger", 0xa89478, "ranger_normal"], ["head", "skin_male", 0xe8d8cc], ["arms", "skin_male", 0xe8d8cc],
  ["eyes", "eyes", 0xbbbbbb], ["hair_long", "hair", 0x3a2a1e], ["hair_beard", "hair", 0x352519], ["brows", "hair", 0x241912],
];

let grains: Grains | undefined;

export class Person {
  readonly group = new THREE.Group();
  private bones: Record<string, THREE.Bone> = {};
  private mixer: THREE.AnimationMixer;
  private held?: { axe: THREE.Group; log: THREE.Group };

  constructor(private people: People, private sex: Sex = "male", lod = 0) {
    const file = people.file.sexes[sex]!, names = people.file.joints;
    const bones = file.joints.map((j, i) => {
      const bone = new THREE.Bone();
      bone.name = names[i];
      bone.position.fromArray(j.position);
      bone.quaternion.fromArray(j.quaternion);
      return this.bones[names[i]] = bone;
    });
    file.joints.forEach((j, i) => (j.parent < 0 ? this.group : bones[j.parent]).add(bones[i]));
    const inverses = file.joints.map((j) => new THREE.Matrix4().fromArray(j.inverse));
    const skeleton = new THREE.Skeleton(bones, inverses), cloud: Float32Array[] = [];
    for (const [piece, texture, tint, normal] of LUMBERJACK) {
      const geometry = people.geometry(sex, piece, lod);
      for (const material of [people.material(texture, tint, normal), people.line]) {
        // the hair cards have no inside: a line would cover them
        if (material === people.line && /hair|brows|eyes/.test(piece)) continue;
        const mesh = new THREE.SkinnedMesh(geometry, material);
        mesh.bind(skeleton, new THREE.Matrix4());
        mesh.castShadow = mesh.receiveShadow = material !== people.line;
        mesh.frustumCulled = false;
        this.group.add(mesh);
      }
      if (texture === "ranger") cloud.push(geometry.getAttribute("position").array as Float32Array);
    }
    const body: Body = {
      cloud,
      bone: (n) => this.bones[n],
      inverse: (n) => inverses[names.indexOf(n)],
      rest: (n) => new THREE.Vector3().setFromMatrixPosition(inverses[names.indexOf(n)].clone().invert()),
    };
    dress(body, grains ??= makeGrains());
    this.mixer = new THREE.AnimationMixer(this.group);
  }

  /** Axe in the right hand, log on the left shoulder. */
  carryWood(): void {
    this.held = { axe: axe(grains!), log: log(grains!) };
    this.group.add(this.held.axe, this.held.log);
  }

  /** The pose of clip `name` at `time` seconds. */
  pose(name: string, time: number): void {
    const clip = this.people.clip(this.sex, name);
    this.mixer.stopAllAction();
    this.mixer.clipAction(clip).play();
    this.mixer.setTime(time % clip.duration);
    if (this.held) this.carry();
    this.group.updateMatrixWorld(true);
  }

  private carry(): void {
    const { bones, held } = this;
    this.group.updateMatrixWorld(true);
    const world = (v: THREE.Vector3) => v.applyMatrix4(this.group.matrixWorld);
    const local = (n: string) => this.group.worldToLocal(new THREE.Vector3().setFromMatrixPosition(bones[n].matrixWorld));
    const turn = this.group.getWorldQuaternion(new THREE.Quaternion());
    const way = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(turn);
    // the log rests on the left shoulder, across it from back to front
    const shoulder = local("upperarm_l");
    held!.log.position.set(shoulder.x - 0.03, shoulder.y + 0.19, shoulder.z - 0.02);
    const along = new THREE.Vector3(0.62, -0.1, 0.78).normalize();
    held!.log.lookAt(world(held!.log.position.clone().add(along)));
    // the left hand on top of its front part
    const grip = held!.log.position.clone().addScaledVector(along, 0.27).add(new THREE.Vector3(0.02, 0.13, -0.01));
    reach(bones.upperarm_l, bones.lowerarm_l, bones.hand_l, world(grip), way(0.8, -0.6, 0.2));
    // the right hand holds the axe low, a little out, swinging with the step
    const swing = local("hand_r"), right = local("upperarm_r");
    const low = new THREE.Vector3(right.x - 0.14, right.y - 0.5, 0.06 + swing.z * 0.35);
    reach(bones.upperarm_r, bones.lowerarm_r, bones.hand_r, world(low), way(-0.7, 0, -0.7));
    // the haft goes through the palm (beyond the wrist, along the forearm)
    const wrist = local("hand_r"), palm = wrist.clone().addScaledVector(wrist.clone().sub(local("lowerarm_r")).normalize(), 0.085);
    held!.axe.position.copy(palm);
    held!.axe.lookAt(world(palm.clone().add(new THREE.Vector3(0.45, -0.38, 0.8))));
  }
}
