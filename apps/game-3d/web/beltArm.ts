/** Poses the arms (kits/armParts.ts) between where they take and where they set down. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { armBase, armClaw, armFore, armUpper, SHOULDER } from "@iso-engine/generator/voxelBuilding/kits/armParts.ts";
import type { Primitive } from "@iso-engine/asset/voxelEnv/types.ts";

/** The instanced parts, in the order `poseArm` takes them: base, upper arm, fore arm, claw. */
export const armParts = (): [string, () => Primitive[]][] => [["arm-base", armBase], ["arm-upper", armUpper], ["arm-fore", armFore], ["arm-claw", armClaw]];

const Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), dir = new THREE.Vector3(), size = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

/** A limb drawn one tile long ahead, stretched from `a` to `b`. */
function limb(mesh: THREE.InstancedMesh, i: number, a: THREE.Vector3, b: THREE.Vector3): void {
  dir.subVectors(b, a);
  const len = dir.length();
  q.setFromUnitVectors(Z, dir.normalize());
  mesh.setMatrixAt(i, m.compose(a, q, size.set(1, 1, len)));
}

/** Arm `i`, `k` from 0 (over `from`) to 1 (over `to`): the base turns, the elbow bends, the claw goes down at both ends. */
export function poseArm(parts: THREE.InstancedMesh[], i: number, foot: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, k: number): void {
  const hand = from.clone().lerp(to, k);
  hand.y += Math.sin(k * Math.PI) * 0.22 + 0.16;
  const shoulder = foot.clone().setY(foot.y + SHOULDER);
  const elbow = shoulder.clone().add(hand).multiplyScalar(0.5);
  elbow.y += 0.26;
  q.setFromAxisAngle(UP, Math.atan2(hand.x - foot.x, hand.z - foot.z));
  parts[0].setMatrixAt(i, m.compose(foot, q, one));
  parts[3].setMatrixAt(i, m.compose(hand, q, one));
  limb(parts[1], i, shoulder, elbow);
  limb(parts[2], i, elbow, hand);
}
