/**
 * Small drawing tools shared by the age 1 kits that follow the paintings (camp_dessin.ts, hut_dessin.ts):
 * an uneven patch of beaten earth, rough hull slabs, tufts of dry grass, weathered logs, split wood.
 * Each function returns primitives in the frame of the footprint: x east, y south, z up, origin at the centre.
 * Nothing here is round and clean on purpose: radii, heights and angles all wander a little.
 */
import { alignZ } from "../../voxelEnv/primitives.ts";
import type { Primitive, Vec3 } from "../../voxelEnv/types.ts";

export type Rng = () => number;

/** A small seeded random generator, for the shapes that must look the same on every run. */
export function seeded(seed: number): Rng {
  let a = (seed * 7919 + 12345) | 0;
  return () => {
    a = (Math.imul(a, 1103515245) + 12345) & 0x7fffffff;
    return a / 0x7fffffff;
  };
}

type Plane = [number, number, number, number];

/**
 * Beaten earth under a building: no disc, an uneven polygon (13 sides of unlike length) a little
 * smaller than the footprint, edged with a few flat clods. The material `soil` gives it grain and pebbles.
 * `r` is the half size, `sx`/`sy` stretch it; it never goes past `r * sx` (or `sy`).
 */
export function earthPatch(role: string, r: number, sx = 1, sy = 1, seed = 1, shrink = 0.86): Primitive[] {
  const rnd = seeded(seed);
  const n = 13, phase = rnd() * Math.PI * 2, rim = r * shrink, planes: Plane[] = [];
  for (let i = 0; i < n; i++) {
    const ang = phase + ((i + (rnd() - 0.5) * 0.55) * Math.PI * 2) / n;
    planes.push([Math.cos(ang), Math.sin(ang), 0, rim * (0.84 + 0.26 * rnd())]);
  }
  planes.push([0, 0, 1, 0.012], [0, 0, -1, 0]);
  const out: Primitive[] = [{ shape: "hull", planes, role, pos: [0, 0, 0], scale: [sx, sy, 1] }];
  const Lx = r * sx * 0.995, Ly = r * sy * 0.995, cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  for (let k = 0; k < 8; k++) {
    const ang = rnd() * Math.PI * 2, d = rim * (0.78 + 0.27 * rnd()), w = (0.06 + 0.07 * rnd()) * Math.min(1, r);
    out.push({
      shape: "blob", detail: 0, role, jitter: 0.22, seed: Math.floor(rnd() * 1e5),
      pos: [cl(d * Math.cos(ang) * sx, Lx - 1.35 * w), cl(d * Math.sin(ang) * sy, Ly - 1.35 * w), 0.003], rot: [0, 0, rnd() * 6], scale: [w * 1.3, w, 0.012],
    });
  }
  return out;
}

/**
 * One uneven slab of beaten earth as a single primitive (no disc): an irregular convex polygon of unlike sides,
 * `rx` x `ry` half size at most. Use it where a kit used to lay a round pad under a building.
 */
export function earthHull(role: string, rx: number, ry = rx, h = 0.012, z = 0, seed = 1, shrink = 0.9): Primitive {
  const rnd = seeded(seed * 31 + Math.round(rx * 100));
  const n = 13, phase = rnd() * Math.PI * 2, planes: Plane[] = [];
  for (let i = 0; i < n; i++) {
    const ang = phase + ((i + (rnd() - 0.5) * 0.55) * Math.PI * 2) / n;
    const c = Math.cos(ang), s = Math.sin(ang), e = 1 / Math.hypot(c / rx, s / ry);
    planes.push([c, s, 0, e * shrink * (0.82 + 0.24 * rnd())]);
  }
  planes.push([0, 0, 1, h], [0, 0, -1, -z]);
  return { shape: "hull", planes, role, pos: [0, 0, 0] };
}

/**
 * A rough slab: a convex block with `n` unequal sides, slightly different at the top and bottom, leaning a little.
 * (rx, ry): half size; z0..z1: height; `lean`: how far the top is pushed sideways (a fraction of the half size).
 */
export function roughSlab(role: string, x: number, y: number, z0: number, z1: number, rx: number, ry: number, rng: Rng, n = 9, rot = 0, lean = 0.04): Primitive {
  const planes: Plane[] = [];
  const ph = rng() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = ph + ((i + (rng() - 0.5) * 0.5) * Math.PI * 2) / n;
    // radius of the ellipse in direction a, then a random bite
    const c = Math.cos(a), s = Math.sin(a), e = 1 / Math.hypot(c / rx, s / ry);
    planes.push([c, s, 0, e * (0.86 + 0.2 * rng())]);
  }
  const lx = (rng() - 0.5) * 2 * lean, ly = (rng() - 0.5) * 2 * lean;
  // a top that is not flat and a bottom that sits in the ground
  planes.push([lx, ly, 1, z1], [(rng() - 0.5) * 0.1, (rng() - 0.5) * 0.1, -1, -z0]);
  return { shape: "hull", planes, role, pos: [x, y, 0], rot: [0, 0, rot] };
}

/** A rough rock built from a few planes (angular, like a broken stone), not a ball. */
export function boulder(role: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rng: Rng, planes = 11): Primitive {
  const pl: Plane[] = [];
  for (let i = 0; i < planes; i++) {
    // directions spread over the whole sphere, nearly equal distances
    const u = (i + 0.5) / planes, t = Math.acos(1 - 2 * u), a = i * 2.39996 + rng() * 0.6;
    pl.push([Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t), 0.78 + 0.26 * rng()]);
  }
  return { shape: "hull", planes: pl, role, pos: [x, y, z], rot: [0, 0, rng() * 6.28], scale: [sx, sy, sz] };
}

/** A tuft of dry grass: thin blades leaning out from a point. */
export function tuft(x: number, y: number, rng: Rng, blades = 9, h = 0.15, role = "grass"): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < blades; i++) {
    const a = rng() * 6.28, lean = 0.25 + rng() * 0.55, hh = h * (0.6 + 0.6 * rng());
    const d: Vec3 = [Math.cos(a) * Math.sin(lean), Math.sin(a) * Math.sin(lean), Math.cos(lean)];
    out.push({ shape: "frustum", r0: 0.011, r1: 0.001, h: hh, sides: 3, role, pos: [x + Math.cos(a) * 0.01, y + Math.sin(a) * 0.01, 0], rot: alignZ(d) });
  }
  return out;
}

/** A flat chip or flake lying on the ground (wood or stone), pointed, a few millimetres high. */
export function flake(role: string, x: number, y: number, z: number, len: number, rng: Rng): Primitive {
  const w = len * (0.4 + 0.25 * rng());
  const a = rng() * Math.PI;
  return {
    shape: "hull", role, pos: [x, y, z], rot: [0, 0, a],
    planes: [[1, 0.5, 0, len * 0.5], [1, -0.5, 0, len * 0.5], [-1, 0.5, 0, len * 0.5], [-1, -0.5, 0, len * 0.5], [0, 1, 0, w * 0.5], [0, -1, 0, w * 0.5], [0, 0.05, 1, 0.012], [0, 0, -1, 0]],
  };
}

/**
 * A weathered log lying between a and b: a rough trunk of `sides` sides, the bark gone, pale cut ends.
 * Two rings of slightly different radius make it uneven.
 */
export function oldLog(a: Vec3, b: Vec3, r: number, body: string, cut: string, rng: Rng, sides = 7): Primitive[] {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), u = d.map((v) => v / l) as Vec3;
  const rot = alignZ(d);
  const out: Primitive[] = [{ shape: "lathe", profile: [[r * 0.92, 0], [r * (1.0 + 0.05 * rng()), l * 0.3], [r * (0.94 + 0.06 * rng()), l * 0.7], [r * 0.9, l]], sides, role: body, pos: a, rot, phase: rng() * 3 }];
  const cap = (p: Vec3, k: number): Primitive => ({ shape: "frustum", r0: r * 0.8, r1: r * 0.78, h: 0.012, sides, role: cut, pos: [p[0] + u[0] * k, p[1] + u[1] * k, p[2] + u[2] * k], rot });
  out.push(cap(a, -0.006), cap(b, -0.006));
  return out;
}

/** Same wood and rope tints as the age 2 kits (rustique.ts / hameau.ts), so both ages look alike. */
export const ALLURE_TINTS = { pole: "#6e4c30", poleDark: "#5c3d22", rope: "#c9ad7c", ropeDark: "#6e5a3f", cut: "#e6c48a" };

/** A small driven stake: a short thick post, a little crooked, with a pale cut-bone cap and a rope turn under it. */
export function stake(x: number, y: number, h: number, rng: Rng, wood = "pole", cap = "bone", rope = "rope"): Primitive[] {
  const lx = (rng() - 0.5) * 0.12, ly = (rng() - 0.5) * 0.12, r = 0.03 + 0.012 * rng();
  const d: Vec3 = [lx, ly, 1], top: Vec3 = [x + lx * h, y + ly * h, h];
  return [
    { shape: "frustum", r0: r * 1.1, r1: r, h, sides: 6, role: wood, pos: [x, y, 0], rot: alignZ(d) },
    { shape: "frustum", r0: r * 1.18, r1: r * 1.18, h: 0.035, sides: 7, role: rope, pos: [x + lx * h * 0.72, y + ly * h * 0.72, h * 0.72], rot: alignZ(d) },
    { shape: "blob", detail: 0, role: cap, jitter: 0.1, seed: Math.floor(rng() * 999), pos: top, scale: [r * 1.2, r * 1.2, r * 1.1] },
  ];
}

/**
 * A pole lashed over a curved surface: thick segments from point to point, with a rope turn
 * at every joint (the lashings of the paintings: one at each junction).
 */
export function lashedPole(pts: Vec3[], r: number, wood = "pole", rope = "rope", every = 2): Primitive[] {
  const out: Primitive[] = [];
  for (let j = 0; j + 1 < pts.length; j++) {
    const a = pts[j], b = pts[j + 1], d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], rr = r * (1 - 0.12 * (j / pts.length));
    out.push({ shape: "frustum", r0: rr, r1: rr * 0.94, h: Math.hypot(...d) * 1.03, sides: 6, role: wood, pos: a, rot: alignZ(d) });
    if (j % every === 1 || j === 0) out.push({ shape: "frustum", r0: rr * 1.35, r1: rr * 1.35, h: 0.04, sides: 7, role: rope, pos: [a[0] - d[0] * 0.05, a[1] - d[1] * 0.05, a[2] - d[2] * 0.05 - 0.01], rot: alignZ(d) });
  }
  return out;
}
