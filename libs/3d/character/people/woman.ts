/** A woman wears the lumberjack's clothes on her own body. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/**
 * Her tunic falls straight from the shoulders: the chest is not shaped. Between the waist and `top`, nothing of
 * `tunic` (the tunic itself, or the skin under it, `front` a little further back) comes farther than the flat front.
 */
export function straight(tunic: THREE.BufferGeometry, chest: THREE.Vector3, pelvis: THREE.Vector3, front = 0.115, top = Infinity): THREE.BufferGeometry {
  const g = tunic.clone(), p = g.getAttribute("position") as THREE.BufferAttribute, n = g.getAttribute("normal") as THREE.BufferAttribute;
  const way = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < pelvis.y + 0.15 || p.getY(i) > top || p.getZ(i) < chest.z + front - 0.055) continue;
    p.setZ(i, Math.min(p.getZ(i), chest.z + front));
    way.set(n.getX(i) * 0.3, n.getY(i) * 0.2, 1).normalize();
    n.setXYZ(i, way.x, way.y, way.z);
  }
  return g;
}
