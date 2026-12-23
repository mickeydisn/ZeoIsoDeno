/** Two-bone reach: turns `top` and `mid` so that `end` comes to `target`, the middle joint bent towards `pole`. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);

/** Turns `bone` so that the direction `from` becomes `to` (both in world space). */
function aim(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3): void {
  const turn = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize());
  const world = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(turn);
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  bone.updateMatrixWorld(true);
}

export function reach(top: THREE.Object3D, mid: THREE.Object3D, end: THREE.Object3D, target: THREE.Vector3, pole: THREE.Vector3): void {
  const a = at(top), b = at(mid), upper = a.distanceTo(b), lower = b.distanceTo(at(end));
  const to = target.clone().sub(a), far = THREE.MathUtils.clamp(to.length(), Math.abs(upper - lower) + 1e-3, upper + lower - 1e-3);
  to.normalize();
  const side = pole.clone().addScaledVector(to, -pole.dot(to)).normalize();
  const cos = THREE.MathUtils.clamp((upper * upper + far * far - lower * lower) / (2 * upper * far), -1, 1);
  const elbow = a.clone().addScaledVector(to, upper * cos).addScaledVector(side, upper * Math.sqrt(1 - cos * cos));
  aim(top, b.sub(a), elbow.sub(a));
  const from = at(mid);
  aim(mid, at(end).sub(from), a.addScaledVector(to, far).sub(from));
}
