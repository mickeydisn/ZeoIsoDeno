/**
 * The monsters of the rigger as still figures of coarse cubes, one for each part of their walk: a few hundred faces where the
 * figure itself has some 40 000. As feast/crowd.ts does the people; here with the colours of the beasts. Made in the thread.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Figure, type Posed } from "../beasts/figure.ts";

export interface Baked {
  position: Float32Array;
  normal: Int8Array;
  color: Uint8Array;
  index: Uint16Array;
}
/** The side of a cube, tiles; how many figures one turn of a walk has. */
const CELL = 0.062, N = 64;
export const FRAMES = 6;

export const bake = (species: string, pose: string): Baked[] => [...bakes(species, pose)];
/** The same, one at a time. */
export function* bakes(species: string, pose: string): Generator<Baked, void> {
  const posed: Posed = { role: "hunter", size: 1, life: 1, clock: 0, born: -9, struck: 9, knock: 0, pose: { name: pose, at: 0 }, x: 0, y: 0, z: 0, heading: -Math.PI / 2, lift: 0, phase: 1, fight: 0, kind: { species } };
  const figure = new Figure(posed, new THREE.Color());
  for (let i = 0; i < FRAMES; i++) {
    posed.pose.at = i / FRAMES * 4, figure.update(9), figure.body.updateMatrixWorld(true);
    yield coarse(figure.body);
  }
}
function coarse(body: THREE.Object3D): Baked {
  const cells = new Map<number, Map<number, number>>(), at = (x: number, y: number, z: number) => (z * N + y) * N + x, v = [0, 1, 2].map(() => new THREE.Vector3());
  const clamp = (d: number, up: number) => Math.max(1, Math.min(N - 2, Math.floor(d / CELL) + up));
  body.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.geometry as THREE.BufferGeometry).attributes.color) return;
    const { index, attributes: { position, color } } = o.geometry as THREE.BufferGeometry;
    for (let i = 0; i < (index ?? position).count; i += 3) {
      const first = index ? index.getX(i) : i, hue = Math.round(color.getX(first) * 255) << 16 | Math.round(color.getY(first) * 255) << 8 | Math.round(color.getZ(first) * 255);
      v.forEach((p, k) => p.fromBufferAttribute(position as THREE.BufferAttribute, index ? index.getX(i + k) : i + k).applyMatrix4(o.matrixWorld));
      const [a, b, c] = v, n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (CELL * 0.7)));
      for (let s = 0; s < n; s++) for (let t = 0; t < n - s; t++) {
        const u = (s + 1 / 3) / n, w = (t + 1 / 3) / n, q = 1 - u - w;
        const cell = at(clamp(a.x * q + b.x * u + c.x * w, N / 2), clamp(a.y * q + b.y * u + c.y * w, N / 2), clamp(a.z * q + b.z * u + c.z * w, 2)), had = cells.get(cell) ?? new Map<number, number>();
        cells.set(cell, had.set(hue, (had.get(hue) ?? 0) + 1 / (n * n)));
      }
    }
  });
  const hues = new Map([...cells].map(([c, seen]) => [c, [...seen].reduce((m, e) => e[1] > m[1] ? e : m)[0]]));
  const position: number[] = [], normal: number[] = [], color: number[] = [], index: number[] = [], STEP = [1, N, N * N];
  // only the faces the air touches; those of one colour in a row are one
  for (const [c, hue] of hues) for (let k = 0; k < 3; k++) for (const d of [-1, 1]) {
    const i = (k + 1) % 3, bare = (o: number) => hues.get(o) === hue && !hues.has(o + d * STEP[k]);
    if (!bare(c) || bare(c - STEP[i])) continue;
    let long = 1;
    while (bare(c + long * STEP[i])) long++;
    const p = [c % N, Math.floor(c / N) % N, Math.floor(c / N / N)], j = (k + 2) % 3, first = position.length / 3;
    if (d > 0) p[k]++;
    for (const [s, t] of d > 0 ? [[0, 0], [long, 0], [long, 1], [0, 1]] : [[0, 0], [0, 1], [long, 1], [long, 0]]) {
      const r = [...p];
      r[i] += s, r[j] += t;
      position.push((r[0] - N / 2) * CELL, (r[1] - N / 2) * CELL, (r[2] - 2) * CELL), normal.push(k === 0 ? d : 0, k === 1 ? d : 0, k === 2 ? d : 0), color.push(hue >> 16, hue >> 8 & 255, hue & 255);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return { position: new Float32Array(position), normal: new Int8Array(normal), color: new Uint8Array(color), index: new Uint16Array(index) };
}
