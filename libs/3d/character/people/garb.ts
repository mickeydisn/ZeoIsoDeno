/**
 * Lofted cloth: a garment is one clean closed surface of rings fitted round the body in the rest pose, with its own
 * edge. No triangle of the skin is cut out, so no edge is jagged. Each point takes the bone weights of the body under it.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export interface Flesh {
  p: THREE.Vector3;
  joint: string;
  j: number[];
  w: number[];
}

/** The vertices of a skinned piece, with the joint each follows most. */
export function flesh(g: THREE.BufferGeometry, names: string[]): Flesh[] {
  const P = g.getAttribute("position"), J = g.getAttribute("skinIndex"), W = g.getAttribute("skinWeight");
  return [...Array(P.count).keys()].map((i) => {
    const j = [J.getX(i), J.getY(i), J.getZ(i), J.getW(i)], w = [W.getX(i), W.getY(i), W.getZ(i), W.getW(i)];
    return { p: new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i)), joint: names[j[w.indexOf(Math.max(...w))]], j, w };
  });
}

export interface Cloth {
  p: number[];
  uv: number[];
  shade: number[];
  j: number[];
  w: number[];
  index: number[];
}

export const cloth = (): Cloth => ({ p: [], uv: [], shade: [], j: [], w: [], index: [] });

export function point(c: Cloth, at: THREE.Vector3, skin: { j: number[]; w: number[] }, shade = 1): void {
  c.p.push(at.x, at.y, at.z);
  c.uv.push(Math.atan2(at.x, at.z) / 2, at.y * 1.6);
  c.shade.push(shade);
  c.j.push(...skin.j);
  c.w.push(...skin.w);
}

/** Joins the last `rows` x `columns` points written into quads. */
export function weave(c: Cloth, rows: number, columns: number): void {
  const first = c.p.length / 3 - rows * columns;
  for (let r = 0; r + 1 < rows; r++) {
    for (let s = 0; s + 1 < columns; s++) {
      const a = first + r * columns + s, b = a + columns;
      c.index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
}

export function geometry(c: Cloth): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(c.p, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(c.uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c.shade.flatMap((k) => [k, k, k]), 3));
  g.setAttribute("skinIndex", new THREE.Float32BufferAttribute(c.j, 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(c.w, 4));
  g.setIndex(c.index);
  g.computeVertexNormals();
  return g;
}

/** The body point that reaches the farthest from `centre` towards `way`, in a slab `half` thick across `axis`. */
export function reachOut(body: Flesh[], centre: THREE.Vector3, axis: "x" | "y", way: THREE.Vector3, half: number): { far: number; skin?: Flesh } {
  let far = 0, skin: Flesh | undefined;
  const v = new THREE.Vector3();
  for (const f of body) {
    if (Math.abs(f.p[axis] - centre[axis]) > half) continue;
    v.copy(f.p).sub(centre);
    v[axis] = 0;
    const d = v.dot(way);
    if (d > far && d > 0.82 * v.length()) far = d, skin = f;
  }
  return { far, skin };
}

/** The body point closest to `at`: what is strapped or sewn there follows it. */
export function nearest(body: Flesh[], at: THREE.Vector3): Flesh {
  let best = body[0], far = Infinity;
  for (const f of body) {
    const d = f.p.distanceToSquared(at);
    if (d < far) far = d, best = f;
  }
  return best;
}

export interface Ring {
  centre: THREE.Vector3;
  /** Metres between the body and the cloth here. */
  out: number;
  /** Depth of the folds here. */
  fold?: number;
  /** Instead of the body: a round opening of this radius. */
  round?: number;
}

/** A sleeve, a leg, a trunk: rings along `axis`, `around` points each, `folds` large folds. */
export function tube(body: Flesh[], axis: "x" | "y", rings: Ring[], around: number, folds: number, half = 0.045, open = 0): Cloth {
  const c = cloth(), up = axis === "y";
  const way = (s: number) => {
    // `open`: the angle left free on each side of the front
    const a = open + (s / around) * (Math.PI * 2 - open * 2);
    return up ? new THREE.Vector3(Math.sin(a), 0, Math.cos(a)) : new THREE.Vector3(0, Math.sin(a), Math.cos(a));
  };
  // a closed tube repeats its first point at the end; an open one has its own last point
  const count = open ? around + 1 : around;
  const found = rings.map((r) => [...Array(count)].map((_, s) => reachOut(body, r.centre, axis, way(s), half)));
  // no gap and no dent: each point at least the mean of its neighbours
  const radius = found.map((ring) => {
    let list = ring.map((h) => Math.max(h.far, 0.03));
    for (let k = 0; k < 2; k++) list = list.map((v, s) => open && (s === 0 || s === count - 1) ? v : Math.max(v, (list[(s + count - 1) % count] + list[(s + 1) % count]) / 2));
    return list;
  });
  rings.forEach((r, i) => {
    const before = radius[i - 1] ?? radius[i], after = radius[i + 1] ?? radius[i];
    for (let s = 0; s <= around; s++) {
      const k = s % count, wave = Math.sin((k / around) * Math.PI * 2 * folds + i * 0.35);
      const far = r.round ?? (before[k] + radius[i][k] * 2 + after[k]) / 4 + r.out + wave * (r.fold ?? 0);
      const at = r.centre.clone().addScaledVector(way(k), far);
      point(c, at, found[i][k].skin ?? nearest(body, at), 1 + Math.min(0.12, wave * (r.fold ?? 0) * 9));
    }
  });
  weave(c, rings.length, around + 1);
  // wound the other way when the rings go up (or towards -x): the faces must look outward for the dark line around
  const way2 = rings[rings.length - 1].centre[axis] - rings[0].centre[axis];
  if (up ? way2 > 0 : way2 < 0) for (let i = 0; i < c.index.length; i += 3) [c.index[i + 1], c.index[i + 2]] = [c.index[i + 2], c.index[i + 1]];
  return c;
}
