/** The living things of the farm (kits/farm.ts): animals, crops, pens. Animals are drawn facing +x, then turned. */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { rock, rod } from "./camp.ts";
import { box, cyl, moved, turned, type Rng } from "./hameauOutils.ts";

/** Sets an animal at (x, y), its head toward angle `a`, `k` times its size. */
const stand = (prims: Primitive[], x: number, y: number, a: number): Primitive[] => moved(turned(prims, a), x, y);

const legs = (role: string, dx: number, dy: number, h: number, t = 0.035): Primitive[] =>
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => box(role, t, t, h, i * dx, j * dy, 0));

export function goat(x: number, y: number, a: number, coat = "goatCoat", z = 0): Primitive[] {
  return moved(stand([
    ...legs("goatDark", 0.11, 0.055, 0.14),
    box(coat, 0.32, 0.17, 0.15, 0, 0, 0.13), box(coat, 0.08, 0.09, 0.16, 0.15, 0, 0.22),
    box(coat, 0.15, 0.11, 0.1, 0.21, 0, 0.34), box("goatDark", 0.05, 0.08, 0.06, 0.29, 0, 0.34),
    ...[-0.035, 0.035].map((d) => rod([0.19, d, 0.43], [0.11, d * 2, 0.55], 0.018, 0.006, "horn", 5)),
    box("goatDark", 0.03, 0.03, 0.09, -0.17, 0, 0.26), box("goatDark", 0.025, 0.025, 0.08, 0.24, 0, 0.27),
  ], x, y, a), 0, 0, z);
}

export function sheep(x: number, y: number, a: number, rng: Rng): Primitive[] {
  return stand([
    ...legs("sheepFace", 0.1, 0.06, 0.12, 0.04),
    rock("wool", 0, 0, 0.22, 0.2, 0.14, 0.13, rng, 0.14, 1),
    box("sheepFace", 0.12, 0.11, 0.12, 0.2, 0, 0.24), rock("wool", 0.17, 0, 0.37, 0.07, 0.07, 0.04, rng, 0.2),
    ...[-0.075, 0.075].map((d) => box("sheepFace", 0.035, 0.05, 0.025, 0.18, d, 0.32)),
  ], x, y, a);
}

export function hen(x: number, y: number, a: number, coat: string, z = 0): Primitive[] {
  return moved(stand([
    box("beak", 0.015, 0.015, 0.05, 0, -0.025, 0), box("beak", 0.015, 0.015, 0.05, 0, 0.025, 0),
    box(coat, 0.14, 0.1, 0.09, 0, 0, 0.045), box(coat, 0.05, 0.07, 0.08, -0.08, 0, 0.11),
    box(coat, 0.065, 0.065, 0.085, 0.07, 0, 0.11), box("comb", 0.05, 0.02, 0.035, 0.07, 0, 0.195), box("beak", 0.04, 0.025, 0.022, 0.12, 0, 0.14),
  ], x, y, a), 0, 0, z);
}

export function horse(x: number, y: number, a: number): Primitive[] {
  return stand([
    ...legs("horseDark", 0.19, 0.08, 0.34, 0.065),
    box("horseCoat", 0.55, 0.24, 0.25, 0, 0, 0.31),
    rod([0.22, 0, 0.48], [0.38, 0, 0.76], 0.095, 0.065, "horseCoat", 6), box("horseCoat", 0.22, 0.12, 0.13, 0.45, 0, 0.71), box("horseDark", 0.07, 0.11, 0.09, 0.57, 0, 0.7),
    rod([0.17, 0, 0.55], [0.34, 0, 0.85], 0.04, 0.035, "horseDark", 4), ...[-0.04, 0.04].map((d) => box("horseDark", 0.035, 0.03, 0.07, 0.38, d, 0.83)),
    rod([-0.27, 0, 0.52], [-0.4, 0, 0.18], 0.04, 0.02, "horseDark", 5),
  ], x, y, a);
}

/** A wooden trough with `fill` in it, lying along x. */
export const trough = (x: number, y: number, len: number, fill: string): Primitive[] => [
  ...[-1, 1].map((s) => box("woodDark", 0.05, 0.2, 0.15, x + s * len / 2, y, 0)),
  box("wTimber", len, 0.04, 0.1, x, y - 0.08, 0.06), box("wTimber", len, 0.04, 0.1, x, y + 0.08, 0.06), box("wTimber", len, 0.14, 0.03, x, y, 0.05), box(fill, len - 0.04, 0.12, 0.03, x, y, 0.11),
];

export const hay = (x: number, y: number, r: number, h: number, rng: Rng): Primitive[] => [
  rock("hay", x, y, h * 0.4, r, r, h * 0.55, rng, 0.18, 1), rock("hayPale", x, y, h * 0.85, r * 0.55, r * 0.55, h * 0.3, rng, 0.2, 0),
];

/** Wheat standing: a tuft of stalks and their ears. */
export const wheatTuft = (x: number, y: number, rng: Rng, k = 1): Primitive[] =>
  [[-0.035, 0], [0.03, 0.025], [0.01, -0.03]].flatMap(([dx, dy]) => {
    const h = (0.2 + rng() * 0.07) * k, px = x + dx, py = y + dy;
    return [box("stalk", 0.016, 0.016, h, px, py, 0), box("ear", 0.038, 0.038, 0.09 * k, px, py, h)];
  });

/** A bound sheaf standing on its foot. */
export const stook = (x: number, y: number, s = 1): Primitive[] => [
  cyl("stalk", 0.1 * s, 0.17 * s, x, y, 0, 8, 0.05 * s), cyl("rope", 0.058 * s, 0.035 * s, x, y, 0.16 * s, 8),
  cyl("ear", 0.055 * s, 0.17 * s, x, y, 0.19 * s, 8, 0.12 * s),
];

/** A post-and-rail fence from (ax, ay) to (bx, by). */
export function fence(ax: number, ay: number, bx: number, by: number, h = 0.24): Primitive[] {
  const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.24));
  return [
    ...Array.from({ length: n + 1 }, (_, i) => box("fencePost", 0.055, 0.055, h + 0.05, ax + (bx - ax) * i / n, ay + (by - ay) * i / n, 0)),
    ...[h * 0.45, h * 0.88].map((z) => rod([ax, ay, z], [bx, by, z], 0.019, 0.019, "fenceRail", 4)),
  ];
}

/** A scarecrow: cross of poles, a shirt, a straw hat. */
export const scarecrow = (x: number, y: number, rng: Rng): Primitive[] => [
  box("woodDark", 0.055, 0.055, 0.9, x, y, 0), box("woodDark", 0.66, 0.04, 0.04, x, y, 0.68),
  box("clothBlue", 0.24, 0.12, 0.3, x, y, 0.44), box("clothRed", 0.62, 0.08, 0.09, x, y, 0.655),
  rock("hayPale", x, y, 0.9, 0.11, 0.11, 0.11, rng, 0.12), cyl("hay", 0.2, 0.025, x, y, 0.97, 10), cyl("hay", 0.11, 0.11, x, y, 0.99, 10, 0.05),
];
