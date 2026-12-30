/** The small drawings and helpers several kits share. Pure. */
import { beam, type Model, type Primitive, rock, type Rng, sheet, type Vec3 } from "../research/researchTools.ts";

export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
export const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
/** No jitter: the same every time. */
export const even = () => 0.5;

export const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
export const orb = (role: string, x: number, y: number, z: number, r: number): Primitive => ({ shape: "blob", detail: 1, role, jitter: 0.02, seed: 5, pos: [x, y, z], scale: [r, r, r] });
export const frustum = (role: string, r0: number, r1: number, h: number, sides: number, x: number, y: number, z: number, phase = 0): Primitive => ({ shape: "frustum", r0, r1, h, sides, role, pos: [x, y, z], phase });

/** A flat polygon as a thin solid, `thick` unless told otherwise; nothing when it has no area. */
const faceOf = (thick: number) => (role: string, pts: Vec3[], t = thick): Primitive[] => {
  const s = sheet(role, pts, t);
  return s ? [s] : [];
};
export const face02 = faceOf(0.02);
export const face03 = faceOf(0.03);
export const face035 = faceOf(0.035);
export const face04 = faceOf(0.04);
export const face05 = faceOf(0.05);
/** A flat polygon seen from both sides. */
export const leaf = (role: string, pts: Vec3[], t = 0.02): Primitive[] => [sheet(role, pts, t), sheet(role, [...pts].reverse(), t)].filter((p): p is Primitive => !!p);
/** Beams from point to point. */
export const path = (role: string, pts: Vec3[], w: number): Primitive[] => pts.slice(1).map((p, i) => beam(role, pts[i], p, w));

/** A model one tile drawn whole. */
export const one = (w: number, d: number, draw: (rng: Rng) => Primitive[]): Model => ({ w, d, parts: { Lone: draw } });
