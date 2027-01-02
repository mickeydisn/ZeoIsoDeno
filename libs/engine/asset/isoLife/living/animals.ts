/**
 * The 8 animals of the drawing (references/animaux/animaux-8.png) in low poly:
 * stand, walk, eat, lie down. Facing +x, in sheet px. Pure.
 */
import type { Vec3 } from "../../voxelEnv/types.ts";
import { add, ball, bar, box, flat, move, type Poly, scale } from "../solid.ts";
import { ANIMAL_DRAWN, ANIMAL_IN_P, P } from "../scale.ts";
import type { Anim, Cell } from "../sheet.ts";
import { hen, rabbit } from "./smallAnimals.ts";

export const BEAST_CELL: Cell = { w: 160, h: 184 };
export const BEASTS = ["sheep", "cow", "hen", "deer", "wolf", "boar", "horse", "rabbit"] as const;
export type Beast = typeof BEASTS[number];
export type BeastGesture = "stand" | "walk" | "eat" | "lie";

interface Quad {
  coat: number;
  legs: number;
  hoof: number;
  muzzle: number;
  /** Body: half length, half width, half height. */
  body: Vec3;
  leg: number;
  thick: number;
  /** Neck length and how high it points (degrees). */
  neck: [number, number];
  neckThick: number;
  head: Vec3;
  snout: number;
  ears: number;
  tail: (z: number, x: number) => Poly[];
  extra?: (head: Vec3, body: Vec3, neck: Vec3) => Poly[];
}

const rad = (d: number) => (d * Math.PI) / 180;
const along = (p: Vec3, deg: number, l: number): Vec3 => [p[0] + Math.cos(rad(deg)) * l, p[1], p[2] + Math.sin(rad(deg)) * l];
const both = (f: (side: number) => Poly[]): Poly[] => [...f(1), ...f(-1)];

const QUADS: Record<Exclude<Beast, "hen" | "rabbit">, Quad> = {
  sheep: {
    coat: 0xf1e8d4, legs: 0x8a7866, hoof: 0x4a3c34, muzzle: 0xe2c3a8, body: [27, 19, 18], leg: 19, thick: 4.2, neck: [13, 40], neckThick: 8, head: [10, 9, 10], snout: 10, ears: 7,
    tail: (z, x) => ball([x - 2, 0, z + 4], 7, 0xf1e8d4, 0),
    // the wool: curls all over the back
    extra: (h, c) => [
      ...[-18, -6, 6, 18].flatMap((x, i) => both((s) => ball(add(c, [x, s * 10, 9 - (i % 3)]), 10, 0xf7f0df, 0))),
      ...[-12, 0, 12].flatMap((x) => ball(add(c, [x, 0, 14]), 9, 0xfffaec, 0)),
      ...ball(add(h, [-3, 0, 8]), [8, 9, 6], 0xfffaec, 0),
    ],
  },
  cow: {
    coat: 0xb45a30, legs: 0xa04c28, hoof: 0x3c2e28, muzzle: 0xf0c4ac, body: [36, 19, 20], leg: 27, thick: 5.5, neck: [15, 22], neckThick: 11, head: [12, 11, 12], snout: 12, ears: 9,
    tail: (z, x) => [...bar([x, 0, z + 12], [x - 7, 0, z - 14], 2.4, 1.8, 0xa04c28), ...ball([x - 7, 0, z - 18], [3.5, 3.5, 6], 0x4a2c1c, 0)],
    extra: (h, c) => [
      ...both((s) => [...bar(add(h, [-2, s * 8, 8]), add(h, [0, s * 17, 12]), 2.8, 2.2, 0xf3e8cc), ...bar(add(h, [0, s * 17, 12]), add(h, [3, s * 18, 20]), 2.2, 0.8, 0xf3e8cc)]),
      ...ball(add(c, [-12, 0, -18]), [9, 8, 7], 0xeaa89c, 0),
    ],
  },
  deer: {
    coat: 0xb9703a, legs: 0x9a5a2e, hoof: 0x3c2e28, muzzle: 0x6e4a34, body: [28, 13, 15], leg: 33, thick: 3.6, neck: [24, 56], neckThick: 6.5, head: [9, 8, 9], snout: 11, ears: 10,
    tail: (z, x) => ball([x, 0, z + 8], [5, 5, 6], 0xf4ead6, 0),
    extra: (h) =>
      both((s) => {
        const a = add(h, [-2, s * 5, 7]), b = add(a, [-5, s * 9, 15]), c = add(b, [1, s * 4, 14]);
        return [...bar(a, b, 2.4, 2, 0xe4cfa0), ...bar(b, c, 2, 1, 0xe4cfa0), ...bar(b, add(b, [11, s * 2, 8]), 1.8, 0.8, 0xe4cfa0), ...bar(a, add(a, [10, s * 2, 6]), 1.8, 0.8, 0xe4cfa0), ...bar(c, add(c, [-9, s * 2, 5]), 1.2, 0.8, 0xe4cfa0)];
      }),
  },
  wolf: {
    coat: 0x8d929c, legs: 0xc9c4b8, hoof: 0xa8a49c, muzzle: 0xe8e4da, body: [28, 12, 13], leg: 25, thick: 4.2, neck: [14, 30], neckThick: 9, head: [10, 10, 9.5], snout: 13, ears: 0,
    tail: (z, x) => [...bar([x + 2, 0, z + 5], [x - 14, 0, z - 4], 4, 7, 0x7a7f8a), ...bar([x - 14, 0, z - 4], [x - 24, 0, z - 8], 7, 1, 0x585d68)],
    extra: (h, c) => [...both((s) => bar(add(h, [-3, s * 6, 6]), add(h, [-4, s * 8, 19]), 4.8, 0.5, 0x5c616c, 4)), ...ball(add(c, [-4, 0, 6]), [20, 11, 8], 0x6c717c), ...ball(add(c, [18, 0, -5]), [10, 10, 9], 0xe8e4da)],
  },
  boar: {
    coat: 0x6a4a38, legs: 0x3e2c24, hoof: 0x2c201c, muzzle: 0xc4847a, body: [29, 16, 18], leg: 16, thick: 4.6, neck: [9, -6], neckThick: 13, head: [13, 12, 12], snout: 14, ears: 7,
    tail: (z, x) => bar([x + 2, 0, z + 6], [x - 8, 0, z - 6], 1.8, 1, 0x3e2c24),
    extra: (h, c) => [
      ...[-14, -4, 6, 16].flatMap((x) => bar(add(c, [x, 0, 13]), add(c, [x - 5, 0, 25]), 5, 0.5, 0x2e201a, 4)),
      ...both((s) => [...bar(add(h, [15, s * 6, -8]), add(h, [20, s * 9, -3]), 2.2, 1.4, 0xfff6e0, 5), ...bar(add(h, [20, s * 9, -3]), add(h, [18, s * 10, 3]), 1.4, 0.4, 0xfff6e0, 5)]),
    ],
  },
  horse: {
    coat: 0xa8602e, legs: 0x8e4c24, hoof: 0xe8dcc4, muzzle: 0x5a3826, body: [33, 16, 18], leg: 34, thick: 5.6, neck: [28, 56], neckThick: 9.5, head: [11, 9.5, 11], snout: 15, ears: 9,
    tail: (z, x) => [...bar([x + 2, 0, z + 10], [x - 10, 0, z - 4], 4, 7, 0x2e2220), ...bar([x - 10, 0, z - 4], [x - 10, 0, z - 28], 7, 2, 0x2e2220)],
    extra: (h, _c, n) => [
      ...[0, 0.3, 0.6, 0.85].flatMap((t) => ball([n[0] + (h[0] - n[0]) * t - 7, 0, n[2] + (h[2] - n[2]) * t + 6], [7, 5, 8], 0x2e2220, 0)),
      ...ball(add(h, [4, 0, 9]), [6, 6, 5], 0x2e2220, 0),
    ],
  },
};

function quad(q: Quad, gesture: BeastGesture, f: number): Poly[] {
  const [bx, by, bz] = q.body, lie = gesture === "lie";
  const t = ((f + 0.5) / 6) * Math.PI * 2;
  const cz = (lie ? bz * 0.85 : q.leg + bz * 0.7) + (gesture === "walk" ? Math.abs(Math.cos(t)) * 1.5 : 0);
  const C: Vec3 = [-4, 0, cz];
  const out: Poly[] = [...ball(C, q.body, q.coat)];
  for (const [fx, side, phase] of [[1, 1, 0], [1, -1, Math.PI], [-1, 1, Math.PI], [-1, -1, 0]]) {
    const hip: Vec3 = [-4 + fx * bx * 0.66, side * by * 0.6, lie ? q.thick : cz - bz * 0.35];
    if (lie) {
      const end = add(hip, [fx > 0 ? 17 : 11, side * 4, 0]);
      out.push(...bar(hip, end, q.thick * 1.2, q.thick, q.legs), ...ball(end, q.thick, q.hoof, 0));
      continue;
    }
    const swing = gesture === "walk" ? 24 * Math.sin(t + phase) : 0;
    const lift = gesture === "walk" ? Math.max(0, Math.cos(t + phase)) * 5 : 0;
    const l = hip[2] - 3, foot: Vec3 = [hip[0] + Math.sin(rad(swing)) * l, hip[1], 3 + lift];
    const knee: Vec3 = [(hip[0] + foot[0]) / 2 - (fx < 0 ? 2.5 : 0), hip[1], (hip[2] + foot[2]) / 2 + lift / 2];
    out.push(...bar(hip, knee, q.thick * 1.5, q.thick, q.coat), ...bar(knee, foot, q.thick, q.thick * 0.85, q.legs));
    out.push(...bar([foot[0] + 0.8, foot[1], foot[2] - 3], [foot[0] + 0.3, foot[1], foot[2] + 1], q.thick * 1.15, q.thick * 0.95, q.hoof));
  }
  const base: Vec3 = [-4 + bx * 0.72, 0, cz + bz * 0.3];
  let head = along(base, q.neck[1], q.neck[0] + q.head[0] * 0.5), nose = -20;
  if (gesture === "eat") {
    head = [base[0] + q.neck[0] * 0.6 + 8, 0, q.head[2] + q.snout * 0.6 + [0, 2, 5, 2][f]];
    nose = -62 + [0, 6, 10, 4][f];
  }
  out.push(...bar(base, head, q.neckThick, q.neckThick * 0.72, q.coat));
  out.push(...ball(head, q.head, q.coat));
  const tip = along(head, nose, q.head[0] * 0.5 + q.snout);
  out.push(...bar(along(head, nose, 3), tip, q.head[1] * 0.7, q.head[1] * 0.48, q.coat), ...ball(tip, q.head[1] * 0.55, q.muzzle, 0));
  out.push(...both((s) => flat(box(add(head, [q.head[0] * 0.72, s * q.head[1] * 0.74, 2.5]), [3, 2.6, 3.6], 0x231815))));
  if (q.ears) out.push(...both((s) => bar(add(head, [-3, s * q.head[1] * 0.7, q.head[2] * 0.55]), add(head, [-6, s * (q.head[1] + q.ears * 0.8), q.head[2] * 0.55 + q.ears * 0.55]), 3.6, 0.8, q.coat, 5)));
  out.push(...q.tail(cz, -4 - bx));
  out.push(...(q.extra?.(head, C, base) ?? []));
  return out;
}

/** What takes an animal as first drawn to its size beside a person (scale.ts). */
export const beastScale = (kind: Beast): number => ANIMAL_IN_P[kind] * P / ANIMAL_DRAWN[kind];

function drawn(kind: Beast, gesture: BeastGesture, f: number): Poly[] {
  if (kind === "hen") return hen(gesture, f);
  if (kind === "rabbit") return rabbit(gesture, f);
  return quad(QUADS[kind], gesture, f);
}

export const beast = (kind: Beast, gesture: BeastGesture, f: number): Poly[] => {
  const k = beastScale(kind);
  return move(drawn(kind, gesture, f), (p) => scale(p, k));
};

export const beastAnims = (kind: Beast): Anim[] =>
  ([["stand", 1], ["walk", 6], ["eat", 4], ["lie", 1]] as const).map(([g, frames]) => ({ label: `beast_${kind}_${g}`, frames, draw: (f) => beast(kind, g, f) }));
