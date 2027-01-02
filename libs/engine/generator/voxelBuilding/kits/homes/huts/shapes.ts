/**
 * What the houses of huts of age 1 are made of (kits/homes/homes1Slim.ts), at turn 0 of the 8 tiles of slim.ts. Two frames:
 * - a great hut two tiles wide stands on every point where the axis of the house crosses a joint between tiles. A tile
 *   draws its quarter of the huts at its inner corners, each cut half way to the next. Two tiles meet on the same round.
 * - a long hut keeps one section all along the house; it is round at the ends and at the bends.
 * Lengths in tiles, x east, y south, z up. Pure.
 */
import type { HullPrim, Primitive, Vec3 } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";

export { box, cyl, rock, rod };
export type { Primitive, Rng, Vec3 };
export type Plane = [number, number, number, number];
/** Radius and height, from the foot to the tip. */
export type Profile = readonly (readonly [number, number])[];

export const Q = Math.PI / 2;
/** Sides of a round hut in a quarter turn. */
export const FACETS = 4;
export const DOORS = [1, 5];

/** A quarter of a great hut: its middle, the angle it starts at, what cuts it. */
export interface Quarter {
  c: readonly [number, number];
  from: number;
  cuts: readonly Plane[];
}
const SE = { c: [0.5, 0.5], from: 2 * Q } as const, SW = { c: [-0.5, 0.5], from: 3 * Q } as const, NE = { c: [0.5, -0.5], from: Q } as const;
/** The quarters of a tile. The free diagonal of the Notch is its (-, -) corner. */
export function quartersOf(cell: number): Quarter[] {
  if (cell === 0 || cell === 2 || cell === 6) return [{ ...SE, cuts: [] }];
  if (cell === 1 || cell === 3) return [{ ...SW, cuts: [] }];
  if (cell === 7) return [{ ...SE, cuts: [[-1, 0, 0, 0], [0, -1, 0, 0]] }, { ...NE, cuts: [[0, 1, 0, 0], [-1, 1, 0, 0]] }, { ...SW, cuts: [[1, 0, 0, 0], [1, -1, 0, 0]] }];
  return [{ ...SE, cuts: [[-1, 0, 0, 0]] }, { ...SW, cuts: [[1, 0, 0, 0]] }];
}
export const holds = (q: Quarter, [x, y]: readonly number[], room = 0): boolean => q.cuts.every(([a, b, , d]) => a * x + b * y <= d - room);

/** The body under one facet of a round thing about `c`, between two rings of it. */
export function facet(role: string, c: readonly [number, number], a0: number, a1: number, [r0, z0]: readonly number[], [r1, z1]: readonly number[], cuts: readonly Plane[] = []): HullPrim {
  const m = (a0 + a1) / 2, half = Math.cos((a1 - a0) / 2), [n, s] = [Math.cos(m), Math.sin(m)], k = ((r0 - r1) * half) / (z1 - z0);
  return {
    shape: "hull", role,
    planes: [
      [n, s, k, r0 * half + k * z0 + n * c[0] + s * c[1]],
      [Math.sin(a0), -Math.cos(a0), 0, Math.sin(a0) * c[0] - Math.cos(a0) * c[1]],
      [-Math.sin(a1), Math.cos(a1), 0, -Math.sin(a1) * c[0] + Math.cos(a1) * c[1]],
      [0, 0, -1, -z0], [0, 0, 1, z1], ...cuts,
    ],
  };
}
/** A quarter of a round body: a colour by facet and ring. */
export function quarterBody(q: Quarter, profile: Profile, role: (facet: number, ring: number) => string, facets = FACETS): Primitive[] {
  const out: Primitive[] = [], w = Q / facets;
  for (let k = 0; k + 1 < profile.length; k++) for (let i = 0; i < facets; i++) out.push(facet(role(i, k), q.c, q.from + i * w, q.from + (i + 1) * w, profile[k], profile[k + 1], q.cuts));
  return out;
}
/** A stick that follows a profile at angle `a`, `lift` outside it; it stops at the first cut. */
export function rib(c: readonly [number, number], a: number, profile: Profile, lift: number, r0: number, r1: number, role: string, q?: Quarter): Primitive[] {
  const at = profile.map(([r, z]): Vec3 => [c[0] + (r + lift) * Math.cos(a), c[1] + (r + lift) * Math.sin(a), z + lift * 0.5]), n = at.length - 1;
  const past = q ? at.findIndex((p) => !holds(q, p, 0.02)) : -1, last = past < 0 ? n : past - 1;
  return at.slice(1).flatMap((p, i) => i >= last ? [] : [rod(at[i], p, r0 + ((r1 - r0) * i) / n, r0 + ((r1 - r0) * (i + 1)) / n, role, 6)]);
}
/** A curved stick through some points. */
export const bent = (pts: Vec3[], r0: number, r1: number, role: string): Primitive[] => pts.slice(1).map((p, i) => rod(pts[i], p, r0 + ((r1 - r0) * i) / (pts.length - 1), r0 + ((r1 - r0) * (i + 1)) / (pts.length - 1), role, 6));
/** Things along the foot of a quarter, at radius r, those inside the cuts and the tile. */
export function foot(q: Quarter, r: number, n: number, put: (x: number, y: number, i: number, a: number) => Primitive[]): Primitive[] {
  return Array.from({ length: n }, (_, i) => {
    const a = q.from + ((i + 0.5) / n) * Q, x = q.c[0] + r * Math.cos(a), y = q.c[1] + r * Math.sin(a);
    return holds(q, [x, y], 0.05) ? put(x, y, i, a) : [];
  }).flat();
}

/** A thing that runs straight on over a tile: its outward side is N, or W; along it from -0.5 to 0.5. */
interface Run {
  west: boolean;
  cuts: readonly Plane[];
}
/** The runs of the straight walls and of the inner corner, where two of them meet on the diagonal. */
export const runsOf = (cell: number): Run[] => cell === 7 ? [{ west: true, cuts: [[-1, 1, 0, 0]] }, { west: false, cuts: [[1, -1, 0, 0]] }] : cell === 4 || cell === 5 ? [{ west: false, cuts: [] }] : [];
/** The point of a run at `u` along it, `r` from the axis of the house. */
export const onRun = ({ west }: Run, u: number, r: number): [number, number] => west ? [0.5 - r, u] : [u, 0.5 - r];

/**
 * A body with one section all along the house: a quarter round at the corners, straight on the walls, a valley at the
 * inner corner. `role`: by facet, ring and tile.
 */
export function longBody(cell: number, profile: Profile, facets: number, role: (facet: number, ring: number) => string): Primitive[] {
  const runs = runsOf(cell);
  if (!runs.length) return quarterBody(quartersOf(cell)[0], profile, role, facets);
  return runs.flatMap((run, n) => profile.slice(1).flatMap(([r1, z1], k) => Array.from({ length: facets }, (_, i): Primitive => {
    const [r0, z0] = profile[k], g = (r0 - r1) / (z1 - z0), a = -0.5 + i / facets, b = a + 1 / facets, w = run.west;
    return { shape: "hull", role: role(i + n, k), planes: [[w ? -1 : 0, w ? 0 : -1, g, r0 + g * z0 - 0.5], ...(w ? [[0, -1, 0, -a], [0, 1, 0, b], [1, 0, 0, 0.5]] : [[-1, 0, 0, -a], [1, 0, 0, b], [0, 1, 0, 0.5]]) as Plane[], [0, 0, -1, -z0], [0, 0, 1, z1], ...run.cuts] };
  })));
}
/** Sticks laid on a long body from its foot to its top: at the parts `at` (0..1) of a corner or of a wall. */
export function longRibs(cell: number, at: readonly number[], profile: Profile, lift: number, r0: number, r1: number, role: string): Primitive[] {
  const runs = runsOf(cell);
  if (!runs.length) { const [q] = quartersOf(cell); return at.flatMap((t) => rib(q.c, q.from + t * Q, profile, lift, r0, r1, role)); }
  return runs.flatMap((run) => at.flatMap((t) => {
    // in the inner corner a stick starts in the valley
    const u = t - 0.5, low = cell === 7 ? 0.5 - u : Infinity, line: Vec3[] = [];
    profile.forEach(([r, z], i) => {
      if (r > low) return;
      const last = profile[i - 1];
      if (last && last[0] > low) line.push([...onRun(run, u, low), last[1] + ((z - last[1]) * (last[0] - low)) / (last[0] - r) + lift] as Vec3);
      line.push([...onRun(run, u, Math.max(0, r + lift * (r > 0.1 ? 1 : 0))), z + lift * (r > 0.1 ? 0.5 : 1)] as Vec3);
    });
    return line.length > 1 ? bent(line, r0, r1, role) : [];
  }));
}
/** Things along a long body, `r` from its axis. */
export function longFoot(cell: number, r: number, n: number, put: (x: number, y: number, i: number, a: number) => Primitive[]): Primitive[] {
  const runs = runsOf(cell);
  if (!runs.length) return foot(quartersOf(cell)[0], r, n, put);
  return runs.flatMap((run) => Array.from({ length: n }, (_, i) => {
    const u = -0.5 + (i + 0.5) / n, [x, y] = onRun(run, u, r);
    return cell === 7 && u > 0.5 - r - 0.04 ? [] : put(x, y, i, run.west ? Math.PI : -Q);
  }).flat());
}

/** Trodden ground under the huts, round outside. */
export const groundOf = (cell: number): Primitive[] => quartersOf(cell).flatMap((q) => quarterBody(q, [[1.03, 0], [1.0, 0.014]], (i) => i % 3 ? "sand" : "sandB"));
export const jar = (x: number, y: number, k = 1): Primitive[] => [cyl("clay", 0.05 * k, 0.09 * k, x, y, 0, 9, 0.095 * k), cyl("clayB", 0.095 * k, 0.09 * k, x, y, 0.09 * k, 9, 0.05 * k), cyl("clay", 0.045 * k, 0.04 * k, x, y, 0.18 * k, 9, 0.06 * k)];
export const basket = (x: number, y: number, full: string, k = 1): Primitive[] => [cyl("reed", 0.075 * k, 0.13 * k, x, y, 0, 9, 0.105 * k), cyl(full, 0.09 * k, 0.05 * k, x, y, 0.13 * k, 8, 0.03 * k)];
export const stump = (x: number, y: number, h = 0.15): Primitive[] => [cyl("bark", 0.085, h, x, y, 0, 9, 0.075), cyl("cut", 0.065, 0.012, x, y, h, 9)];
/** Logs lying along x, piled. */
export const logs = (x: number, y: number, n = 3): Primitive[] => Array.from({ length: n }, (_, row) => Array.from({ length: n - row }, (_, i): Primitive[] => {
  const v = y + (i - (n - row - 1) / 2) * 0.1, z = 0.05 + row * 0.085;
  return [rod([x - 0.13, v, z], [x + 0.13, v, z], 0.048, 0.048, i % 2 ? "bark" : "barkB", 7), rod([x - 0.137, v, z], [x + 0.137, v, z], 0.036, 0.036, "cut", 7)];
}).flat()).flat();
/** Meat or fish that dries on a line between two forked sticks. */
export const rack = (x: number, y: number, what: string, rng: Rng): Primitive[] => [
  ...[-0.16, 0.16].map((d) => rod([x + d, y, 0], [x + d, y, 0.46], 0.018, 0.014, "bark", 5)), rod([x - 0.19, y, 0.44], [x + 0.19, y, 0.44], 0.013, 0.013, "barkB", 5),
  ...[-0.1, 0, 0.1].map((d) => rock(what, x + d, y, 0.33, 0.032, 0.02, 0.09, rng, 0.08, 0)),
];
