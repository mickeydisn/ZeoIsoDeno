/** The things the harvest camp (harvest.ts) and the houses of the harvest trades (trades/) both draw. Pure. */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp/camp.ts";
import { box, cyl, moved, type Rng, turned } from "../drawing/hameauOutils.ts";

/** A squared block of stone. */
export const cutStone = (x: number, y: number, z: number, s: number, rz: number, role = "block"): Primitive[] => [
  box(role, s, s * 0.8, s * 0.62, x, y, z, rz), box("blockHi", s * 0.82, s * 0.62, 0.014, x, y, z + s * 0.62, rz),
];

/** A hide laced inside a square frame, standing, facing north and south. */
export function stretched(x: number, y: number, w: number, h: number, role: string): Primitive[] {
  const a = x - w / 2, b = x + w / 2, out: Primitive[] = [];
  for (const px of [a, b]) out.push(rod([px, y, 0], [px, y, h + 0.1], 0.022, 0.018, "polePale", 6));
  for (const z of [0.1, h + 0.05]) out.push(rod([a - 0.04, y, z], [b + 0.04, y, z], 0.018, 0.018, "polePale", 5));
  out.push(box(role, w * 0.7, 0.026, (h - 0.05) * 0.78, x, y, 0.18), box(role, w * 0.86, 0.022, 0.05, x, y, 0.17), box(role, w * 0.86, 0.022, 0.05, x, y, h * 0.93));
  out.push(box("hideSpot", w * 0.22, 0.032, h * 0.3, x + w * 0.05, y, 0.1 + h * 0.3));
  return out;
}

/** Spears standing against a rail. */
export const spears = (x: number, y: number): Primitive[] => {
  const out: Primitive[] = [];
  for (let i = 0; i < 3; i++) {
    const px = x + i * 0.09;
    out.push(rod([px, y + 0.06, 0], [px, y - 0.03, 0.78], 0.012, 0.01, "polePale", 5), rod([px, y - 0.03, 0.78], [px, y - 0.046, 0.92], 0.034, 0.002, "flint", 4));
  }
  return out;
};

/** A wicker trap: a long basket of hoops and rods, its mouth open. */
export function trap(x: number, y: number, a: number): Primitive[] {
  const out: Primitive[] = [];
  const hoop = (px: number, r: number) => {
    for (let i = 0; i < 8; i++) {
      const p = (i / 8) * Math.PI * 2, q = ((i + 1) / 8) * Math.PI * 2;
      out.push(rod([px, Math.cos(p) * r, r + Math.sin(p) * r], [px, Math.cos(q) * r, r + Math.sin(q) * r], 0.012, 0.012, "wickerDark", 4));
    }
  };
  [[-0.16, 0.11], [-0.02, 0.1], [0.11, 0.07]].forEach(([px, r]) => hoop(px, r));
  for (let i = 0; i < 7; i++) {
    const p = (i / 7) * Math.PI * 2;
    out.push(rod([-0.16, Math.cos(p) * 0.11, 0.11 + Math.sin(p) * 0.11], [0.2, 0, 0.07], 0.009, 0.009, "wicker", 4));
  }
  return moved(turned(out, a), x, y);
}

/** A root: an orange taper lying, a tuft of leaves at its head. */
export const root = (x: number, y: number, z: number, a: number, rng: Rng): Primitive[] => [
  rod([x, y, z], [x + Math.cos(a) * 0.15, y + Math.sin(a) * 0.15, z], 0.04, 0.008, rng() < 0.35 ? "rootB" : "root", 6),
  rock("leaf", x - Math.cos(a) * 0.02, y - Math.sin(a) * 0.02, z + 0.015, 0.035, 0.035, 0.03, rng, 0.3, 0),
];

/** A bundle of flax lying or hanging from `at` along `dir`: pale stems tied, the blue flowers at the far end. */
export function flax([x, y, z]: Vec3, [dx, dy, dz]: Vec3, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 5; i++) {
    const ox = (i - 2) * 0.022, oy = (rng() - 0.5) * 0.03, end: Vec3 = [x + dx + ox * 2.6, y + dy + oy * 2, Math.max(0.02, z + dz + (rng() - 0.5) * 0.05)];
    out.push(rod([x + ox * 0.4, y + oy * 0.4, z], end, 0.017, 0.022, i % 2 ? "linen" : "linenB", 5), rock("bloom", end[0], end[1], end[2], 0.04, 0.04, 0.038, rng, 0.2, 0));
  }
  out.push(rock("rope", x + dx * 0.25, y + dy * 0.25, z + dz * 0.25, 0.045, 0.035, 0.025, rng, 0.1, 0));
  return out;
}

/** Flax still standing: a clump of thin stems with their blue flowers. */
export const flaxClump = (x: number, y: number, rng: Rng): Primitive[] =>
  Array.from({ length: 6 }, () => {
    const px = x + (rng() - 0.5) * 0.14, py = y + (rng() - 0.5) * 0.1, h = 0.18 + rng() * 0.1;
    return [rod([px, py, 0], [px, py, h], 0.008, 0.006, "stem", 4), rock("bloom", px, py, h, 0.028, 0.028, 0.022, rng, 0.2, 0)];
  }).flat();

/** A basket of wicker, its rim and its bands. */
export function basket(x: number, y: number, r: number, h: number, inside: string): Primitive[] {
  const out: Primitive[] = [cyl("wicker", r * 0.78, h, x, y, 0, 12, r), cyl(inside, r * 0.86, 0.02, x, y, h - 0.015, 12)];
  for (const [z, k] of [[h, 1.02], [h * 0.55, 0.93]] as const) {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6, b = ((i + 1) * Math.PI) / 6;
      out.push(rod([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, z], [x + Math.cos(b) * r * k, y + Math.sin(b) * r * k, z], 0.022, 0.022, "wickerDark", 4));
    }
  }
  return out;
}

/** A point of the sign's plane (u to the right, z up), in world space. */
export const at = (u: number, z: number): [number, number, number] => [u * Math.SQRT1_2, -u * Math.SQRT1_2, z];
