/** Poses the arms (kits/armParts.ts) between where they take and where they set down. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { armBase, armClaw, armFore, armUpper, SHOULDER } from "@iso-engine/generator/voxelBuilding/kits/armParts.ts";
import type { Primitive } from "@iso-engine/asset/voxelEnv/types.ts";

/** The instanced parts, in the order `poseArm` takes them: base, upper arm, fore arm, claw. */
export const armParts = (): [string, () => Primitive[]][] => [["arm-base", armBase], ["arm-upper", armUpper], ["arm-fore", armFore], ["arm-claw", armClaw]];

const Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), dir = new THREE.Vector3(), size = new THREE.Vector3();

/** A limb drawn one tile long ahead, stretched from `a` to `b`, `thick` times as thick. */
function limb(mesh: THREE.InstancedMesh, i: number, a: THREE.Vector3, b: THREE.Vector3, thick: number): void {
  dir.subVectors(b, a);
  const len = dir.length();
  q.setFromUnitVectors(Z, dir.normalize());
  mesh.setMatrixAt(i, m.compose(a, q, size.set(thick, thick, len)));
}

/**
 * Arm `i`, `k` from 0 (over `from`) to 1 (over `to`): the base turns, the elbow bends, the claw goes down at both
 * ends. `big` thickens it. Returns where the claw holds a piece.
 */
export function poseArm(parts: THREE.InstancedMesh[], i: number, foot: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, k: number, big = 1.4): THREE.Vector3 {
  // round the foot, not through it: the far arm swings over its own base and the belt
  const hand = from.clone().lerp(to, k);
  hand.y += Math.sin(k * Math.PI) * 0.35 + 0.18 * big;
  const shoulder = foot.clone().setY(foot.y + SHOULDER * big);
  const elbow = shoulder.clone().add(hand).multiplyScalar(0.5);
  elbow.y += 0.3 * big;
  q.setFromAxisAngle(UP, Math.atan2(hand.x - foot.x, hand.z - foot.z));
  parts[0].setMatrixAt(i, m.compose(foot, q, size.setScalar(big)));
  parts[3].setMatrixAt(i, m.compose(hand, q, size.setScalar(big)));
  limb(parts[1], i, shoulder, elbow, big);
  limb(parts[2], i, elbow, hand, big);
  return hand.setY(hand.y - 0.17 * big);
}
