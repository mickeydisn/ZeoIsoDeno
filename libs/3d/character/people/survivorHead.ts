/** The survivor's head: a young face with big calm eyes, a shade of beard, short hair (the woman keeps hers tied). */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** The head with a small nose and a quiet smile; a man's jaw and upper lip shaded by the beard growing. */
export function stubble(head: THREE.BufferGeometry, eyes: THREE.BufferGeometry, woman = false): THREE.BufferGeometry {
  eyes.computeBoundingBox();
  const eye = eyes.boundingBox!.getCenter(new THREE.Vector3());
  const g = head.clone(), p = g.getAttribute("position"), c = g.getAttribute("color") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)), down = eye.y - p.getY(i);
    const mouth = x < 0.028 && Math.abs(down - 0.072) < 0.011;
    const grown = THREE.MathUtils.smoothstep(down - Math.max(0, x - 0.04) * -0.8, 0.045, 0.075) * (!woman && down < 0.17 && p.getZ(i) > eye.z - 0.09 && !mouth ? 1 : 0);
    // a little darker and greyer, in grains
    const k = 1 - grown * (0.06 + 0.06 * Math.abs(Math.sin(p.getX(i) * 610) * Math.sin(p.getY(i) * 530)));
    // lighter and rosier than the villagers
    // a light mouth: no dark line between the lips
    const lip = mouth && p.getZ(i) > eye.z - 0.05 ? 1.18 : 1;
    c.setXYZ(i, c.getX(i) * k * 1.55 * lip, c.getY(i) * k * 1.5 * lip, c.getZ(i) * k * 1.48 * lip);
    // the corners of the mouth a little up: a quiet smile
    const corner = Math.max(0, 1 - Math.hypot(x - 0.025, down - 0.072) / 0.022);
    // a small straight nose
    const nose = Math.max(0, 1 - Math.hypot(x / 1.4, down - 0.038) / 0.026);
    if (p.getZ(i) > eye.z) p.setZ(i, p.getZ(i) - 0.015 * nose);
    if (p.getZ(i) > eye.z - 0.05) p.setY(i, p.getY(i) + (woman ? 0.016 : 0.009) * corner);
  }
  // a rounder, younger face: wider at the cheeks, a shorter chin
  const at = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const down = eye.y - at.getY(i);
    if (down < 0 || down > 0.14 || at.getZ(i) < eye.z - 0.09) continue;
    at.setX(i, at.getX(i) * (1 + 0.09 * Math.max(0, 1 - Math.abs(down - 0.06) / 0.07)));
    at.setY(i, at.getY(i) + 0.012 * THREE.MathUtils.smoothstep(down, 0.06, 0.11));
  }
  return g;
}

/** Big calm eyes, as in the drawing: each grown about its own centre, the brows lifted (no scowl). */
export function open(eyes: THREE.BufferGeometry, by = 1.3): THREE.BufferGeometry {
  const g = eyes.clone(), p = g.getAttribute("position") as THREE.BufferAttribute, sum = [0, 0].map(() => ({ at: new THREE.Vector3(), n: 0 }));
  const side = (i: number) => sum[p.getX(i) > 0 ? 0 : 1];
  for (let i = 0; i < p.count; i++) side(i).at.add(new THREE.Vector3().fromBufferAttribute(p, i)), side(i).n++;
  for (const s of sum) s.at.divideScalar(s.n || 1);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const c = side(i).at;
    v.fromBufferAttribute(p, i).sub(c).multiplyScalar(by);
    // wider open than tall: awake, not staring
    v.y *= 1.3;
    v.add(c);
    p.setXYZ(i, v.x, v.y, v.z + 0.002);
  }
  return g;
}

/** Thin brows, lifted and level: the face of the drawing is at peace. */
export function calm(brows: THREE.BufferGeometry): THREE.BufferGeometry {
  brows.computeBoundingBox();
  const mid = brows.boundingBox!.getCenter(new THREE.Vector3());
  const g = brows.clone(), p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    // the inner ends a little lower than the rest: raised, they look worried
    const inner = Math.max(0, 1 - Math.abs(p.getX(i)) / 0.04);
    p.setY(i, mid.y + (p.getY(i) - mid.y) * 0.25 + 0.01 - 0.011 * inner);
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
    const k = high * (0.003 + 0.012 * Math.abs(Math.sin(x * 120 + z * 60) * Math.sin(z * 105 - y * 40)));
    const brow = z > eye.z - 0.03 && y < eye.y + 0.045 ? 0.02 : 0;
    p.setXYZ(i, x + n.getX(i) * k + k * 0.35, y + n.getY(i) * k + brow, z + n.getZ(i) * k);
  }
  return g;
}
