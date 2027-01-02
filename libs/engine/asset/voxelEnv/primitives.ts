/**
 * Primitives -> flat faces (convex polygons, counter-clockwise seen from
 * outside), in the model frame. The styliser makes them a mesh.
 */
import { subRng } from "./params.ts";
import type { BlobPrim, BoxPrim, ColorRole, FrustumPrim, HullPrim, LathePrim, Placement, Primitive, Vec3 } from "./types.ts";

/** One flat face of a primitive. */
export interface Face {
  pts: Vec3[];
  role: ColorRole;
  /** The moving part it belongs to (see Placement.part). */
  part?: number;
  /** Which primitive of its model it comes from: what varies per part, not per face. */
  solid?: number;
}

// ---------- vectors ----------

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const subV = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export function norm(a: Vec3): Vec3 {
  const l = len(a);
  return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1];
}

/** Normal of a polygon (Newell), unit; its length before normalising is twice the area. */
export function polyNormal(pts: Vec3[]): Vec3 {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    x += (a[1] - b[1]) * (a[2] + b[2]);
    y += (a[2] - b[2]) * (a[0] + b[0]);
    z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return norm([x, y, z]);
}

// ---------- placement ----------

/** Rotation matrix (rows) of Euler angles applied X, then Y, then Z. */
export function rotation(rot: Vec3 = [0, 0, 0]): [Vec3, Vec3, Vec3] {
  const [a, b, c] = rot;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  // Rz * Ry * Rx
  return [
    [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa],
    [sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa],
    [-sb, cb * sa, cb * ca],
  ];
}

/** Euler angles that turn +z onto direction `dir` (no roll). */
export function alignZ(dir: Vec3): Vec3 {
  const d = norm(dir);
  return [0, Math.acos(Math.max(-1, Math.min(1, d[2]))), Math.atan2(d[1], d[0])];
}

/** The function that places a point of the primitive's own frame in the model frame. */
export function placer(p: Placement): (v: Vec3) => Vec3 {
  const r = rotation(p.rot), s = p.scale ?? [1, 1, 1], t = p.pos ?? [0, 0, 0];
  return (v) => {
    const x = v[0] * s[0], y = v[1] * s[1], z = v[2] * s[2];
    return [
      t[0] + r[0][0] * x + r[0][1] * y + r[0][2] * z,
      t[1] + r[1][0] * x + r[1][1] * y + r[1][2] * z,
      t[2] + r[2][0] * x + r[2][1] * y + r[2][2] * z,
    ];
  };
}

/** A negative scale turns the faces inside out: their order is reversed. */
const mirrored = (p: Placement): boolean => {
  const s = p.scale ?? [1, 1, 1];
  return s[0] * s[1] * s[2] < 0;
};

function place(prim: Primitive, faces: Vec3[][]): Face[] {
  const at = placer(prim), flip = mirrored(prim);
  return faces.map((f) => {
    const pts = f.map(at);
    return prim.part ? { pts: flip ? pts.reverse() : pts, role: prim.role, part: prim.part } : { pts: flip ? pts.reverse() : pts, role: prim.role };
  });
}

// ---------- shapes, in their own frame ----------

function boxFaces(b: BoxPrim): Vec3[][] {
  const x = b.size[0] / 2, y = b.size[1] / 2, h = b.size[2];
  const v = (i: number, j: number, k: number): Vec3 => [i ? x : -x, j ? y : -y, k ? h : 0];
  return [
    [v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)], // bottom
    [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)], // top
    [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)], // -y
    [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)], // +x
    [v(1, 1, 0), v(0, 1, 0), v(0, 1, 1), v(1, 1, 1)], // +y
    [v(0, 1, 0), v(0, 0, 0), v(0, 0, 1), v(0, 1, 1)], // -x
  ];
}

function frustumFaces(f: FrustumPrim): Vec3[][] {
  return latheFaces({ shape: "lathe", profile: [[f.r0, 0], [f.r1, f.h]], sides: f.sides, role: f.role, phase: f.phase });
}

function latheFaces(l: LathePrim): Vec3[][] {
  const n = Math.max(3, Math.round(l.sides)), ph = l.phase ?? 0, tw = l.twist ?? 0;
  const prof = l.profile;
  const rings = prof.map(([r, z], k): Vec3[] =>
    Array.from({ length: n }, (_, i) => {
      const a = ph + tw * k + (i * 2 * Math.PI) / n;
      return [r * Math.cos(a), r * Math.sin(a), z];
    })
  );
  const faces: Vec3[][] = [];
  for (let k = 0; k + 1 < prof.length; k++) {
    const lo = rings[k], hi = rings[k + 1], r0 = prof[k][0] <= 1e-9, r1 = prof[k + 1][0] <= 1e-9;
    if (r0 && r1) continue;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (r1) faces.push([lo[i], lo[j], [0, 0, prof[k + 1][1]]]);
      else if (r0) faces.push([[0, 0, prof[k][1]], hi[j], hi[i]]);
      else if (tw) faces.push([lo[i], lo[j], hi[j]], [lo[i], hi[j], hi[i]]); // twisted quads are not flat
      else faces.push([lo[i], lo[j], hi[j], hi[i]]);
    }
  }
  if (prof.length && prof[0][0] > 1e-9) faces.push([...rings[0]].reverse());
  const last = prof.length - 1;
  if (last > 0 && prof[last][0] > 1e-9) faces.push(rings[last]);
  return faces;
}

/** The icosahedron, then `detail` times each triangle split in 4, on the unit sphere. */
export function icosphere(detail: number): { verts: Vec3[]; tris: [number, number, number][] } {
  const t = (1 + Math.sqrt(5)) / 2;
  const verts: Vec3[] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map((v) => norm(v as Vec3));
  let tris: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  for (let d = 0; d < Math.max(0, Math.min(3, Math.round(detail))); d++) {
    const mid = new Map<string, number>();
    const m = (a: number, b: number): number => {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      let i = mid.get(key);
      if (i === undefined) {
        i = verts.push(norm(mul(add(verts[a], verts[b]), 0.5))) - 1;
        mid.set(key, i);
      }
      return i;
    };
    tris = tris.flatMap(([a, b, c]) => {
      const ab = m(a, b), bc = m(b, c), ca = m(c, a);
      return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]] as [number, number, number][];
    });
  }
  return { verts, tris };
}

function blobFaces(b: BlobPrim): Vec3[][] {
  const { verts, tris } = icosphere(b.detail);
  const j = b.jitter ?? 0;
  const pts = j ? verts.map((v) => {
    const rng = subRng(b.seed ?? 0, `blob${Math.round(v[0] * 1e4)},${Math.round(v[1] * 1e4)},${Math.round(v[2] * 1e4)}`);
    return mul(v, 1 + j * (rng() * 2 - 1));
  }) : verts;
  return tris.map(([a, c, d]) => [pts[a], pts[c], pts[d]]);
}

const EPS = 1e-7;

/** The faces of a convex polyhedron given by its planes (none when it is empty or flat). */
export function hullFaces(planes: HullPrim["planes"]): Vec3[][] {
  const ps = planes.map(([x, y, z, d]) => {
    const l = Math.hypot(x, y, z) || 1;
    return { n: [x / l, y / l, z / l] as Vec3, d: d / l };
  });
  const inside = (p: Vec3) => ps.every((q) => dot(q.n, p) <= q.d + 1e-6);
  const verts: Vec3[] = [];
  for (let a = 0; a < ps.length; a++) {
    for (let b = a + 1; b < ps.length; b++) {
      for (let c = b + 1; c < ps.length; c++) {
        const A = ps[a], B = ps[b], C = ps[c];
        const bc = cross(B.n, C.n), det = dot(A.n, bc);
        if (Math.abs(det) < EPS) continue;
        const p = mul(add(add(mul(bc, A.d), mul(cross(C.n, A.n), B.d)), mul(cross(A.n, B.n), C.d)), 1 / det);
        if (inside(p) && !verts.some((v) => len(subV(v, p)) < 1e-6)) verts.push(p);
      }
    }
  }
  const faces: Vec3[][] = [];
  for (const q of ps) {
    const on = verts.filter((v) => Math.abs(dot(q.n, v) - q.d) < 1e-6);
    if (on.length < 3) continue;
    const c = mul(on.reduce(add, [0, 0, 0] as Vec3), 1 / on.length);
    const u = norm(subV(on[0], c)), v = cross(q.n, u);
    const ang = (p: Vec3) => Math.atan2(dot(subV(p, c), v), dot(subV(p, c), u));
    faces.push([...on].sort((p1, p2) => ang(p1) - ang(p2)));
  }
  return faces;
}

/** The flat faces of a primitive, placed in the model frame. */
export function primFaces(prim: Primitive): Face[] {
  switch (prim.shape) {
    case "box":
      return place(prim, boxFaces(prim));
    case "frustum":
      return place(prim, frustumFaces(prim));
    case "blob":
      return place(prim, blobFaces(prim));
    case "hull":
      return place(prim, hullFaces(prim.planes));
    case "lathe":
      return place(prim, latheFaces(prim));
  }
}
