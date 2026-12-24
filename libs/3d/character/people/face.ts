/**
 * A painted face on the head: the front of the head, a hair above its skin, its texture coordinates taken straight
 * from the front and set on the eyes (the sheet puts them at 45 % of the height, 30 % of the width apart).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export function faceShell(head: THREE.BufferGeometry, eyes: THREE.BufferGeometry): THREE.BufferGeometry {
  eyes.computeBoundingBox();
  const box = eyes.boundingBox!, eye = box.getCenter(new THREE.Vector3());
  // the box goes from the outer corner to the outer corner: about 1.35 times the distance of the pupils
  const side = (box.max.x - box.min.x) / 1.35 / 0.3;
  const P = head.getAttribute("position"), N = head.getAttribute("normal"), index = head.index!.array, kept: number[] = [];
  const front = (i: number) => N.getZ(i) > 0.15 && P.getZ(i) > eye.z - 0.09 && Math.abs(P.getX(i) - eye.x) < side / 2 && P.getY(i) > eye.y - side * 0.55;
  for (let t = 0; t < index.length; t += 3) {
    if ([index[t], index[t + 1], index[t + 2]].every(front)) kept.push(index[t], index[t + 1], index[t + 2]);
  }
  const g = head.clone(), p = g.getAttribute("position") as THREE.BufferAttribute, uv = g.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    // flipY is false on the loaded textures: v goes down
    uv.setXY(i, 0.5 + (P.getX(i) - eye.x) / side, 0.45 - (P.getY(i) - eye.y) / side);
    p.setXYZ(i, P.getX(i) + N.getX(i) * 0.002, P.getY(i) + N.getY(i) * 0.002, P.getZ(i) + N.getZ(i) * 0.002);
  }
  g.setIndex(kept);
  return g;
}
