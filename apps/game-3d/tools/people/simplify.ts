/**
 * Fewer triangles: edges are collapsed onto one of their ends, cheapest first (quadric error).
 * A vertex is never moved or invented, so texture coordinates and bone weights stay right.
 */
import type { Primitive } from "./gltf.ts";
import { compact } from "./mesh.ts";

type Quadric = Float64Array;

/** Adds the squared distance to a plane (ax + by + cz + d = 0), weighted. */
function addPlane(q: Quadric, a: number, b: number, c: number, d: number, w: number): void {
  const v = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
  for (let i = 0; i < 10; i++) q[i] += v[i] * w;
}

const error = (q: Quadric, x: number, y: number, z: number) =>
  q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y +
  q[7] * z * z + 2 * q[8] * z + q[9];

function cross(a: number[], b: number[], c: number[]): number[] {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
}

export function simplify(p: Primitive, target: number): Primitive {
  if (p.index.length / 3 <= target) return p;
  // vertices at the same place are one point (texture seams must not open)
  const ids = new Map<string, number>(), points: number[][] = [];
  const pointOf = [...Array(p.position.length / 3).keys()].map((i) => {
    const xyz = p.position.slice(i * 3, i * 3 + 3), key = xyz.map((v) => v.toFixed(5)).join();
    if (!ids.has(key)) ids.set(key, points.push(xyz) - 1);
    return ids.get(key)!;
  });
  const faces: (number[] | null)[] = [];
  const around: Set<number>[] = points.map(() => new Set());
  const quadrics: Quadric[] = points.map(() => new Float64Array(10));
  const edges = new Map<string, number[]>(); // "a b" -> faces
  for (let t = 0; t < p.index.length; t += 3) {
    const f = p.index.slice(t, t + 3), [a, b, c] = f.map((i) => pointOf[i]);
    if (a === b || b === c || a === c) continue;
    const id = faces.push(f) - 1;
    for (const v of [a, b, c]) around[v].add(id);
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const key = u < v ? `${u} ${v}` : `${v} ${u}`;
      edges.set(key, [...edges.get(key) ?? [], id]);
    }
    const n = cross(points[a], points[b], points[c]), len = Math.hypot(...n) || 1;
    const [x, y, z] = n.map((v) => v / len);
    for (const v of [a, b, c]) addPlane(quadrics[v], x, y, z, -(x * points[a][0] + y * points[a][1] + z * points[a][2]), len);
  }
  // open borders (cuffs, hair cards, the cut of the neck) hold: a wall plane along each
  for (const [key, list] of edges) {
    if (list.length !== 1) continue;
    const [a, b] = key.split(" ").map(Number), f = faces[list[0]]!.map((i) => points[pointOf[i]]);
    const e = points[b].map((v, i) => v - points[a][i]), n = cross(f[0], f[1], f[2]);
    const w = [e[1] * n[2] - e[2] * n[1], e[2] * n[0] - e[0] * n[2], e[0] * n[1] - e[1] * n[0]];
    const len = Math.hypot(...w) || 1, [x, y, z] = w.map((v) => v / len);
    for (const v of [a, b]) addPlane(quadrics[v], x, y, z, -(x * points[a][0] + y * points[a][1] + z * points[a][2]), Math.hypot(...e) ** 2);
  }

  let count = faces.length;
  const gone = new Uint8Array(points.length);
  const cost = (a: number, b: number) => {
    const q = quadrics[a].map((v, i) => v + quadrics[b][i]) as Quadric;
    return error(q, points[b][0], points[b][1], points[b][2]);
  };
  // a collapse a -> b must not turn a face over
  const flips = (a: number, b: number) =>
    [...around[a]].some((id) => {
      const f = faces[id]!.map((i) => pointOf[i]);
      if (f.includes(b)) return false;
      const before = cross(points[f[0]], points[f[1]], points[f[2]]);
      const g = f.map((v) => points[v === a ? b : v]), after = cross(g[0], g[1], g[2]);
      return before[0] * after[0] + before[1] * after[1] + before[2] * after[2] <= 0;
    });
  while (count > target) {
    // one pass: the cheapest collapses of the present mesh, each neighbourhood touched once
    const list: [number, number, number][] = [];
    points.forEach((_, a) => {
      if (gone[a]) return;
      let best: [number, number, number] | undefined;
      for (const id of around[a]) {
        for (const i of faces[id]!) {
          const b = pointOf[i];
          if (b === a) continue;
          const c = cost(a, b);
          if (!best || c < best[0]) best = [c, a, b];
        }
      }
      if (best) list.push(best);
    });
    list.sort((x, y) => x[0] - y[0]);
    const touched = new Uint8Array(points.length);
    let done = 0;
    for (const [, a, b] of list.slice(0, Math.max(1, list.length >> 1))) {
      if (count <= target) break;
      if (touched[a] || touched[b] || flips(a, b)) continue;
      // each vertex of `a` goes to the vertex of `b` it shares a face with (same side of the seam)
      const to = new Map<number, number>();
      let any = -1;
      for (const id of around[a]) {
        const f = faces[id]!, va = f.find((i) => pointOf[i] === a)!, vb = f.find((i) => pointOf[i] === b);
        if (vb !== undefined) to.set(va, any = vb);
      }
      if (any < 0) continue;
      for (const id of [...around[a]]) {
        const f = faces[id]!;
        for (const i of f) touched[pointOf[i]] = 1;
        if (f.some((i) => pointOf[i] === b)) {
          for (const i of f) around[pointOf[i]].delete(id);
          faces[id] = null;
          count--;
        } else {
          faces[id] = f.map((i) => pointOf[i] === a ? to.get(i) ?? any : i);
          around[b].add(id);
        }
      }
      around[a].clear();
      quadrics[b] = quadrics[b].map((v, i) => v + quadrics[a][i]) as Quadric;
      gone[a] = touched[a] = touched[b] = 1;
      done++;
    }
    if (!done) break;
  }
  return compact({ ...p, index: faces.filter((f) => f !== null).flat() as number[] });
}
