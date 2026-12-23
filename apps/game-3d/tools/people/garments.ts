/**
 * The clothes the packs do not have, made from the body itself: a part of the skin pushed out keeps the skin's bone
 * weights, so it moves with the body. The tunic skirt and the apron are hung around the hips and follow the thighs.
 */
import * as THREE from "three";
import type { Model, Primitive } from "./gltf.ts";
import { compact } from "./mesh.ts";

/** The same uneven value at the same place, -1..1. */
const rough = (a: number, b = 0) => Math.sin(a * 37.3 + b * 11.1) * Math.sin(a * 17.9 - b * 23.7 + 1.3);

export function places(skeleton: Model): (name: string) => THREE.Vector3 {
  return (name) => new THREE.Vector3().setFromMatrixPosition(skeleton.world[skeleton.joints.indexOf(name)]);
}

export interface Vertex {
  joint: string;
  x: number;
  y: number;
  z: number;
}

/** The triangles of the skin whose vertices are all `inside`, pushed out by `out` metres. */
export function layer(skin: Primitive, skeleton: Model, inside: (v: Vertex) => boolean, out: (v: Vertex) => number, smooth = 0, ownUv = false): Primitive {
  const vertex = [...Array(skin.position.length / 3).keys()].map((i): Vertex => {
    let best = 0;
    for (let k = 1; k < 4; k++) if (skin.weights[i * 4 + k] > skin.weights[i * 4 + best]) best = k;
    const [x, y, z] = skin.position.slice(i * 3, i * 3 + 3);
    return { joint: skeleton.joints[skin.joints[i * 4 + best]], x, y, z };
  });
  // vertices at the same place share one direction, or the seams would open
  const push = new Map<string, number[]>();
  const key = (i: number) => skin.position.slice(i * 3, i * 3 + 3).map((v) => v.toFixed(4)).join();
  vertex.forEach((_, i) => {
    const n = push.get(key(i)) ?? [0, 0, 0];
    push.set(key(i), n.map((v, c) => v + skin.normal[i * 3 + c]));
  });
  // thick cloth does not show the muscles: each point moves to the mean of its neighbours, a few times
  const near = new Map<string, Set<string>>(), at = new Map<string, number[]>();
  vertex.forEach((v, i) => at.set(key(i), [v.x, v.y, v.z]));
  for (let t = 0; t < skin.index.length; t += 3) {
    const tri = skin.index.slice(t, t + 3).map(key);
    for (const a of tri) for (const b of tri) if (a !== b) (near.get(a) ?? near.set(a, new Set()).get(a)!).add(b);
  }
  for (let step = 0; step < smooth; step++) {
    const next = [...near].map(([k, list]) => [k, [0, 1, 2].map((c) => [...list].reduce((s, n) => s + at.get(n)![c], 0) / list.size)] as const);
    for (const [k, p] of next) at.set(k, p);
  }
  vertex.forEach((v, i) => [v.x, v.y, v.z] = at.get(key(i))!);
  const position: number[] = [], uv: number[] = [];
  vertex.forEach((v, i) => {
    const n = push.get(key(i))!, length = Math.hypot(...n) || 1, far = out(v);
    position.push(v.x + n[0] / length * far, v.y + n[1] / length * far, v.z + n[2] / length * far);
    const arm = Math.abs(v.x) > 0.24 && v.y > 1;
    // bare skin keeps its place in the skin texture
    if (ownUv) uv.push(skin.uv[i * 2], skin.uv[i * 2 + 1]);
    else uv.push(arm ? Math.atan2(v.z, v.y - 1.4) / 2 : Math.atan2(v.x, v.z) / 2, arm ? Math.abs(v.x) * 2 : v.y * 1.6);
  });
  const index: number[] = [];
  for (let t = 0; t < skin.index.length; t += 3) {
    const tri = skin.index.slice(t, t + 3);
    if (tri.every((i) => inside(vertex[i]))) index.push(...tri);
  }
  return compact({ ...skin, position, uv, index });
}

/**
 * Cloth hung from the waist: rings fitted on the body below, between `from` and `to` (angles, 0 = front), a torn hem.
 * The lower it is, the more each side follows its thigh.
 */
export function hung(body: Primitive[], skeleton: Model, top: number, bottom: number, from: number, to: number, out: number, torn: number, reach = 0.36, deep = 0.012, folds = 11): Primitive {
  const rows = 9, around = Math.max(6, Math.round((to - from) * 6));
  const radius = (y: number, a: number) => {
    let far = 0.14;
    for (const m of body) {
      for (let i = 0; i < m.position.length; i += 3) {
        const x = m.position[i], z = m.position[i + 2];
        if (Math.abs(m.position[i + 1] - y) > 0.05 || Math.abs(x) > reach) continue;
        if (Math.cos(Math.atan2(x, z) - a) > 0.9) far = Math.max(far, x * Math.sin(a) + z * Math.cos(a));
      }
    }
    return far;
  };
  const joint = (n: string) => skeleton.joints.indexOf(n), at = places(skeleton);
  const p: Primitive = { ...body[0], position: [], normal: [], uv: [], joints: [], weights: [], index: [] };
  const widest = new Array(around + 1).fill(0);
  for (let r = 0; r <= rows; r++) {
    const down = r / rows;
    for (let s = 0; s <= around; s++) {
      const a = from + (s / around) * (to - from);
      const y = top + (bottom - top) * down + (r === rows ? torn * (0.5 + 0.5 * rough(s * 0.9, to)) : 0);
      // cloth never goes back in under a bulge
      const far = widest[s] = Math.max(widest[s] - 0.004, radius(y, a) + out);
      const fold = deep * down * Math.sin(a * folds);
      const x = Math.sin(a) * (far + fold), z = Math.cos(a) * (far + fold);
      p.position.push(x, y, z);
      p.normal.push(Math.sin(a), 0, Math.cos(a));
      p.uv.push(a / 2, y * 1.6);
      // below the hips each side follows its thigh; above the waist (cape, poncho) it follows the chest
      const waist = at("pelvis").y + 0.1, side = THREE.MathUtils.smoothstep(x, -0.12, 0.12);
      const legs = y > waist + 0.03 ? 0 : Math.min(0.85, (top > waist + 0.1 ? Math.max(0, waist - y) * 1.6 : down * 1.1));
      const chest = THREE.MathUtils.smoothstep(y, waist, waist + 0.3) * (top > waist + 0.1 ? 1 : 0);
      p.joints.push(joint("pelvis"), joint("thigh_l"), joint("thigh_r"), joint("spine_03"));
      p.weights.push((1 - legs) * (1 - chest), legs * side, legs * (1 - side), (1 - legs) * chest);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let s = 0; s < around; s++) {
      const a = r * (around + 1) + s, b = a + around + 1;
      p.index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return p;
}

/** The sewn edge of a hung cloth: the bottom `share` of its last row, standing out a little, so it catches the light. */
export function trim(p: Primitive, share = 0.7, out = 0.007, rows = 9): Primitive {
  const width = p.position.length / 3 / (rows + 1);
  const made: Primitive = { ...p, position: [], normal: [], uv: [], joints: [], weights: [], index: [] };
  for (let row = 0; row < 2; row++) {
    for (let s = 0; s < width; s++) {
      const a = (rows - 1) * width + s, b = rows * width + s, t = row ? 1 : 1 - share;
      for (let c = 0; c < 3; c++) made.position.push(p.position[a * 3 + c] * (1 - t) + p.position[b * 3 + c] * t + p.normal[b * 3 + c] * out);
      made.normal.push(...p.normal.slice(b * 3, b * 3 + 3));
      made.uv.push(p.uv[b * 2], row * 0.06);
      made.joints.push(...p.joints.slice(b * 4, b * 4 + 4));
      made.weights.push(...p.weights.slice(b * 4, b * 4 + 4));
    }
  }
  for (let s = 0; s + 1 < width; s++) made.index.push(s, s + width, s + 1, s + 1, s + width, s + width + 1);
  return made;
}
