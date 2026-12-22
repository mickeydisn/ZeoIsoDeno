/** One person: a skeleton, the pieces worn (shared geometry), his mixer, what he holds. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Sex } from "./format.ts";
import type { People } from "./load.ts";
import { axe, type Body, dress, log } from "./gear.ts";
import { type Grains, makeGrains } from "./grain.ts";
import { beard } from "./beard.ts";
import { reach } from "./ik.ts";

/** Piece -> material of the lumberjack: [piece, texture, tint, normal map]. */
const LUMBERJACK: [string, string, number, string?][] = [
  ["ranger_body", "ranger", 0x6c5e50, "ranger_normal"], ["ranger_legs", "ranger", 0x645648, "ranger_normal"],
  ["ranger_boots", "ranger", 0x9c6e4c, "ranger_normal"], ["ranger_belts", "ranger", 0x74543c, "ranger_normal"],
  ["head", "skin_male", 0xbc8e76], ["arms", "skin_male", 0xbc8e76], ["eyes", "eyes", 0x605050],
  ["hair_parted", "hair", 0x241a12], ["brows", "hair", 0x241912],
];

let grains: Grains | undefined;

/** Hair pushed out in uneven locks, so it is not a smooth helmet. */
function messy(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = source.clone(), p = g.getAttribute("position") as THREE.BufferAttribute, n = g.getAttribute("normal");
  for (let i = 0; i < p.count; i++) {
    const k = 0.004 + 0.012 * Math.abs(Math.sin(p.getX(i) * 190) * Math.sin(p.getY(i) * 150 + p.getZ(i) * 170));
    p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k);
  }
  return g;
}

export class Person {
  readonly group = new THREE.Group();
  /** Inside the group: a little wider and deeper than the pack, for a stocky build. */
  private body = new THREE.Group();
  private bones: Record<string, THREE.Bone> = {};
  private mixer: THREE.AnimationMixer;
  private held?: { axe: THREE.Group; log: THREE.Group };

  constructor(private people: People, private sex: Sex = "male", lod = 0) {
    const file = people.file.sexes[sex]!, names = people.file.joints;
    this.body.scale.set(1.18, 1, 1.15);
    this.group.add(this.body);
    const bones = file.joints.map((j, i) => {
      const bone = new THREE.Bone();
      bone.name = names[i];
      bone.position.fromArray(j.position);
      bone.quaternion.fromArray(j.quaternion);
      return this.bones[names[i]] = bone;
    });
    file.joints.forEach((j, i) => (j.parent < 0 ? this.body : bones[j.parent]).add(bones[i]));
    const inverses = file.joints.map((j) => new THREE.Matrix4().fromArray(j.inverse));
    const skeleton = new THREE.Skeleton(bones, inverses), cloud: Float32Array[] = [];
    for (const [piece, texture, tint, normal] of LUMBERJACK) {
      const source = people.geometry(sex, piece, lod);
      const geometry = piece === "hair_parted" ? messy(source) : source;
      for (const material of [people.material(texture, tint, normal), people.line]) {
        // the hair cards have no inside: a line would cover them
        if (material === people.line && /hair|brows|eyes/.test(piece)) continue;
        const mesh = new THREE.SkinnedMesh(geometry, material);
        mesh.bind(skeleton, new THREE.Matrix4());
        mesh.castShadow = mesh.receiveShadow = material !== people.line;
        mesh.frustumCulled = false;
        this.body.add(mesh);
      }
      if (texture === "ranger") cloud.push(geometry.getAttribute("position").array as Float32Array);
    }
    // the beard is cut out of the head itself, so it fits the jaw
    const jaw = beard(people.geometry(sex, "head", lod), people.geometry(sex, "eyes", lod));
    const chin = new THREE.SkinnedMesh(jaw, people.material("hair", 0x1e140d));
    chin.bind(skeleton, new THREE.Matrix4());
    chin.frustumCulled = false;
    this.body.add(chin);
    const body: Body = {
      cloud,
      bone: (n) => this.bones[n],
      inverse: (n) => inverses[names.indexOf(n)],
      rest: (n) => new THREE.Vector3().setFromMatrixPosition(inverses[names.indexOf(n)].clone().invert()),
    };
    dress(body, grains ??= makeGrains());
    this.bones.Head.scale.setScalar(1.2);
    this.mixer = new THREE.AnimationMixer(this.body);
  }

  /** Axe in the right hand, log on the left shoulder. */
  carryWood(): void {
    this.held = { axe: axe(grains!), log: log(grains!) };
    this.body.add(this.held.axe, this.held.log);
  }

  /** The pose of clip `name` at `time` seconds. */
  pose(name: string, time: number): void {
    const clip = this.people.clip(this.sex, name);
    this.mixer.stopAllAction();
    this.mixer.clipAction(clip).play();
    this.mixer.setTime(time % clip.duration);
    // the head up: a man looking ahead shows his face from above
    this.group.updateMatrixWorld(true);
    const neck = this.bones.neck_01, side = new THREE.Vector3(1, 0, 0).applyQuaternion(this.group.getWorldQuaternion(new THREE.Quaternion()));
    neck.quaternion.premultiply(neck.parent!.getWorldQuaternion(new THREE.Quaternion()).invert()
      .multiply(new THREE.Quaternion().setFromAxisAngle(side, -0.45)).multiply(neck.parent!.getWorldQuaternion(new THREE.Quaternion())));
    if (this.held) this.carry();
    this.group.updateMatrixWorld(true);
  }

  private carry(): void {
    const { bones, held } = this;
    this.body.updateMatrixWorld(true);
    const world = (v: THREE.Vector3) => v.applyMatrix4(this.body.matrixWorld);
    const local = (n: string) => this.body.worldToLocal(new THREE.Vector3().setFromMatrixPosition(bones[n].matrixWorld));
    const turn = this.body.getWorldQuaternion(new THREE.Quaternion());
    const way = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(turn);
    // the log rests on the left shoulder, across it from back to front
    const shoulder = local("upperarm_l");
    held!.log.position.set(shoulder.x - 0.03, shoulder.y + 0.19, shoulder.z - 0.02);
    const along = new THREE.Vector3(0.62, -0.1, 0.78).normalize();
    held!.log.lookAt(world(held!.log.position.clone().add(along)));
    // the left hand on top of its front part
    const grip = held!.log.position.clone().addScaledVector(along, 0.27).add(new THREE.Vector3(0.02, 0.115, -0.01));
    reach(bones.upperarm_l, bones.lowerarm_l, bones.hand_l, world(grip), way(0.8, -0.6, 0.2));
    // the right hand holds the axe low, a little out, swinging with the step
    const swing = local("hand_r"), right = local("upperarm_r");
    const low = new THREE.Vector3(right.x - 0.33, right.y - 0.48, -0.06 + swing.z * 0.35);
    reach(bones.upperarm_r, bones.lowerarm_r, bones.hand_r, world(low), way(-0.7, 0, -0.7));
    // the haft goes through the palm (beyond the wrist, along the forearm)
    const wrist = local("hand_r"), palm = wrist.clone().addScaledVector(wrist.clone().sub(local("lowerarm_r")).normalize(), 0.085);
    held!.axe.position.copy(palm);
    held!.axe.lookAt(world(palm.clone().add(new THREE.Vector3(0.45, -0.38, 0.8))));
  }
}
