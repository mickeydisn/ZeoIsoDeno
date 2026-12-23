// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/**
 * The far shape of a spiky plant (grass, fern, agave, palm), which a ball of leaves would not look like:
 * its own triangles, one in `k` so that at most `most` are left. Same silhouette, same colours.
 */
export function thinned(g: THREE.BufferGeometry, most: number): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g;
  const count = src.getAttribute("position").count / 3, k = Math.max(1, Math.ceil(count / most));
  const out = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "color"]) {
    const a = src.getAttribute(name), kept: number[] = [];
    for (let t = 0; t < count; t += k) for (let i = t * 3; i < t * 3 + 3; i++) kept.push(a.getX(i), a.getY(i), a.getZ(i));
    out.setAttribute(name, new THREE.Float32BufferAttribute(kept, 3));
  }
  out.computeBoundingSphere();
  return out;
}
