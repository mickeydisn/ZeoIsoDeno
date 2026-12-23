/** Work on one skinned mesh: put it on another skeleton's rest pose, keep a part of it, weld several into one. */
import * as THREE from "three";
import type { Model, Primitive } from "./gltf.ts";

/** Moves the vertices bound to `from` onto the rest pose of `to` (same joint names): one skeleton for all. */
export function rebind(p: Primitive, from: Model, to: Model): Primitive {
  const index = from.joints.map((name) => to.joints.indexOf(name));
  const moves = from.joints.map((_, j) => new THREE.Matrix4().multiplyMatrices(to.world[index[j]], from.inverse[j]));
  const position: number[] = [], normal: number[] = [];
  const v = new THREE.Vector3(), sum = new THREE.Vector3(), n = new THREE.Vector3(), nsum = new THREE.Vector3();
  for (let i = 0; i < p.position.length / 3; i++) {
    sum.set(0, 0, 0);
    nsum.set(0, 0, 0);
    let total = 0;
    for (let k = 0; k < 4; k++) {
      const w = p.weights[i * 4 + k];
      if (!w) continue;
      const m = moves[p.joints[i * 4 + k]];
      sum.addScaledVector(v.fromArray(p.position, i * 3).applyMatrix4(m), w);
      nsum.addScaledVector(n.fromArray(p.normal, i * 3).transformDirection(m), w);
      total += w;
    }
    sum.divideScalar(total || 1).toArray(position, i * 3);
    nsum.normalize().toArray(normal, i * 3);
  }
  return { ...p, position, normal, joints: p.joints.map((j) => index[j]) };
}

/** Only the triangles with at least one vertex kept (`keep` gets the joint of highest weight and the position). */
export function cut(p: Primitive, names: string[], keep: (joint: string, x: number, y: number, z: number) => boolean): Primitive {
  const kept = [...Array(p.position.length / 3).keys()].map((i) => {
    let best = 0;
    for (let k = 1; k < 4; k++) if (p.weights[i * 4 + k] > p.weights[i * 4 + best]) best = k;
    return keep(names[p.joints[i * 4 + best]], p.position[i * 3], p.position[i * 3 + 1], p.position[i * 3 + 2]);
  });
  const index: number[] = [];
  for (let t = 0; t < p.index.length; t += 3) {
    const tri = p.index.slice(t, t + 3);
    if (tri.some((i) => kept[i])) index.push(...tri);
  }
  return compact({ ...p, index });
}

/** Drops the vertices no triangle uses. */
export function compact(p: Primitive): Primitive {
  const at = new Map<number, number>();
  const index = p.index.map((i) => at.get(i) ?? (at.set(i, at.size), at.size - 1));
  const pick = (a: number[], size: number) => [...at.keys()].flatMap((i) => a.slice(i * size, i * size + size));
  return {
    ...p, index,
    position: pick(p.position, 3), normal: pick(p.normal, 3), uv: pick(p.uv, 2), joints: pick(p.joints, 4), weights: pick(p.weights, 4),
  };
}

/** Several meshes of the same material, as one. */
export function join(parts: Primitive[]): Primitive {
  const out: Primitive = { ...parts[0], position: [], normal: [], uv: [], joints: [], weights: [], index: [] };
  for (const p of parts) {
    const base = out.position.length / 3;
    for (const i of p.index) out.index.push(base + i);
    for (const key of ["position", "normal", "uv", "joints", "weights"] as const) for (const v of p[key]) out[key].push(v);
  }
  return out;
}
