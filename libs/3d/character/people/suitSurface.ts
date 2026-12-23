/**
 * The skin under a suit, turned into thick cloth: pieces of people.bin welded, smoothed and pushed out with their bone
 * weights. Everything sewn or strapped on it asks `hit` where the cloth is, and takes the weights found there.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export interface Surface {
  p: THREE.Vector3[];
  /** Name of the strongest joint of each vertex. */
  joint: string[];
  /** Four [joint, weight 0..255] pairs a vertex. */
  skin: [number, number][][];
  index: number[];
}

/** The pieces as one mesh, the vertices at the same place shared (no seam opens when pushed out). */
export function weld(pieces: THREE.BufferGeometry[], names: string[]): Surface {
  const s: Surface = { p: [], joint: [], skin: [], index: [] }, seen = new Map<string, number>();
  for (const g of pieces) {
    const P = g.getAttribute("position"), J = g.getAttribute("skinIndex"), W = g.getAttribute("skinWeight"), own: number[] = [];
    for (let i = 0; i < P.count; i++) {
      const key = `${P.getX(i).toFixed(3)} ${P.getY(i).toFixed(3)} ${P.getZ(i).toFixed(3)}`;
      let at = seen.get(key);
      if (at === undefined) {
        const skin: [number, number][] = [[J.getX(i), W.getX(i)], [J.getY(i), W.getY(i)], [J.getZ(i), W.getZ(i)], [J.getW(i), W.getW(i)]];
        seen.set(key, at = s.p.length);
        s.p.push(new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i)));
        s.skin.push(skin);
        s.joint.push(names[skin.reduce((a, b) => b[1] > a[1] ? b : a)[0]]);
      }
      own.push(at);
    }
    for (const i of g.index!.array as ArrayLike<number> as number[]) s.index.push(own[i]);
  }
  return s;
}

/** The weights half way between two vertices, the four strongest kept. */
function mix(a: [number, number][], b: [number, number][]): [number, number][] {
  const sum = new Map<number, number>();
  for (const [j, w] of [...a, ...b]) if (w) sum.set(j, (sum.get(j) ?? 0) + w / 2);
  const best = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4), total = best.reduce((t, [, w]) => t + w, 0) || 1;
  return [0, 1, 2, 3].map((i): [number, number] => best[i] ? [best[i][0], (best[i][1] / total) * 255] : [0, 0]);
}

/** Every triangle cut in four, for folds and sharp edges. */
export function subdivide(s: Surface): Surface {
  const out: Surface = { p: [...s.p], joint: [...s.joint], skin: [...s.skin], index: [] }, mids = new Map<string, number>();
  const mid = (a: number, b: number) => {
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    let at = mids.get(key);
    if (at === undefined) {
      mids.set(key, at = out.p.length);
      out.p.push(out.p[a].clone().add(out.p[b]).multiplyScalar(0.5));
      out.joint.push(out.joint[a]);
      out.skin.push(mix(out.skin[a], out.skin[b]));
    }
    return at;
  };
  for (let t = 0; t < s.index.length; t += 3) {
    const [a, b, c] = s.index.slice(t, t + 3), ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    out.index.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return out;
}

export function normals(s: Surface): THREE.Vector3[] {
  const n = s.p.map(() => new THREE.Vector3()), e = new THREE.Vector3(), f = new THREE.Vector3();
  for (let t = 0; t < s.index.length; t += 3) {
    const [a, b, c] = [s.index[t], s.index[t + 1], s.index[t + 2]];
    e.subVectors(s.p[b], s.p[a]).cross(f.subVectors(s.p[c], s.p[a]));
    n[a].add(e), n[b].add(e), n[c].add(e);
  }
  for (const v of n) v.normalize();
  return n;
}

/** Each point moves to the mean of its neighbours `steps` times: thick cloth does not show the muscles. */
export function smooth(s: Surface, steps: number, keep: (i: number) => boolean): void {
  const near = s.p.map(() => new Set<number>());
  for (let t = 0; t < s.index.length; t += 3) {
    const tri = s.index.slice(t, t + 3);
    for (const a of tri) for (const b of tri) if (a !== b) near[a].add(b);
  }
  for (let k = 0; k < steps; k++) {
    const next = s.p.map((p, i) => {
      if (!near[i].size || keep(i)) return p;
      const m = new THREE.Vector3();
      for (const j of near[i]) m.add(s.p[j]);
      return m.divideScalar(near[i].size);
    });
    next.forEach((p, i) => s.p[i] = p);
  }
}

/** The vertices pushed along their normals by `out(i)` metres. */
export function inflate(s: Surface, out: (i: number) => number): void {
  const n = normals(s);
  s.p = s.p.map((p, i) => p.clone().addScaledVector(n[i], out(i)));
}

export interface Hit {
  p: THREE.Vector3;
  /** The vertex whose weights the thing sewn here takes. */
  i: number;
}

/** A finder of the outer cloth: coming from outside towards `axis` along -`dir`. */
export function finder(s: Surface): (axis: THREE.Vector3, dir: THREE.Vector3, reach?: number) => Hit {
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), h = new THREE.Vector3(), t0 = new THREE.Vector3(), q = new THREE.Vector3();
  return (axis, dir, reach = 0.34) => {
    let far = -Infinity, i = -1;
    for (let t = 0; t < s.index.length; t += 3) {
      const a = s.p[s.index[t]];
      if (Math.abs(a.x - axis.x) > reach || Math.abs(a.y - axis.y) > reach) continue;
      e1.subVectors(s.p[s.index[t + 1]], a), e2.subVectors(s.p[s.index[t + 2]], a);
      const det = e1.dot(h.crossVectors(dir, e2));
      if (Math.abs(det) < 1e-9) continue;
      t0.subVectors(axis, a);
      const u = t0.dot(h) / det, v = dir.dot(q.crossVectors(t0, e1)) / det;
      if (u < -0.001 || v < -0.001 || u + v > 1.002) continue;
      const d = e2.dot(q) / det;
      if (d > 0 && d > far && d < reach) far = d, i = s.index[t + (u > 0.5 ? 1 : v > 0.5 ? 2 : 0)];
    }
    if (i >= 0) return { p: axis.clone().addScaledVector(dir, far), i };
    // a gap: the closest vertex to a point a hand away
    const aim = axis.clone().addScaledVector(dir, 0.11);
    s.p.forEach((p, k) => (i < 0 || p.distanceToSquared(aim) < s.p[i].distanceToSquared(aim)) && (i = k));
    return { p: s.p[i].clone(), i };
  };
}
