/** What the clothes cover is not drawn: the skin would show through them in patches. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** Where a joint is in the rest pose. */
export type Rest = (joint: string) => THREE.Vector3;

/** Only the triangles whose three corners are `shown`. */
function keep(source: THREE.BufferGeometry, shown: (x: number, y: number, z: number) => boolean): THREE.BufferGeometry {
  const p = source.getAttribute("position"), index = source.index!.array, kept: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t], index[t + 1], index[t + 2]];
    if (tri.some((i) => shown(p.getX(i), p.getY(i), p.getZ(i)))) kept.push(...tri);
  }
  const g = source.clone();
  g.setIndex(kept);
  return g;
}

/** The arms out of the sleeves (`long`: down to the wrists). The rest pose has the arms spread along x. */
export function bareArms(arms: THREE.BufferGeometry, rest: Rest, long: boolean): THREE.BufferGeometry {
  const shoulder = Math.abs(rest("upperarm_l").x), elbow = Math.abs(rest("lowerarm_l").x), wrist = Math.abs(rest("hand_l").x);
  const from = long ? elbow + (wrist - elbow) * 0.86 : shoulder + (elbow - shoulder) * 0.62;
  return keep(arms, (x) => Math.abs(x) > from);
}

/** The head and the neck, with the V of an open collar; the rest of the chest is under the tunic. */
export function bareHead(head: THREE.BufferGeometry, rest: Rest, open: boolean): THREE.BufferGeometry {
  const neck = rest("neck_01").y;
  return keep(head, (x, y, z) => y > neck + 0.02 || (open && z > 0 && Math.abs(x) < (y - neck + 0.12) * 0.35));
}

/** A woman's tunic falls straight from the shoulders: the chest is not shaped. */
export function straight(tunic: THREE.BufferGeometry, rest: Rest): THREE.BufferGeometry {
  const chest = rest("spine_03"), waist = rest("pelvis").y + 0.15;
  const g = tunic.clone(), p = g.getAttribute("position") as THREE.BufferAttribute, n = g.getAttribute("normal") as THREE.BufferAttribute;
  const front = chest.z + 0.115, way = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < waist || p.getZ(i) < chest.z + 0.06) continue;
    p.setZ(i, Math.min(p.getZ(i), front));
    way.set(n.getX(i) * 0.3, n.getY(i) * 0.2, 1).normalize();
    n.setXYZ(i, way.x, way.y, way.z);
  }
  return g;
}
