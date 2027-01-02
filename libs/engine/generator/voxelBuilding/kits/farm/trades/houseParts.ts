/** What the farm houses of trades/ share: boards, shutters, things to hang and points to turn. */
import type { Primitive, Vec3 } from "../../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";

export const still: Rng = () => 0.5;

/** Upright boards along N, `n` to a tile, in the roles given, from `z` up. */
export const planks = (roles: readonly string[], back: string, z = 0, n = 6): Primitive[] => [
  box(back, 1, 0.08, 1 - z, 0, -0.42, z), ...Array.from({ length: n }, (_, i) => box(roles[i % roles.length], 1 / n - 0.012, 0.05 + (i % 3) * 0.008, 1 - z, -0.5 + (i + 0.5) / n, -0.462, z)),
];
/** A window with its frame, its cross and two shutters. */
export const shuttered = (frame: string, shutter: string, z = 0.38, w = 0.28, h = 0.34, y = -0.5): Primitive[] => [
  box(frame, w + 0.08, 0.06, h + 0.08, 0, y, z - 0.04), box("glass", w, 0.04, h, 0, y - 0.02, z), box(frame, 0.025, 0.02, h, 0, y - 0.045, z), box(frame, w, 0.02, 0.025, 0, y - 0.045, z + h * 0.5),
  ...[-1, 1].map((s) => box(shutter, w * 0.5, 0.04, h + 0.05, s * (w * 0.75 + 0.045), y - 0.015, z - 0.025)),
];
/** A plain door of planks in its frame. */
export const plankDoor = (frame: string, leaf: string, line: string, y = -0.5, w = 0.4, h = 0.8, z = 0): Primitive[] => [
  box(frame, w + 0.12, 0.07, h + 0.06, 0, y, z), box(leaf, w, 0.05, h, 0, y - 0.025, z), ...[-0.25, 0, 0.25].map((k) => box(line, 0.014, 0.012, h, k * w, y - 0.053, z)),
  ...[0.18, 0.7].map((k) => box(line, w, 0.02, 0.05, 0, y - 0.057, z + h * k)), box("wIron", 0.04, 0.03, 0.05, w * 0.34, y - 0.07, z + h * 0.45),
];

/** Points set by a turn `a` in the plane (x, z), a size and a place. */
export const posed = (a: number, k: number, [x0, y0, z0]: Vec3) => (x: number, y: number, z: number): Vec3 => [x0 + k * (x * Math.cos(a) - z * Math.sin(a)), y0 + k * y, z0 + k * (x * Math.sin(a) + z * Math.cos(a))];

/** A goat made of rounds, its head toward +x, reared up by `a`: its hind feet stay at `at`. */
export function bigGoat(at: Vec3, k: number, a: number, [coat, coatB, dark]: readonly string[] = ["goatPale", "goatCoat", "goatDark"]): Primitive[] {
  const p = posed(a, k, at), f = posed(a * 0.35, k, p(0.52, 0, 0.42)), w = (v: number) => v * k;
  const out: Primitive[] = [
    rod(p(-0.06, 0, 0.42), p(0.52, 0, 0.42), w(0.15), w(0.165), coat, 8), rock(coat, ...p(-0.05, 0, 0.42), w(0.16), w(0.145), w(0.155), still, 0.03, 1), rock(coat, ...p(0.5, 0, 0.42), w(0.17), w(0.15), w(0.175), still, 0.03, 1),
    rod(p(0.2, 0, 0.3), p(0.45, 0, 0.29), w(0.09), w(0.1), coatB, 6),
    // neck, head, beard, horns swept back, ears
    rod(f(0.03, 0, 0.02), f(0.17, 0, 0.29), w(0.12), w(0.08), coat, 7), rod(f(0.1, 0, 0.34), f(0.37, 0, 0.24), w(0.1), w(0.055), coat, 7), rod(f(0.35, 0, 0.25), f(0.4, 0, 0.23), w(0.06), w(0.045), dark, 7),
    rod(f(0.27, 0, 0.21), f(0.24, 0, 0.06), w(0.04), w(0.006), coatB, 5), rod(p(-0.17, 0, 0.5), p(-0.27, 0, 0.6), w(0.05), w(0.015), coatB, 5),
  ];
  for (const s of [-1, 1]) {
    out.push(rod(f(0.14, s * 0.04, 0.42), f(0.06, s * 0.08, 0.58), w(0.035), w(0.028), "horn", 6), rod(f(0.06, s * 0.08, 0.58), f(-0.1, s * 0.13, 0.63), w(0.028), w(0.006), "horn", 6), rod(f(0.1, s * 0.08, 0.37), f(0.05, s * 0.2, 0.36), w(0.035), w(0.01), coatB, 5), rock(dark, ...f(0.21, s * 0.075, 0.34), w(0.018), w(0.012), w(0.02), still, 0, 0));
    // the hind legs stand; the fore ones are tucked when it rears
    const foot: Vec3 = [at[0] + k * s * 0.05 * (a > 0.3 ? 1 : 0), at[1] + s * w(0.1), at[2]];
    out.push(rod(p(-0.05, s * 0.09, 0.36), [foot[0] - w(0.02), foot[1], foot[2] + w(0.16)], w(0.07), w(0.04), coat, 6), rod([foot[0] - w(0.02), foot[1], foot[2] + w(0.17)], foot, w(0.038), w(0.034), dark, 5));
    if (a > 0.3) out.push(rod(p(0.5, s * 0.09, 0.34), p(0.66, s * 0.1, 0.22 - s * 0.06), w(0.055), w(0.035), coat, 6), rod(p(0.66, s * 0.1, 0.22 - s * 0.06), p(0.58, s * 0.1, 0.06 - s * 0.06), w(0.036), w(0.032), dark, 5));
    else out.push(rod(p(0.5, s * 0.09, 0.36), p(0.52, s * 0.1, 0), w(0.055), w(0.034), coat, 6), rod(p(0.515, s * 0.1, 0.12), p(0.52, s * 0.1, -0.005), w(0.042), w(0.038), dark, 5));
  }
  return out;
}

/** Puffs that rise and grow. */
export const puffs = (x: number, y: number, z: number, r: number, n: number, role: string): Primitive[] =>
  Array.from({ length: n }, (_, i) => rock(role, x + (i % 2 ? 0.05 : -0.03) * i, y + (i % 2 ? -0.03 : 0.04) * i, z + i * r * 1.75, r * (1 + i * 0.22), r * (1 + i * 0.22), r * (0.85 + i * 0.15), () => 0.2 + i * 0.27, 0.16, 0));

/** A loaf in a round. */
export const loaf = (x: number, y: number, z: number, r: number): Primitive[] => [rock("bread", x, y, z + r * 0.45, r, r, r * 0.6, still, 0.05, 1), box("breadPale", r * 1.1, r * 0.16, 0.02, x, y, z + r * 0.98, 0.5), box("breadPale", r * 1.1, r * 0.16, 0.021, x, y, z + r * 0.98, -1.07)];

export const churn = (x: number, y: number, z = 0, k = 1): Primitive[] => [cyl("wIronHi", 0.1 * k, 0.24 * k, x, y, z, 10), cyl("wIronHi", 0.1 * k, 0.07 * k, x, y, z + 0.24 * k, 10, 0.055 * k), cyl("wIron", 0.07 * k, 0.05 * k, x, y, z + 0.31 * k, 10)];
