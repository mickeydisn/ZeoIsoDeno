/**
 * The gestures of the skeleton on joints of other proportions: each bone turns as the skeleton's does (from where the
 * skeleton binds it, whatever the angle the man was drawn with), and the joints follow from the hips out.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { People } from "../load.ts";
import type { Sex } from "../format.ts";
import type { ClipName, Poser } from "../poser.ts";
import type { Sheet } from "./files.ts";

/** [joint, its parent, the joint its bone points to when the rest angle differs]; parents first. */
const BONES: [string, string | null, string?][] = [
  ["pelvis", null], ["spine_01", "pelvis"], ["spine_02", "spine_01"], ["spine_03", "spine_02"], ["neck_01", "spine_03"], ["Head", "neck_01"],
  ...["l", "r"].flatMap((s): [string, string, string?][] => [
    [`clavicle_${s}`, "spine_03"], [`upperarm_${s}`, `clavicle_${s}`, `lowerarm_${s}`], [`lowerarm_${s}`, `upperarm_${s}`, `hand_${s}`],
    [`hand_${s}`, `lowerarm_${s}`], [`thigh_${s}`, "pelvis", `calf_${s}`], [`calf_${s}`, `thigh_${s}`, `foot_${s}`],
    [`foot_${s}`, `calf_${s}`], [`ball_${s}`, `foot_${s}`],
  ]),
];

export class Retarget {
  /** The pack's joints at rest: place and turn. */
  private bind = new Map<string, { at: THREE.Vector3; turn: THREE.Quaternion }>();
  /** From the angle of the picture to the angle of the pack, bone by bone. */
  private drawn = new Map<string, THREE.Quaternion>();
  private rest = new Map<string, THREE.Vector3>();
  /** Length of his legs against the pack's: the stride follows. */
  readonly legs: number;

  constructor(people: People, sex: Sex, private sheet: Sheet, private poser: Poser) {
    const file = people.file.sexes[sex]!.joints, scale = new THREE.Vector3();
    people.file.joints.forEach((name, i) => {
      const at = new THREE.Vector3(), turn = new THREE.Quaternion();
      new THREE.Matrix4().fromArray(file[i].inverse).invert().decompose(at, turn, scale);
      this.bind.set(name, { at, turn });
    });
    for (const [name] of BONES) this.rest.set(name, new THREE.Vector3().fromArray(sheet.file.joints[name]));
    for (const [name, parent, next] of BONES) {
      const way = (map: (n: string) => THREE.Vector3) => map(next!).clone().sub(map(name)).normalize();
      const fix = next
        ? new THREE.Quaternion().setFromUnitVectors(way((n) => this.rest.get(n)!), way((n) => this.bind.get(n)!.at))
        // a hand goes on as its forearm does
        : name.startsWith("hand_") ? this.drawn.get(parent!)!.clone() : new THREE.Quaternion();
      this.drawn.set(name, fix);
    }
    this.legs = this.rest.get("pelvis")!.y / this.bind.get("pelvis")!.at.y;
  }

  /** As `Poser.write`, for his joints ("@tool" among them) and then the log. */
  write(name: ClipName, share: number, out: Float32Array, at: number): void {
    const held = this.poser.take(name, share);
    const turns = new Map<string, THREE.Quaternion>(), places = new Map<string, THREE.Vector3>();
    const where = new THREE.Vector3(), turn = new THREE.Quaternion(), scale = new THREE.Vector3();
    for (const [joint, parent] of BONES) {
      const bone = this.poser.bones[joint], bind = this.bind.get(joint)!;
      bone.matrixWorld.decompose(where, turn, scale);
      turns.set(joint, turn.clone().multiply(bind.turn.clone().invert()).multiply(this.drawn.get(joint)!));
      if (!parent) {
        places.set(joint, where.clone().sub(bind.at).multiplyScalar(this.legs).add(this.rest.get(joint)!));
      } else {
        const off = this.rest.get(joint)!.clone().sub(this.rest.get(parent)!).applyQuaternion(turns.get(parent)!);
        places.set(joint, off.add(places.get(parent)!));
      }
    }
    // the soles on the ground, unless he leaves it
    let down = 0;
    if (name !== "jump" && name !== "sit") {
      down = this.rest.get("ball_l")!.y - Math.min(places.get("ball_l")!.y, places.get("ball_r")!.y);
      for (const p of places.values()) p.y += down;
    }
    const matrix = new THREE.Matrix4(), back = new THREE.Matrix4();
    const put = (m: THREE.Matrix4, i: number) => {
      const e = m.elements;
      for (let row = 0; row < 3; row++) out.set([e[row], e[row + 4], e[row + 8], e[row + 12]], at + i * 12 + row * 4);
    };
    const names = this.sheet.file.names;
    for (const [joint] of BONES) {
      const rest = this.rest.get(joint)!;
      matrix.makeRotationFromQuaternion(turns.get(joint)!).setPosition(places.get(joint)!);
      put(matrix.multiply(back.makeTranslation(-rest.x, -rest.y, -rest.z)), names.indexOf(joint));
    }
    // the tool sits in his closed hand, turned as the skeleton holds it
    const grip = new THREE.Vector3().fromArray(this.sheet.file.grip).sub(this.rest.get("hand_r")!)
      .applyQuaternion(turns.get("hand_r")!).add(places.get("hand_r")!);
    held.tool.matrixWorld.decompose(where, turn, scale);
    const hidden = name === "gather" || name === "sit";
    put(hidden ? matrix.makeScale(0, 0, 0) : matrix.compose(grip, turn, scale), names.indexOf("@tool"));
    // the log stays on his left shoulder, wherever that is on him
    const shoulder = places.get("upperarm_l")!.clone().sub(where.setFromMatrixPosition(this.poser.bones.upperarm_l.matrixWorld));
    put(matrix.copy(held.log.matrixWorld).premultiply(back.makeTranslation(shoulder.x, shoulder.y, shoulder.z)), names.length);
  }
}
