/**
 * Flat cartoon solids for the iso life sheets (people, animals, vehicles).
 * Built in sheet pixels: x forward, y left, z up, origin on the ground at the
 * tile's centre. Each face takes one of 3 tones of its colour, the light
 * always from the same side of the screen. Pure.
 */
import { icosphere } from "../../asset/voxelEnv/primitives.ts";
import type { EnvMesh, Vec3 } from "../../asset/voxelEnv/types.ts";
import { DEFAULT_LIGHT } from "../../asset/voxelEnv/render.ts";

/** One flat convex face, counter-clockwise seen from outside; `flat`: its colour as is. */
export interface Poly {
  pts: Vec3[];
  color: number;
  flat?: boolean;
}

/** Sheet px per tile along the ground and per level upwards. */
export const PX_TILE = 90.5;
export const PX_LEVEL = 78;

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a: Vec3): Vec3 => scale(a, 1 / (Math.hypot(...a) || 1));

const rad = (d: number) => (d * Math.PI) / 180;

/** Turns about the z axis (degrees, counter-clockwise seen from above). */
export function yaw(p: Vec3, deg: number): Vec3 {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
}

/** Leans forward (towards +x) about the y axis through `at`, degrees. */
export function pitch(p: Vec3, deg: number, at: Vec3 = [0, 0, 0]): Vec3 {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)), x = p[0] - at[0], z = p[2] - at[2];
  return [at[0] + x * c + z * s, p[1], at[2] - x * s + z * c];
}

/** The faces moved point by point. */
export const move = (faces: Poly[], f: (p: Vec3) => Vec3): Poly[] => faces.map((q) => ({ ...q, pts: q.pts.map(f) }));
export const shift = (faces: Poly[], d: Vec3): Poly[] => move(faces, (p) => add(p, d));

/** A tapered prism from `a` (radius ra) to `b` (radius rb), capped. */
export function bar(a: Vec3, b: Vec3, ra: number, rb: number, color: number, sides = 6, flatten = 1): Poly[] {
  const w = unit(sub(b, a));
  const u = unit(cross(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w)), v = cross(w, u);
  const ring = (c: Vec3, r: number) =>
    Array.from({ length: sides }, (_, i) => {
      const t = ((i + 0.5) / sides) * Math.PI * 2;
      return add(c, add(scale(u, Math.cos(t) * r * flatten), scale(v, Math.sin(t) * r)));
    });
  const A = ring(a, ra), B = ring(b, rb), out: Poly[] = [];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    out.push({ pts: [A[i], A[j], B[j], B[i]], color });
  }
  out.push({ pts: [...A].reverse(), color }, { pts: B, color });
  return out;
}

/** A low-poly ball of radii `r` centred on `c`. */
export function ball(c: Vec3, r: Vec3 | number, color: number, detail = 1): Poly[] {
  const R: Vec3 = typeof r === "number" ? [r, r, r] : r;
  const { verts, tris } = icosphere(detail);
  return tris.map((t) => ({ pts: t.map((i) => add(c, [verts[i][0] * R[0], verts[i][1] * R[1], verts[i][2] * R[2]])), color }));
}

/** A box of size `s` centred on `c`. */
export function box(c: Vec3, s: Vec3, color: number): Poly[] {
  const [x, y, z] = [s[0] / 2, s[1] / 2, s[2] / 2];
  const p = (i: number, j: number, k: number): Vec3 => [c[0] + i * x, c[1] + j * y, c[2] + k * z];
  const F: Vec3[][] = [
    [p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), p(1, -1, 1)],
    [p(-1, 1, -1), p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1)],
    [p(1, 1, -1), p(-1, 1, -1), p(-1, 1, 1), p(1, 1, 1)],
    [p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)],
    [p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)],
    [p(-1, 1, -1), p(1, 1, -1), p(1, -1, -1), p(-1, -1, -1)],
  ];
  return F.map((pts) => ({ pts, color }));
}

/** The same solids drawn without shading (highlights, lamps). */
export const flat = (faces: Poly[]): Poly[] => faces.map((f) => ({ ...f, flat: true }));

const SUN = unit(DEFAULT_LIGHT.sunDir);
const TONES: [number, number][] = [[0.55, 1.06], [0.2, 0.86], [-2, 0.67]];

/** The mesh of the faces for renderMesh (colours already shaded: render it with `PLAIN_LIGHT`). */
export function meshOf(polys: Poly[]): EnvMesh {
  const P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = [];
  for (const f of polys) {
    const pts = f.pts.map((p): Vec3 => [p[0] / PX_TILE, p[1] / PX_TILE, p[2] / PX_LEVEL]);
    let n: Vec3 = [0, 0, 0], m: Vec3 = [0, 0, 0];
    for (let i = 1; i + 1 < pts.length; i++) {
      n = add(n, cross(sub(pts[i], pts[0]), sub(pts[i + 1], pts[0])));
      m = add(m, cross(sub(f.pts[i], f.pts[0]), sub(f.pts[i + 1], f.pts[0])));
    }
    n = unit(n);
    const d = dot(unit(m), SUN), tone = f.flat ? 1 : TONES.find(([t]) => d > t)![1];
    const rgb = [(f.color >> 16) & 255, (f.color >> 8) & 255, f.color & 255].map((v) => Math.min(1, (v / 255) * tone));
    const at = P.length / 3;
    for (const p of pts) P.push(...p), N.push(...n), C.push(...rgb);
    for (let i = 1; i + 1 < pts.length; i++) I.push(at, at + i, at + i + 1);
  }
  return { positions: new Float32Array(P), normals: new Float32Array(N), colors: new Float32Array(C), index: new Uint32Array(I) };
}

/** A light that leaves the baked colours as they are. */
export const PLAIN_LIGHT = { ...DEFAULT_LIGHT, sky: [1, 1, 1] as Vec3, ground: [1, 1, 1] as Vec3, skyIntensity: 1, sunIntensity: 0 };
