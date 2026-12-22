/** One person: a skeleton, the pieces worn (shared geometry), his mixer, what he holds. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Sex } from "./format.ts";
import type { People } from "./load.ts";
import { axe, type Body, dress, log } from "./gear.ts";
import { type Grains, makeGrains } from "./grain.ts";
import { beard } from "./beard.ts";
import { lift } from "./fill.ts";
import { faceShell } from "./face.ts";
import { reach } from "./ik.ts";

/** Piece -> material of the lumberjack: [piece, texture of the pack or painted grain, tint, normal map]. */
const LUMBERJACK: [string, string, number, string?][] = [
  ["tunic", "grain:tunic", 0xffffff], ["skirt", "grain:tunic", 0xece4da], ["apron", "grain:red", 0xffffff],
  ["trousers", "grain:trousers", 0xffffff], ["wraps", "grain:wrap", 0xffffff], ["fur", "grain:fur", 0xffffff],
  ["bracers", "grain:straps", 0xffffff], ["ranger_boots", "ranger", 0xfff0dc, "ranger_normal"],
  ["head", "skin_male", 0xd29c80], ["arms", "skin_male", 0xccaa98], ["eyes", "eyes", 0x9a8a80],
  ["hair_long", "hair", 0x6a5038], ["brows", "hair", 0x2e1f14],
];
/** How upright he walks: share of the idle pose in the bones of the back. */
const UPRIGHT: [string, number][] = [["spine_01", 0.85], ["spine_02", 0.85], ["spine_03", 0.85], ["neck_01", 0.9], ["Head", 0.9]];

let grains: Grains | undefined;
const cloths = new Map<string, THREE.Material>();

/** A painted grain on a skinned piece, its folds darkened by the baked light. */
function cloth(name: keyof Grains, tint: number, painted?: THREE.Texture): THREE.Material {
  let m = cloths.get(`${name} ${tint}`);
  if (!m) {
    const own = (grains ??= makeGrains())[name].clone() as THREE.MeshPhongMaterial;
    own.color.set(tint);
    if (painted) own.map = painted;
    Object.assign(own, { skinning: true, vertexColors: true });
    lift(own);
    cloths.set(`${name} ${tint}`, m = own);
  }
  return m;
}

/** Hair pushed out in uneven locks, so it is not a smooth helmet. */
function messy(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = source.clone(), p = g.getAttribute("position") as THREE.BufferAttribute, n = g.getAttribute("normal");
  for (let i = 0; i < p.count; i++) {
    const k = 0.006 + 0.026 * Math.abs(Math.sin(p.getX(i) * 190) * Math.sin(p.getY(i) * 150 + p.getZ(i) * 170));
    p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k);
  }
  return g;
}

/** A heavier brow: thicker, lower, further out. */
function heavy(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = source.clone(), p = g.getAttribute("position") as THREE.BufferAttribute;
  g.computeBoundingBox();
  const mid = g.boundingBox!.getCenter(new THREE.Vector3());
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 1.08, mid.y + (p.getY(i) - mid.y) * 2.1 - 0.006, p.getZ(i) + 0.01);
  return g;
}

/** The long hair without the locks that fall over the face. */
function offFace(source: THREE.BufferGeometry, eyes: THREE.BufferGeometry): THREE.BufferGeometry {
  eyes.computeBoundingBox();
  const eye = eyes.boundingBox!.getCenter(new THREE.Vector3());
  const p = source.getAttribute("position"), index = source.index!.array, kept: number[] = [];
  const front = (i: number) => p.getZ(i) > eye.z - 0.055 && p.getY(i) < eye.y + 0.028 && Math.abs(p.getX(i) - eye.x) < 0.085;
  for (let t = 0; t < index.length; t += 3) {
    if (![index[t], index[t + 1], index[t + 2]].some(front)) kept.push(index[t], index[t + 1], index[t + 2]);
  }
  const g = source.clone();
  g.setIndex(kept);
  return g;
}

export class Person {
  readonly group = new THREE.Group();
  /** Inside the group: a little wider and deeper than the pack, for a stocky build. */
  private body = new THREE.Group();
  private bones: Record<string, THREE.Bone> = {};
  private mixer: THREE.AnimationMixer;
  private held?: { axe: THREE.Group; log: THREE.Group };
  private loaded = false;
  private chopping = 0;

  constructor(private people: People, private sex: Sex = "male", lod = 0) {
    const file = people.file.sexes[sex]!, names = people.file.joints;
    this.body.scale.set(1.13, 0.98, 1.14);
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
      const geometry = piece === "hair_long" ? messy(offFace(source, people.geometry(sex, "eyes", lod))) : piece === "brows" ? heavy(source) : source;
      const worn = texture.startsWith("grain:") ? cloth(texture.slice(6) as keyof Grains, tint, people.painted(texture.slice(6))) : people.material(texture, tint, normal);
      for (const material of [worn, people.line]) {
        // the hair cards have no inside: a line would cover them
        if (material === people.line && /hair|brows|eyes|apron|skirt/.test(piece)) continue;
        const mesh = new THREE.SkinnedMesh(geometry, material);
        mesh.bind(skeleton, new THREE.Matrix4());
        mesh.castShadow = mesh.receiveShadow = material !== people.line;
        mesh.frustumCulled = false;
        this.body.add(mesh);
      }
      if (/tunic|skirt|trousers|apron/.test(piece)) cloud.push(geometry.getAttribute("position").array as Float32Array);
    }
    // the beard is cut out of the head itself, so it fits the jaw
    const jaw = beard(people.geometry(sex, "head", lod), people.geometry(sex, "eyes", lod));
    const chin = new THREE.SkinnedMesh(jaw, people.material("hair", 0x7a5436));
    chin.bind(skeleton, new THREE.Matrix4());
    chin.frustumCulled = false;
    this.body.add(chin);
    const face = people.painted("face_bearded");
    if (face) {
      const skin = lift(new THREE.MeshPhongMaterial({ map: face, color: 0xc8b8b0, transparent: true, depthWrite: false, skinning: true, shininess: 2, specular: 0x020202 }));
      const front = new THREE.SkinnedMesh(faceShell(people.geometry(sex, "head", lod), people.geometry(sex, "eyes", lod)), skin);
      front.bind(skeleton, new THREE.Matrix4());
      front.frustumCulled = false;
      this.body.add(front);
    }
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

  /** Axe in the right hand, and the log on the left shoulder when `withLog`. */
  carry(withLog: boolean): void {
    this.held = { axe: axe(grains!), log: log(grains!) };
    this.held.log.visible = this.loaded = withLog;
    this.body.add(this.held.axe, this.held.log);
  }

  /** The pose of clip `name` at `time` seconds. */
  pose(name: string, time: number): void {
    // the axe stroke is ours (both hands on the haft, over a standing body): the library's sword lunge falls over
    this.chopping = name === "chop" ? (time % 1) + 0.001 : 0;
    const clip = this.people.clip(this.sex, name === "chop" ? "idle" : name);
    this.mixer.stopAllAction();
    this.mixer.clipAction(clip).play();
    this.mixer.setTime(time % clip.duration);
    // a strong man carries upright: the back comes from the idle pose
    const still = this.people.clip(this.sex, "idle").tracks;
    for (const [joint, share] of UPRIGHT) {
      const track = still.find((t) => t.name === `${joint}.quaternion`)!;
      this.bones[joint].quaternion.slerp(new THREE.Quaternion().fromArray(track.values as unknown as number[]), share);
    }
    // the head up, looking ahead
    this.group.updateMatrixWorld(true);
    const neck = this.bones.neck_01, side = new THREE.Vector3(1, 0, 0).applyQuaternion(this.group.getWorldQuaternion(new THREE.Quaternion()));
    const above = neck.parent!.getWorldQuaternion(new THREE.Quaternion());
    neck.quaternion.premultiply(above.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(side, -0.38)).multiply(above));
    if (this.held) this.hold();
    this.group.updateMatrixWorld(true);
  }

  private hold(): void {
    const { bones, held } = this;
    this.group.updateMatrixWorld(true); // the parents too: they scale the whole
    const world = (v: THREE.Vector3) => v.applyMatrix4(this.body.matrixWorld);
    const local = (n: string) => this.body.worldToLocal(new THREE.Vector3().setFromMatrixPosition(bones[n].matrixWorld));
    const turn = this.body.getWorldQuaternion(new THREE.Quaternion());
    const way = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(turn);
    // the log rests on the left shoulder, across it from back to front
    const shoulder = local("upperarm_l");
    held!.log.position.set(shoulder.x - 0.03, shoulder.y + 0.2, shoulder.z - 0.09);
    const along = new THREE.Vector3(0.45, -0.12, 0.88).normalize();
    held!.log.lookAt(world(held!.log.position.clone().add(along)));
    if (this.chopping) return this.stroke();
    if (!this.loaded) return this.haft();
    // the left hand on top of its front part
    const grip = held!.log.position.clone().addScaledVector(along, 0.27).add(new THREE.Vector3(0.02, 0.115, -0.01));
    reach(bones.upperarm_l, bones.lowerarm_l, bones.hand_l, world(grip), way(0.8, -0.6, 0.2));
    // the right hand holds the axe low, a little out, swinging with the step
    const swing = local("hand_r"), right = local("upperarm_r");
    const low = new THREE.Vector3(right.x - 0.2, right.y - 0.5, -0.02 + swing.z * 0.35);
    reach(bones.upperarm_r, bones.lowerarm_r, bones.hand_r, world(low), way(-0.7, 0, -0.7));
    this.haft();
  }

  /** Both hands bring the axe from over the right shoulder down in front (`chopping`: 0..1 of a stroke). */
  private stroke(): void {
    const { bones, held } = this, down = 0.5 - 0.5 * Math.cos(this.chopping * Math.PI * 2);
    const world = (v: THREE.Vector3) => v.applyMatrix4(this.body.matrixWorld);
    const turn = this.group.getWorldQuaternion(new THREE.Quaternion());
    const way = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(turn);
    const grip = new THREE.Vector3(-0.2, 1.5, 0.12).lerp(new THREE.Vector3(-0.06, 0.95, 0.42), down);
    const haft = new THREE.Vector3(-0.35, 0.75, -0.55).lerp(new THREE.Vector3(0, -0.45, 0.9), down).normalize();
    reach(bones.upperarm_r, bones.lowerarm_r, bones.hand_r, world(grip.clone()), way(-0.9, -0.2, -0.2));
    reach(bones.upperarm_l, bones.lowerarm_l, bones.hand_l, world(grip.clone().addScaledVector(haft, 0.2)), way(0.9, -0.4, 0));
    held!.axe.position.copy(grip.clone().addScaledVector(haft, 0.08));
    held!.axe.lookAt(world(held!.axe.position.clone().add(haft)));
  }

  /** The haft goes through the palm of the right hand (beyond the wrist, along the forearm). */
  private haft(): void {
    const { bones, held } = this;
    this.group.updateMatrixWorld(true);
    const local = (n: string) => this.body.worldToLocal(new THREE.Vector3().setFromMatrixPosition(bones[n].matrixWorld));
    const world = (v: THREE.Vector3) => v.applyMatrix4(this.body.matrixWorld);
    const wrist = local("hand_r"), palm = wrist.clone().addScaledVector(wrist.clone().sub(local("lowerarm_r")).normalize(), 0.085);
    held!.axe.position.copy(palm);
    held!.axe.lookAt(world(palm.clone().add(new THREE.Vector3(0.45, -0.38, 0.8))));
    held!.axe.rotateZ(-0.3); // the flat of the blade towards the eye
  }
}
