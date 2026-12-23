/** The survivor's head: a few days of beard on the jaw, short messy hair (the woman keeps hers tied). */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** The head with its jaw and upper lip shaded by the beard growing. */
export function stubble(head: THREE.BufferGeometry, eyes: THREE.BufferGeometry): THREE.BufferGeometry {
  eyes.computeBoundingBox();
  const eye = eyes.boundingBox!.getCenter(new THREE.Vector3());
  const g = head.clone(), p = g.getAttribute("position"), c = g.getAttribute("color") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)), down = eye.y - p.getY(i);
    const mouth = x < 0.024 && Math.abs(down - 0.072) < 0.008;
    const grown = THREE.MathUtils.smoothstep(down - Math.max(0, x - 0.04) * -0.8, 0.045, 0.075) * (down < 0.17 && p.getZ(i) > eye.z - 0.09 && !mouth ? 1 : 0);
    // a little darker and greyer, in grains
    const k = 1 - grown * (0.2 + 0.14 * Math.abs(Math.sin(p.getX(i) * 610) * Math.sin(p.getY(i) * 530)));
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return g;
}

/** Short hair in uneven tufts, sweeping a little to one side, the forehead left free. */
export function tousled(source: THREE.BufferGeometry, eyes: THREE.BufferGeometry): THREE.BufferGeometry {
  eyes.computeBoundingBox();
  const eye = eyes.boundingBox!.getCenter(new THREE.Vector3());
  const g = source.clone(), p = g.getAttribute("position") as THREE.BufferAttribute, n = g.getAttribute("normal");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), high = THREE.MathUtils.smoothstep(y, eye.y, eye.y + 0.08);
    const k = high * (0.004 + 0.022 * Math.abs(Math.sin(x * 120 + z * 60) * Math.sin(z * 105 - y * 40)));
    const brow = z > eye.z - 0.03 && y < eye.y + 0.045 ? 0.02 : 0;
    p.setXYZ(i, x + n.getX(i) * k + k * 0.35, y + n.getY(i) * k + brow, z + n.getZ(i) * k);
  }
  return g;
}
