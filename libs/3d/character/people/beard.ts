/** A short full beard cut out of the head: the jaw, chin and upper lip pushed out, the mouth left open. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export function beard(head: THREE.BufferGeometry, eyes: THREE.BufferGeometry): THREE.BufferGeometry {
  eyes.computeBoundingBox();
  const eye = eyes.boundingBox!.getCenter(new THREE.Vector3());
  const P = head.getAttribute("position"), N = head.getAttribute("normal"), index = head.index!.array;
  const hairy = (i: number) => {
    const x = Math.abs(P.getX(i)), down = eye.y - P.getY(i), z = P.getZ(i) - eye.z;
    const mouth = x < 0.018 && Math.abs(down - 0.074) < 0.004;
    // higher on the cheeks near the ears (side whiskers), lower under the nose
    return down > 0.048 - Math.max(0, x - 0.035) * 0.9 && down < 0.165 && z > -0.085 && !mouth;
  };
  const kept: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t], index[t + 1], index[t + 2]];
    if (tri.every(hairy)) kept.push(...tri);
  }
  const g = head.clone(), p = g.getAttribute("position") as THREE.BufferAttribute;
  for (const i of new Set(kept)) {
    const down = eye.y - P.getY(i), thick = 0.026 + 0.014 * Math.abs(Math.sin(P.getX(i) * 300 + P.getY(i) * 240));
    const longer = Math.max(0, down - 0.09) * 1.7;
    p.setXYZ(i, P.getX(i) + N.getX(i) * thick, P.getY(i) + N.getY(i) * thick - longer, P.getZ(i) + N.getZ(i) * thick + longer * 0.3);
  }
  g.setIndex(kept);
  return g;
}
