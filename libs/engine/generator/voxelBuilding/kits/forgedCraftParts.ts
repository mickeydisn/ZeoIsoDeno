/** Shared by the later worked buildings: a light yard, a small house, goods in and out, lamps. */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { rod } from "./camp.ts";
import { beam, block, courses, foot, glowWindow, ladder, lampPost } from "./forgedParts.ts";
import { ring } from "./forgedRound.ts";
import { box, cyl } from "./hameauOutils.ts";

/** How many of `n` goods a fill (0..1) shows. */
export const count = (fill: number, n: number): number => Math.ceil(fill * n);

/** The floor of a `n` x `n` building: worn light paving, a lamp on each front corner and one at the back. */
export function court(n: number, seed: number): Primitive[] {
  const a = n / 2 - 0.14;
  return [...foot(n - 0.08, n - 0.08, seed, 0.08), ...lampPost(-a, a - 0.3, 1.1), ...lampPost(a, a - 0.3, 1.1), ...lampPost(a, -0.2, 1.3)];
}

/** A small house seen from above: walls, a sloping roof, a door of true size, a lit window and a ladder. */
export function house(x: number, y: number, w: number, d: number, seed: number, wall = "wBrick", roof: [string, string, string] = ["wShingle", "wShingleB", "wShingleHi"], h = 0.82): Primitive[] {
  const front = y + d / 2;
  return [
    ...block("wStoneB", w + 0.08, d + 0.08, 0.12, x, y, 0.06, "wStoneHi"), box(wall, w, d, h, x, y, 0.1),
    ...[-1, 1].flatMap((s) => beam([x + s * w / 2, front, 0.1], [x + s * w / 2, front, h + 0.1], 0.05)),
    ...courses(x, w + 0.12, y - d / 2 - 0.08, h + 0.55, front + 0.08, h + 0.08, 4, roof, seed, Math.max(3, Math.round(w / 0.24))),
    box("wTar", 0.34, 0.05, 0.69, x - w * 0.2, front + 0.01, 0.1), box("wBrassHi", 0.04, 0.03, 0.04, x - w * 0.2 + 0.1, front + 0.05, 0.42),
    ...glowWindow(x + w * 0.22, front + 0.01, 0.34, Math.min(0.32, w * 0.25), 0.24, 1, "wTimber"),
    ...ladder([x + w / 2 - 0.1, front + 0.2, 0.08], [x + w / 2 - 0.1, front + 0.05, h + 0.2]),
  ];
}

/** A barrel, a churn or a drum standing on the ground, with its two hoops. */
export function keg(role: string, x: number, y: number, z: number, r: number, h: number, hoop = "wIron"): Primitive[] {
  return [cyl(role, r, h, x, y, z, 10, r * 0.92), cyl(hoop, r * 1.05, h * 0.1, x, y, z + h * 0.2, 10), cyl(hoop, r * 1.02, h * 0.1, x, y, z + h * 0.68, 10), cyl("wEnd", r * 0.7, 0.015, x, y, z + h, 10)];
}

/** A wooden crate with iron corners. */
export function chest(x: number, y: number, z: number, s: number, role = "wSawn"): Primitive[] {
  return [...block(role, s, s, s * 0.75, x, y, z, "wEnd", 0.02), box("wTar", s + 0.01, s * 0.14, 0.015, x, y, z + s * 0.75)];
}

/** A tied sack. */
export function bag(role: string, x: number, y: number, z: number, r: number, seed: number): Primitive[] {
  return [{ shape: "blob", detail: 1, role, jitter: 0.08, seed, pos: [x, y, z + r], rot: [0, 0, seed], scale: [r, r, r * 1.2] }, cyl("wRope", r * 0.3, r * 0.4, x, y, z + r * 2, 6, r * 0.45)];
}

/** A great vat: thick wall, brass lip, its content seen from above. */
export function vat(body: string, fill: string, x: number, y: number, z: number, r: number, h: number): Primitive[] {
  return [cyl(body, r * 0.9, h, x, y, z, 16, r), ...ring("wBrass", x, y, z + h, r, 0.06, 16), ...ring("wIron", x, y, z + h * 0.45, r * 0.97, 0.04, 16), cyl(fill, r * 0.93, 0.02, x, y, z + h, 16)];
}

/** A round dial lying flat: brass rim, pale face, marks. */
export function dial(x: number, y: number, z: number, r: number, face = "wIns"): Primitive[] {
  return [cyl("wIron", r * 1.08, 0.08, x, y, z, 20), cyl(face, r, 0.02, x, y, z + 0.08, 20), ...ring("wBrass", x, y, z + 0.11, r * 1.03, 0.05, 20),
    ...Array.from({ length: 8 }, (_, i) => rod([x + Math.cos(i * Math.PI / 4) * r * 0.72, y + Math.sin(i * Math.PI / 4) * r * 0.72, z + 0.11], [x + Math.cos(i * Math.PI / 4) * r * 0.92, y + Math.sin(i * Math.PI / 4) * r * 0.92, z + 0.11], 0.025, 0.025, "wSoot", 4))];
}
