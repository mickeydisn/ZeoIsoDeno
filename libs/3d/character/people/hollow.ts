/**
 * The hollows of a person, baked once a look into the vertex colours: what has something above or in front of it is
 * darker (under the beard, the arms, the belt, in the folds and the wraps).
 */
// @ts-types="npm:@types/three@0.128.0"
import type * as THREE from "three";

/** Size of a cell of the occupancy grid, and how much one covered probe darkens (metres). */
const CELL = 0.035, DARK = 0.17;
/** Probes from a vertex: [along its normal, straight up]. */
const PROBES = [[0.05, 0], [0.1, 0], [0.05, 0.05], [0.03, 0.11]];

const key = (x: number, y: number, z: number) => `${Math.floor(x / CELL)} ${Math.floor(y / CELL)} ${Math.floor(z / CELL)}`;

/** Darkens `g` in place; vertices for which `skip` answers true neither cover nor darken (held and carried things). */
export function bakeHollows(g: THREE.BufferGeometry, skip: (i: number) => boolean, soft: (i: number) => number = () => 1): void {
  const p = g.getAttribute("position"), n = g.getAttribute("normal"), c = g.getAttribute("color") as THREE.BufferAttribute;
  const full = new Set<string>();
  for (let i = 0; i < p.count; i++) if (!skip(i)) full.add(key(p.getX(i), p.getY(i), p.getZ(i)));
  for (let i = 0; i < p.count; i++) {
    if (skip(i)) continue;
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), own = key(x, y, z);
    let hits = 0;
    for (const [out, up] of PROBES) {
      const k = key(x + n.getX(i) * out, y + n.getY(i) * out + up, z + n.getZ(i) * out);
      if (k !== own && full.has(k)) hits++;
    }
    const light = 1 - DARK * hits * soft(i);
    c.setXYZ(i, c.getX(i) * light, c.getY(i) * light, c.getZ(i) * light);
  }
}
