/** The skeleton of one sex, posed clip by clip (with the arms on the log or the tool) to bake the pose texture. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Sex } from "./format.ts";
import type { People } from "./load.ts";
import { reach } from "./ik.ts";
import { LENGTHS, type Shape } from "./body.ts";
import type { Stance } from "./outfit.ts";

/** The clips of the game: [clip of the pack, seconds of one cycle (0: the pack's own)]. */
export const CLIPS = {
  idle: ["idle", 0], walk: ["walk", 0], carry: ["walk", 0], run: ["run", 0], swing: ["idle", 1.2],
  hammer: ["idle", 0.9], gather: ["pickup", 1.6], sit: ["sit", 0], jump: ["jump", 0],
} as const;
export type ClipName = keyof typeof CLIPS;

/** How upright he stands: share of the idle pose in the bones of the back. */
const UPRIGHT: [string, number][] = [["spine_01", 0.85], ["spine_02", 0.85], ["spine_03", 0.85], ["neck_01", 0.9], ["Head", 0.9]];
const BENT = new Set<ClipName>(["run", "gather", "sit", "jump"]);

export class Poser {
  private root = new THREE.Group();
  /** A little wider and deeper than the pack, for a stocky build (a woman less). */
  private body = new THREE.Group();
  readonly bones: Record<string, THREE.Bone> = {};
  readonly inverses: THREE.Matrix4[];
  /** Where the tool and the log are: two more joints after those of the skeleton. */
  private axe = new THREE.Object3D();
  private log = new THREE.Object3D();
  private mixer: THREE.AnimationMixer;

  /** Metres the body comes down (or up) with shorter (or longer) legs. */
  private drop = 0;

  constructor(private people: People, private sex: Sex, private shape: Shape = {}, private stance: Stance = {}) {
    const file = people.file.sexes[sex]!, names = people.file.joints;
    const wide = shape.wide ?? 1;
    if (!stance.own) this.body.scale.set((sex === "male" ? 1.13 : 1.07) * wide, 0.98, sex === "male" ? 1.14 : 1.08);
    this.root.add(this.body);
    const bones = file.joints.map((j, i) => {
      const bone = new THREE.Bone();
      bone.name = names[i];
      bone.position.fromArray(j.position);
      bone.quaternion.fromArray(j.quaternion);
      return this.bones[names[i]] = bone;
    });
    file.joints.forEach((j, i) => (j.parent < 0 ? this.body : bones[j.parent]).add(bones[i]));
    this.inverses = file.joints.map((j) => new THREE.Matrix4().fromArray(j.inverse));
    this.body.add(this.axe, this.log);
    this.bones.Head.scale.setScalar(stance.own ? 1 : sex === "male" ? 1.2 : 1.18);
    this.mixer = new THREE.AnimationMixer(this.body);
    const foot = () => {
      this.root.updateMatrixWorld(true);
      return this.bones.foot_l.matrixWorld.elements[13];
    };
    const before = foot();
    for (const [name, bone] of Object.entries(this.bones)) {
      const key = LENGTHS.find(([r]) => r.test(name))?.[1];
      if (key) bone.position.multiplyScalar(shape[key] ?? 1);
    }
    this.bones.Head.scale.multiplyScalar(shape.head ?? 1);
    if (shape.slope || shape.throat) {
      this.root.updateMatrixWorld(true);
      for (const [name, up] of [["clavicle_l", -(shape.slope ?? 0)], ["clavicle_r", -(shape.slope ?? 0)], ["Head", shape.throat ?? 0]] as const) {
        const bone = this.bones[name], at = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
        at.y += up;
        bone.position.copy(bone.parent!.worldToLocal(at));
      }
    }
    this.drop = before - foot();
    this.body.position.y = this.drop;
  }

  /** Poses the skeleton for one who has his own joints (sheet/retarget.ts), with where he holds and carries. */
  take(name: ClipName, share: number): { tool: THREE.Object3D; log: THREE.Object3D } {
    this.pose(name, share);
    return { tool: this.axe, log: this.log };
  }

  duration(clip: ClipName): number {
    const [source, own] = CLIPS[clip];
    return own || this.people.clip(this.sex, source).duration;
  }

  /** Poses clip `name` at `share` (0..1) of its cycle and writes the joints: 12 numbers each, from `at`. */
  write(name: ClipName, share: number, out: Float32Array, at: number): void {
    this.pose(name, share);
    const m = new THREE.Matrix4(), joints = this.people.file.joints;
    const put = (matrix: THREE.Matrix4, i: number) => {
      const e = matrix.elements;
      for (let row = 0; row < 3; row++) out.set([e[row], e[row + 4], e[row + 8], e[row + 12]], at + i * 12 + row * 4);
    };
    joints.forEach((n, i) => put(m.multiplyMatrices(this.bones[n].matrixWorld, this.inverses[i]), i));
    const hidden = name === "gather" || name === "sit";
    put(hidden ? m.makeScale(0, 0, 0) : this.axe.matrixWorld, joints.length);
    put(this.log.matrixWorld, joints.length + 1);
    put(this.trail(name, share), joints.length + 2);
  }

  /** The joint of the capes: it goes with the chest, and lifts and sways behind him as he steps. */
  private trail(name: ClipName, share: number): THREE.Matrix4 {
    const names = this.people.file.joints, chest = names.indexOf("spine_03");
    const rest = new THREE.Vector3().setFromMatrixPosition(this.inverses[chest].clone().invert());
    const moving = name === "walk" || name === "carry" ? 1 : name === "run" ? 2.4 : 0, turn = share * Math.PI * 2;
    // round a line across the shoulders
    const swing = new THREE.Matrix4().makeTranslation(rest.x, rest.y + 0.12, rest.z - 0.08)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(moving * (0.16 + 0.09 * Math.sin(turn * 2)), 0, moving * 0.09 * Math.sin(turn))))
      .multiply(new THREE.Matrix4().makeTranslation(-rest.x, -rest.y - 0.12, -rest.z + 0.08));
    return new THREE.Matrix4().multiplyMatrices(this.bones.spine_03.matrixWorld, this.inverses[chest]).multiply(swing);
  }

  /** How far a foot travels in one cycle of `name`, in metres: two steps. */
  stride(name: ClipName): number {
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < 16; i++) {
      this.pose(name, i / 16);
      const z = new THREE.Vector3().setFromMatrixPosition(this.bones.foot_l.matrixWorld).z;
      low = Math.min(low, z);
      high = Math.max(high, z);
    }
    return 2 * (high - low);
  }

  private pose(name: ClipName, share: number): void {
    const [source] = CLIPS[name], clip = this.people.clip(this.sex, source);
    this.mixer.stopAllAction();
    this.mixer.clipAction(clip).play();
    this.mixer.setTime(Math.min(clip.duration * 0.999, share * clip.duration));
    if (!BENT.has(name) && this.stance.upright) this.straight();
    else if (!BENT.has(name)) {
      const still = this.people.clip(this.sex, "idle").tracks;
      for (const [joint, part] of UPRIGHT) {
        const track = still.find((t) => t.name === `${joint}.quaternion`)!;
        this.bones[joint].quaternion.slerp(new THREE.Quaternion().fromArray(track.values as unknown as number[]), part);
      }
      // the head up, looking ahead
      this.root.updateMatrixWorld(true);
      const neck = this.bones.neck_01, side = new THREE.Vector3(1, 0, 0);
      const above = neck.parent!.getWorldQuaternion(new THREE.Quaternion());
      neck.quaternion.premultiply(above.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(side, -0.38)).multiply(above));
    }
    if (source === "idle" && this.stance.hero) this.atEase();
    // the player's own person: chin up (his face is seen from above) and wide gestures, read from far
    if (this.stance.hero) {
      if (!BENT.has(name)) this.bend("Head", -0.32);
      const wave = Math.sin(share * Math.PI);
      if (name === "swing") this.bend("spine_02", -0.3 + 0.75 * (0.5 - 0.5 * Math.cos(share * Math.PI * 2)));
      if (name === "gather") this.bend("spine_02", 0.45 * wave);
    }
    // the one at rest looks up a little, towards who looks at him
    if (name === "idle" && this.stance.still) this.bend("Head", -0.2);
    if (this.shape.stoop && name !== "sit") {
      this.bend("spine_02", this.shape.stoop);
      this.bend("neck_01", -this.shape.stoop * 0.8);
    }
    this.root.updateMatrixWorld(true);
    if (name === "idle" && !this.stance.hero) this.stance.upright ? this.atEase() : this.ease();
    if (this.stance.ease && !BENT.has(name)) {
      this.bend("Head", -0.27);
      for (const [side, turn] of [["l", -0.13], ["r", 0.13]] as const) this.close(`upperarm_${side}`, turn);
    }
    // the log rests on the left shoulder, across it from back to front
    const shoulder = this.local("upperarm_l"), along = new THREE.Vector3(0.45, -0.12, 0.88).normalize();
    this.log.position.set(shoulder.x - 0.03, shoulder.y + 0.2, shoulder.z - 0.09);
    this.log.lookAt(this.world(this.log.position.clone().add(along)));
    this.axe.scale.setScalar(1);
    if (name === "swing") this.stroke(share);
    else if (name === "hammer") this.strike(share);
    else {
      if (name === "carry") this.shoulderLoad(along);
      const standing = name === "idle" || name === "walk" || name === "run";
      if (standing && (name === "idle" || !this.stance.still)) this.hold(name !== "idle");
      this.haft(standing || name === "carry" ? this.stance.tool : undefined);
      this.axe.scale.setScalar(standing && this.stance.stow ? 0.001 : 1);
      if (standing && this.stance.grip) this.twoHands(this.stance.grip);
    }
    this.root.updateMatrixWorld(true);
  }

  /** The back, neck and head as the file binds them: upright, the chest open, the head over the shoulders. */
  private straight(): void {
    const file = this.people.file.sexes[this.sex]!.joints, names = this.people.file.joints;
    for (const joint of ["pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "Head"]) {
      this.bones[joint].quaternion.slerp(new THREE.Quaternion().fromArray(file[names.indexOf(joint)].quaternion), 0.9);
    }
  }

  /** Turns a bone around the forward axis of the body: brings a hanging arm to the side. */
  private close(joint: string, angle: number): void {
    this.root.updateMatrixWorld(true);
    const bone = this.bones[joint], above = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);
    bone.quaternion.premultiply(above.clone().invert().multiply(turn).multiply(above));
  }

  /** The pack's idle crouches wide, as before a fight: at rest the feet are under the hips and the knees nearly straight. */
  private atEase(): void {
    this.root.updateMatrixWorld(true);
    const b = this.bones, at = (bone: THREE.Bone) => new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
    const long = at(b.thigh_l).distanceTo(at(b.calf_l)) + at(b.calf_l).distanceTo(at(b.foot_l));
    const flat = ["l", "r"].map((side) => b[`foot_${side}`].getWorldQuaternion(new THREE.Quaternion()));
    // where the feet stand now: the hips rise over them
    const ground = [this.local("foot_l").y, this.local("foot_r").y];
    // the hips up, as high as almost straight legs carry them
    const hips = at(b.pelvis);
    hips.y += at(b.foot_l).y + long * 0.994 - at(b.thigh_l).y;
    b.pelvis.position.copy(b.pelvis.parent!.worldToLocal(hips));
    this.root.updateMatrixWorld(true);
    for (const [i, side] of ["l", "r"].entries()) {
      const thigh = this.local(`thigh_${side}`);
      const under = new THREE.Vector3(thigh.x + Math.sign(thigh.x) * 0.07, Math.min(ground[0], ground[1]), thigh.z - 0.02);
      reach(b[`thigh_${side}`], b[`calf_${side}`], b[`foot_${side}`], this.world(under), new THREE.Vector3(0, 0, 1));
      const end = b[`foot_${side}`];
      end.quaternion.copy(end.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i ? -0.16 : 0.16)).multiply(flat[i]));
      this.root.updateMatrixWorld(true);
    }
  }

  /** Turns a bone around the sideways axis of the body: forwards when positive. */
  private bend(joint: string, angle: number): void {
    this.root.updateMatrixWorld(true);
    const bone = this.bones[joint], above = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
    bone.quaternion.premultiply(above.clone().invert().multiply(turn).multiply(above));
  }

  /** Standing at ease: feet under the hips, the weight on the left leg, the right foot a little forward and free. */
  private ease(): void {
    this.root.updateMatrixWorld(true);
    const b = this.bones, hips = { l: this.local("thigh_l"), r: this.local("thigh_r") };
    const feet = (["l", "r"] as const).map((s) => {
      const foot = this.local(`foot_${s}`);
      return [s, new THREE.Vector3(hips[s].x * (s === "l" ? 0.95 : 1.3), foot.y, s === "l" ? -0.01 : 0.13)] as const;
    });
    b.pelvis.position.add(new THREE.Vector3(0.025, 0, 0).applyQuaternion(b.root.quaternion.clone().invert()));
    this.root.updateMatrixWorld(true);
    for (const [s, target] of feet) {
      reach(b[`thigh_${s}`], b[`calf_${s}`], b[`foot_${s}`], this.world(target), new THREE.Vector3(s === "l" ? 0.1 : -0.25, 0, 1));
      this.root.updateMatrixWorld(true);
    }
  }

  /** The left hand on the haft, `grip` metres from the right one towards its butt. */
  private twoHands(grip: number): void {
    this.root.updateMatrixWorld(true);
    const way = new THREE.Vector3(0, 0, 1).applyQuaternion(this.axe.quaternion), b = this.bones;
    const at = this.axe.position.clone().addScaledVector(way, -grip);
    reach(b.upperarm_l, b.lowerarm_l, b.hand_l, this.world(at), new THREE.Vector3(1, -0.4, -0.4));
  }

  /** The hands of the stance, each from its shoulder. */
  private hold(moving: boolean): void {
    this.root.updateMatrixWorld(true);
    // which leg is forward now: a hanging hand goes with the other one
    const lead = moving ? this.local("foot_r").z - this.local("foot_l").z : 0;
    for (const [side, at] of [["r", this.stance.r], ["l", this.stance.l]] as const) {
      if (!at) continue;
      const b = this.bones, target = this.local(`upperarm_${side}`).add(new THREE.Vector3().fromArray(at)), x = side === "r" ? -1 : 1;
      // (a hand that holds something high stays on it)
      if (at[1] < -0.33 && !this.stance.stow) target.z -= x * THREE.MathUtils.clamp(lead * 0.4, -0.2, 0.2) * (this.stance.upright ? 0.4 : 1);
      reach(b[`upperarm_${side}`], b[`lowerarm_${side}`], b[`hand_${side}`], this.world(target), new THREE.Vector3(this.stance.upright ? x * 0.15 : x, -0.3, -0.6));
      this.root.updateMatrixWorld(true);
    }
  }

  private local(joint: string): THREE.Vector3 {
    return this.body.worldToLocal(new THREE.Vector3().setFromMatrixPosition(this.bones[joint].matrixWorld));
  }

  private world(v: THREE.Vector3): THREE.Vector3 {
    return v.clone().applyMatrix4(this.body.matrixWorld);
  }

  /** The left hand on top of the front of the load, the right hand low with the tool, swinging with the step. */
  private shoulderLoad(along: THREE.Vector3): void {
    const b = this.bones, grip = this.log.position.clone().addScaledVector(along, 0.27).add(new THREE.Vector3(0.02, 0.115, -0.01));
    reach(b.upperarm_l, b.lowerarm_l, b.hand_l, this.world(grip), new THREE.Vector3(0.8, -0.6, 0.2));
    const swing = this.local("hand_r"), right = this.local("upperarm_r");
    const low = new THREE.Vector3(right.x - 0.2, right.y - 0.5, -0.02 + swing.z * 0.35);
    reach(b.upperarm_r, b.lowerarm_r, b.hand_r, this.world(low), new THREE.Vector3(-0.7, 0, -0.7));
  }

  /** Both hands bring the tool from over the right shoulder down in front (our own stroke: the pack's lunge falls over). */
  private stroke(share: number): void {
    const b = this.bones, down = 0.5 - 0.5 * Math.cos(share * Math.PI * 2);
    // (the player lifts it higher and brings it lower)
    const [top, low] = this.stance.hero ? [1.78, 0.72] : [1.5, 0.95];
    const grip = new THREE.Vector3(-0.2, top, 0.12).lerp(new THREE.Vector3(-0.06, low, 0.42), down);
    const way = new THREE.Vector3(-0.35, 0.75, -0.55).lerp(new THREE.Vector3(0, -0.45, 0.9), down).normalize();
    reach(b.upperarm_r, b.lowerarm_r, b.hand_r, this.world(grip), new THREE.Vector3(-0.9, -0.2, -0.2));
    reach(b.upperarm_l, b.lowerarm_l, b.hand_l, this.world(grip.clone().addScaledVector(way, 0.2)), new THREE.Vector3(0.9, -0.4, 0));
    this.axe.position.copy(grip.clone().addScaledVector(way, 0.08));
    this.axe.lookAt(this.world(this.axe.position.clone().add(way)));
  }

  /** One hand lifts the hammer beside the head and lets it fall fast; the other holds the piece low in front. */
  private strike(share: number): void {
    const b = this.bones, up = share < 0.7 ? Math.sin(share / 0.7 * Math.PI / 2) : 1 - ((share - 0.7) / 0.3) ** 2;
    this.bend("spine_02", 0.3 - 0.3 * up);
    this.root.updateMatrixWorld(true);
    const grip = new THREE.Vector3(-0.1, 0.98, 0.34).lerp(new THREE.Vector3(-0.32, 1.62, 0.02), up);
    const way = new THREE.Vector3(0.1, -0.35, 0.93).lerp(new THREE.Vector3(-0.15, 0.8, -0.58), up).normalize();
    reach(b.upperarm_r, b.lowerarm_r, b.hand_r, this.world(grip), new THREE.Vector3(-0.9, -0.3, -0.2));
    reach(b.upperarm_l, b.lowerarm_l, b.hand_l, this.world(new THREE.Vector3(0.1, 0.96, 0.4)), new THREE.Vector3(0.9, -0.5, 0));
    this.axe.position.copy(grip.clone().addScaledVector(way, 0.07));
    this.axe.lookAt(this.world(this.axe.position.clone().add(way)));
  }

  /** The haft goes through the palm of the right hand (beyond the wrist, along the forearm). */
  private haft(way = [0.45, -0.38, 0.8]): void {
    this.root.updateMatrixWorld(true);
    const wrist = this.local("hand_r"), palm = wrist.clone().addScaledVector(wrist.clone().sub(this.local("lowerarm_r")).normalize(), 0.085);
    this.axe.position.copy(palm);
    this.axe.quaternion.identity();
    this.axe.lookAt(this.world(palm.clone().add(new THREE.Vector3().fromArray(way))));
    this.axe.rotateZ(-0.3); // the flat of the blade towards the eye
  }
}
