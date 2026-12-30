/**
 * The low-poly shapes the item icons are made of: goods (logs, stacks, lumps,
 * piles, vessels, food, cloth). Any size: the bake fits them in the icon. Pure.
 */
import type { Vec3 } from "../../voxelEnv/types.ts";
import { add, ball, bar, box, flat, move, type Poly, yaw } from "../solid.ts";

export const WOOD = 0xb0703a, WOOD_DARK = 0x7d4a28, CUT = 0xf0c98a, IRON = 0xaab4c6, DARK = 0x3f4452, BRASS = 0xe0a832, RED = 0xd8402f, CREAM = 0xf5e8c8, GREEN = 0x5cab3c;

export const many = <T>(n: number, f: (i: number) => T[]): T[] => Array.from({ length: n }, (_, i) => f(i)).flat();
export const both = (f: (side: number) => Poly[]): Poly[] => [...f(1), ...f(-1)];
export const turned = (faces: Poly[], deg: number): Poly[] => move(faces, (p) => yaw(p, deg));

export const log = (at: Vec3, color = WOOD, len = 44, r = 8): Poly[] => [
  ...bar(add(at, [-len / 2, 0, 0]), add(at, [len / 2, 0, 0]), r, r, color, 8),
  ...bar(add(at, [len / 2, 0, 0]), add(at, [len / 2 + 0.8, 0, 0]), r * 0.8, r * 0.8, CUT, 8),
  ...bar(add(at, [len / 2 + 0.8, 0, 0]), add(at, [len / 2 + 1.4, 0, 0]), r * 0.35, r * 0.35, 0xc98e55, 8),
];
export const logs = (color = WOOD): Poly[] => [...log([0, -9, 8], color), ...log([0, 9, 8], color), ...log([0, 0, 22], color)];

/** Flat pieces piled in crossed layers. */
export const stack = (color: number, size: Vec3, layers: number[], gap = 1.5): Poly[] =>
  layers.flatMap((n, k) => many(n, (i) => box([0, (i - (n - 1) / 2) * (size[1] + gap), size[2] / 2 + k * (size[2] + 0.6)], size, color)));

export const ingots = (color: number): Poly[] =>
  [[0, -11, 0], [0, 11, 0], [0, 0, 11]].flatMap(([x, y, z]) => {
    const p = (i: number, j: number, k: number): Vec3 => [x + i * (k ? 14 : 19), y + j * (k ? 5.5 : 9.5), z + k * 10];
    const faces: Vec3[][] = [
      [p(1, -1, 0), p(1, 1, 0), p(1, 1, 1), p(1, -1, 1)], [p(-1, 1, 0), p(-1, -1, 0), p(-1, -1, 1), p(-1, 1, 1)],
      [p(1, 1, 0), p(-1, 1, 0), p(-1, 1, 1), p(1, 1, 1)], [p(-1, -1, 0), p(1, -1, 0), p(1, -1, 1), p(-1, -1, 1)],
      [p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)],
    ];
    return faces.map((pts) => ({ pts, color }));
  });

const SPOTS: Vec3[] = [[-10, -6, 8], [9, -8, 7], [2, 10, 9], [0, 0, 20]];
export const lumps = (color: number, fleck?: number, r = 11): Poly[] =>
  SPOTS.flatMap((p, i) => [...ball(p, [r + (i % 2) * 2, r, r * 0.85], color, 0), ...(fleck ? [...ball(add(p, [5, -5, r * 0.55]), 3.6, fleck, 0), ...ball(add(p, [-4, -7, 1]), 2.8, fleck, 0)] : [])]);

/** A heap of powder or grains. */
export const pile = (color: number, grain: number): Poly[] => [
  ...bar([0, 0, 0], [0, 0, 24], 27, 2, color, 10),
  ...many(10, (i) => ball([Math.cos(i * 2.4) * (8 + i * 1.6), Math.sin(i * 2.4) * (8 + i * 1.6), Math.max(1.5, 19 - i * 1.8)], 3, grain, 0)),
];

export const bottle = (liquid: number): Poly[] => [
  ...bar([0, 0, 0], [0, 0, 22], 14, 14, liquid, 10), ...bar([0, 0, 22], [0, 0, 30], 14, 5, 0xd9eef5, 10), ...bar([0, 0, 30], [0, 0, 37], 5, 5, 0xd9eef5, 8),
  ...bar([0, 0, 37], [0, 0, 43], 6, 6, WOOD, 8), ...box([13, -3, 12], [2, 5, 12], 0xffffff),
];

export const pot = (color: number, band: number): Poly[] => [
  ...bar([0, 0, 0], [0, 0, 16], 11, 18, color, 10), ...bar([0, 0, 16], [0, 0, 28], 18, 10, color, 10), ...bar([0, 0, 28], [0, 0, 33], 10, 12, band, 10),
  ...bar([0, 0, 14], [0, 0, 18], 18.4, 18.6, band, 10),
];

export const barrel = (color: number, band: number): Poly[] => [
  ...bar([0, 0, 0], [0, 0, 17], 15, 19, color, 12), ...bar([0, 0, 17], [0, 0, 34], 19, 15, color, 12), ...bar([0, 0, 34], [0, 0, 35.5], 13, 13, band, 12),
  ...[5, 28].flatMap((z) => bar([0, 0, z], [0, 0, z + 4], 17.8, 17.8, band, 12)),
];

export const basket = (fill: number): Poly[] => [
  ...bar([0, 0, 0], [0, 0, 18], 14, 20, 0xc89450, 10), ...bar([0, 0, 18], [0, 0, 22], 21.5, 21.5, 0x9a6a30, 10),
  ...bar([0, -19, 20], [0, -10, 40], 2.4, 2.4, 0x9a6a30), ...bar([0, -10, 40], [0, 10, 40], 2.4, 2.4, 0x9a6a30), ...bar([0, 10, 40], [0, 19, 20], 2.4, 2.4, 0x9a6a30),
  ...many(4, (i) => ball([Math.cos(i * 1.6) * 9, Math.sin(i * 1.6) * 9, 23], 7, fill, 0)),
];

export const sack = (cloth: number, mark: number): Poly[] => [
  ...ball([0, 0, 15], [18, 18, 17], cloth), ...bar([0, 0, 28], [0, 0, 34], 7, 5, cloth, 8), ...bar([0, 0, 33], [0, 0, 41], 6, 11, cloth, 8), ...bar([0, 0, 31], [0, 0, 34], 7.6, 7.6, WOOD_DARK, 8),
  ...ball([15, -4, 15], [5, 8, 9], mark, 0),
];

export const sheaf = (stem: number, tip: number): Poly[] => [
  ...many(7, (i) => {
    const y = (i - 3) * 4.2, x = (i % 2) * 5 - 2;
    return [...bar([x * 0.3, y * 0.35, 0], [x, y * 1.4, 38 + (i % 3) * 3], 2.4, 1.6, stem, 4), ...ball([x, y * 1.45, 42 + (i % 3) * 3], [3.6, 3.6, 7], tip, 0)];
  }),
  ...bar([0, 0, 13], [0, 0, 19], 8, 8, WOOD_DARK, 8),
];

/** A ring of rope or wire seen from above, two turns. */
export const coil = (color: number, core?: number): Poly[] => [
  ...[[0, 18], [6, 16.5], [12, 15]].flatMap(([z, r]) =>
    many(12, (i) => {
      const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2;
      return bar([Math.cos(a) * r, Math.sin(a) * r, z + 4], [Math.cos(b) * r, Math.sin(b) * r, z + 4], 4.2, 4.2, color, 6);
    })),
  ...(core ? bar([0, 0, 0], [0, 0, 22], 9, 9, core, 8) : []),
  ...bar([17, 0, 6], [27, -9, 2], 3.6, 3, color, 6),
];

export const roll = (color: number, inner: number, n = 2): Poly[] =>
  many(n, (i) => {
    const y = n === 1 ? 0 : (i - (n - 1) / 2) * 19;
    return [...bar([-20, y, 9 + i * 2], [20, y, 9 + i * 2], 9.5, 9.5, color, 10), ...bar([20, y, 9 + i * 2], [20.8, y, 9 + i * 2], 6.5, 6.5, inner, 10), ...bar([20.8, y, 9 + i * 2], [21.6, y, 9 + i * 2], 3, 3, color, 8)];
  });

/** A skin laid flat: a body and four legs. */
export const hide = (color: number): Poly[] => [
  ...box([0, 0, 3], [38, 30, 5], color), ...box([23, 0, 3], [12, 12, 5], color),
  ...both((s) => [...bar([15, s * 13, 3], [27, s * 24, 3], 5, 3, color, 5), ...bar([-15, s * 13, 3], [-27, s * 24, 3], 5, 3, color, 5)]),
  ...box([0, 0, 6], [24, 16, 2], CREAM),
];

export const loaf = (crust: number): Poly[] => [...ball([0, 0, 11], [25, 15, 13], crust), ...[-10, 1, 12].flatMap((x) => bar([x - 3, -9, 22], [x + 4, 9, 22], 2.6, 2.6, CREAM, 5))];

export const drumstick = (meat: number): Poly[] => [
  ...ball([-8, 0, 17], [19, 15, 15], meat), ...bar([6, 0, 17], [25, 0, 17], 5, 4.5, CREAM, 7), ...both((s) => ball([28, s * 4.5, 17], 5.6, CREAM, 0)),
];

export const fish = (body: number, fin: number): Poly[] => [
  ...ball([3, 0, 14], [22, 8, 13], body), ...bar([-17, 0, 14], [-32, 0, 26], 3, 6, fin, 4, 0.4), ...bar([-17, 0, 14], [-32, 0, 2], 3, 6, fin, 4, 0.4),
  ...bar([0, 0, 24], [-8, 0, 33], 5, 1, fin, 4, 0.4), ...flat(ball([16, -7, 18], 3.4, 0xffffff, 0)), ...flat(ball([17, -9, 18], 1.8, 0x1c1c24, 0)),
];

export const egg = (at: Vec3, color: number): Poly[] => [...ball(add(at, [0, 0, 13]), [10, 10, 13.5], color)];

export const can = (label: number, mark: number): Poly[] => [
  ...bar([0, 0, 0], [0, 0, 34], 15, 15, IRON, 12), ...bar([0, 0, 7], [0, 0, 27], 15.6, 15.6, label, 12), ...bar([0, 0, 34], [0, 0, 36], 13, 13, 0xd5dbe6, 12), ...ball([14, -6, 17], [3, 7, 6], mark, 0),
];

export const jug = (): Poly[] => [
  ...bar([0, 0, 0], [0, 0, 24], 15, 16, 0xf4f6fa, 10), ...bar([0, 0, 24], [0, 0, 34], 16, 8, 0xf4f6fa, 10), ...bar([0, 0, 34], [0, 0, 40], 9, 10, 0x6fa8d8, 10),
  ...bar([0, -14, 24], [0, -24, 16], 3, 3, IRON), ...bar([0, -24, 16], [0, -15, 7], 3, 3, IRON), ...bar([0, 0, 10], [0, 0, 16], 16.2, 16.4, 0x6fa8d8, 10),
];

export const crate = (): Poly[] => [
  ...box([0, 0, 17], [34, 34, 34], 0xc88a45), ...[3, 31].flatMap((z) => box([0, 0, z], [36, 36, 5], 0x8a5a2c)),
  ...both((s) => [...bar([17.5, s * 14, 6], [17.5, -s * 14, 28], 2.6, 2.6, 0x8a5a2c, 4), ...bar([s * 14, -17.5, 6], [-s * 14, -17.5, 28], 2.6, 2.6, 0x8a5a2c, 4)]),
];

export const ball2 = (at: Vec3, r: Vec3 | number, color: number): Poly[] => ball(at, r, color, 1);
export const stem = (at: Vec3, h: number, r: number): Poly[] => bar(at, add(at, [0, 0, h]), r, r * 0.8, CREAM, 6);
/** The sharpened end of a peg. */
export const tip = (at: Vec3): Poly[] => bar(add(at, [0, 0, 0]), add(at, [9, 0, 0]), 4.6, 0.4, CUT, 8);

export const wedge = (color: number): Poly[] => {
  const p = (x: number, y: number, z: number): Vec3 => [x, y, z];
  const low = [p(-22, -12, 0), p(24, -12, 0), p(-22, 16, 0)], high = low.map((q): Vec3 => [q[0], q[1], 22]);
  return [{ pts: high, color: 0xfbe07a }, ...[0, 1, 2].map((i) => ({ pts: [low[i], low[(i + 1) % 3], high[(i + 1) % 3], high[i]], color }))];
};

export const handle = (): Poly[] => [...bar([0, -16, 34], [0, -8, 48], 2.2, 2.2, IRON), ...bar([0, -8, 48], [0, 8, 48], 2.2, 2.2, IRON), ...bar([0, 8, 48], [0, 16, 34], 2.2, 2.2, IRON)];

export const book = (cover: number, z: number): Poly[] => [
  ...box([0, 0, z + 1.5], [32, 40, 3], cover), ...box([1, 0, z + 5.5], [30, 37, 5], 0xf4f0e4), ...box([0, 0, z + 9.5], [32, 40, 3], cover), ...box([-15.5, 0, z + 5.5], [3, 40, 9], cover),
];

export const sheet = (paper: number, ink: number): Poly[] => [
  ...box([0, 0, 2], [42, 46, 3], paper), ...[-12, -2, 8].flatMap((x) => flat(box([x, -4, 4], [3, 28, 1], ink))), ...flat(box([11, 12, 4], [12, 3, 1], ink)), ...flat(box([11, 12, 4], [3, 12, 1], ink)),
];

export const envelope = (): Poly[] => [
  ...box([0, 0, 3], [32, 46, 5], 0xf5e8c8), ...flat(bar([-15, -22, 6], [3, 0, 6], 1.2, 1.2, WOOD_DARK, 4)), ...flat(bar([-15, 22, 6], [3, 0, 6], 1.2, 1.2, WOOD_DARK, 4)), ...ball([4, 0, 6], [6, 6, 3], RED, 0),
];

/** Three stakes standing, their points up. */
export const stakes = (): Poly[] => [[-6, -12, 36], [5, 1, 44], [-3, 13, 32]].flatMap(([x, y, h]) => [...bar([x, y, 0], [x, y, h], 5, 5, WOOD, 7), ...bar([x, y, h], [x, y, h + 12], 5, 0.4, CUT, 7)]);
export const sleepers = (): Poly[] => [-13, 13].flatMap((y) => [...box([0, y, 6], [56, 16, 12], 0x6e4428), ...[-18, 18].flatMap((x) => box([x, y, 13.5], [9, 12, 3], IRON))]);
