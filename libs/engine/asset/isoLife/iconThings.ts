/** The shapes of the icons that are made things: tools, parts, devices and vehicles. Pure. */
import type { Vec3 } from "../voxelEnv/types.ts";
import { add, ball, bar, box, flat, move, type Poly } from "./solid.ts";
import { BRASS, both, CREAM, DARK, IRON, many, RED, WOOD, WOOD_DARK } from "./iconShapes.ts";

/** A drawing made in the y-z plane, turned to face the eye: y to the screen's right, x towards us, z up. */
const facing = (faces: Poly[]): Poly[] => move(faces, (p) => [(p[1] - p[0]) * 0.707, (-p[1] - p[0]) * 0.707, p[2]]);

export type Tool = "axe" | "pickaxe" | "sickle" | "shovel" | "hammer" | "knife" | "rake" | "paintbrush";

export function toolIcon(kind: Tool, head: number): Poly[] {
  // leaning: the grip low on the left, the head high on the right
  const at = (t: number, side = 0): Vec3 => [0, -18 + 36 * t - 0.6 * side, 4 + 44 * t + 0.8 * side];
  const grip = (to = 1) => [...bar(at(0), at(to), 3.6, 3.6, WOOD, 6), ...bar(at(0), at(0.22), 4.2, 4.2, WOOD_DARK, 6)];
  switch (kind) {
    case "axe": return facing([...grip(), ...bar(at(0.86), at(0.86, 17), 5, 12, head, 4, 0.4), ...bar(at(0.86), at(0.86, -7), 5, 4.5, head, 4, 0.6)]);
    case "pickaxe": return facing([...grip(), ...bar(at(0.95), at(0.8, 22), 5.4, 0.8, head, 4), ...bar(at(0.95), at(0.8, -22), 5.4, 0.8, head, 4), ...ball(at(0.95), 5.5, head, 0)]);
    case "sickle": return facing([...grip(0.45), ...bar(at(0.45), at(0.75, -5), 3, 5, head, 4, 0.4), ...bar(at(0.75, -5), at(1.02, 5), 5, 5, head, 4, 0.4), ...bar(at(1.02, 5), at(0.9, 24), 5, 0.5, head, 4, 0.4)]);
    case "shovel": return facing([...grip(0.68), ...bar(at(0.66), at(0.82), 3, 11, head, 4, 0.35), ...bar(at(0.82), at(1.12), 11, 8, head, 4, 0.35), ...bar(at(0, -8), at(0, 8), 2.8, 2.8, WOOD_DARK)]);
    case "rake": return facing([...grip(0.9), ...bar(at(0.92, -15), at(0.92, 15), 3.6, 3.6, WOOD_DARK, 6), ...[-13, -6.5, 0, 6.5, 13].flatMap((s) => bar(at(0.92, s), at(1.14, s), 2.4, 1.2, head, 4))]);
    case "paintbrush": return facing([...grip(0.62), ...bar(at(0.62), at(0.76), 5.6, 6.4, BRASS, 8), ...bar(at(0.76), at(0.96), 7.5, 8.5, CREAM, 8), ...bar(at(0.96), at(1.14, 3), 8.5, 1, head, 8)]);
    case "hammer": return facing([...grip(), ...bar(at(0.95, -14), at(0.95, 14), 9.5, 9.5, head, 6)]);
    case "knife": return facing([...bar(at(0.05), at(0.4), 4.6, 4.6, WOOD_DARK, 6), ...bar(at(0.4), at(0.45), 7, 7, BRASS, 4, 0.6), ...bar(at(0.45), at(0.8), 6, 5.5, head, 4, 0.3), ...bar(at(0.8), at(1.05, 3), 5.5, 0.5, head, 4, 0.3)]);
  }
}

export const torch = (): Poly[] => [
  ...bar([0, -8, 0], [0, 3, 30], 3.4, 4.4, WOOD, 6), ...bar([0, 3, 30], [0, 6, 37], 7, 7, 0x6b4a32, 8),
  ...flat(ball([0, 7, 46], [8, 8, 12], 0xf8931d, 1)), ...flat(ball([5, 5, 43], [5, 5, 8], 0xffd83d, 0)), ...flat(ball([0, 9, 56], [3.5, 3.5, 6], 0xe8481f, 0)),
];

export const chainsaw = (): Poly[] => facing([
  ...box([0, -12, 16], [16, 24, 20], 0xf08a24), ...bar([0, -20, 26], [0, -6, 36], 3, 3, DARK), ...bar([0, -6, 36], [0, -2, 26], 3, 3, DARK),
  ...box([0, 14, 15], [6, 30, 12], IRON), ...ball([0, 29, 15], [3, 6, 6], IRON, 0), ...many(6, (i) => box([0, 3 + i * 5, 22.5], [6.4, 3, 3], DARK)),
]);
export const jackhammer = (): Poly[] => [
  ...bar([0, 0, 0], [0, 0, 14], 1, 3.4, DARK, 5), ...box([0, 0, 24], [14, 14, 22], 0xf2c230), ...bar([0, 0, 35], [0, 0, 44], 4, 4, DARK), ...bar([0, -17, 45], [0, 17, 45], 3.4, 3.4, DARK, 6),
];
export const drill = (): Poly[] => facing([
  ...box([0, -4, 30], [16, 28, 17], 0x2f8fd8), ...box([0, -10, 14], [12, 11, 20], DARK), ...bar([0, 10, 30], [0, 18, 30], 7, 6, IRON, 8), ...bar([0, 18, 30], [0, 34, 30], 3, 0.6, IRON, 5),
]);
export const brushcutter = (): Poly[] => facing([
  ...bar([0, -24, 36], [0, 18, 8], 2.6, 2.6, IRON), ...box([0, -24, 38], [12, 14, 12], 0x54a838), ...bar([0, -6, 26], [0, -2, 36], 2.4, 2.4, DARK),
  ...bar([0, 20, 6], [0, 20, 8], 15, 15, 0xd5dbe6, 10), ...bar([0, 20, 8], [0, 20, 12], 5, 5, RED, 8),
]);

export const nails = (): Poly[] => [[-12, -8, 20], [2, 6, 75], [14, -4, -35]].flatMap(([x, y, a]) =>
  move([...bar([0, -16, 4], [0, 12, 4], 1, 3, IRON, 6), ...bar([0, 12, 4], [0, 16, 4], 7, 7, IRON, 8)], (p) => {
    const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
    return [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c, p[2] + (x + 12) * 0.25];
  }));

export const hinge = (): Poly[] => [
  ...box([0, -13, 3], [34, 22, 5], IRON), ...box([0, 13, 3], [34, 22, 5], IRON), ...bar([-19, 0, 7], [19, 0, 7], 5, 5, DARK, 8),
  ...[-10, 10].flatMap((x) => [...ball([x, -15, 6], 3, DARK, 0), ...ball([x, 15, 6], 3, DARK, 0)]),
];

/** A wheel or a gear standing up, seen full face. */
export function cog(color: number, teeth: number, spokes: number): Poly[] {
  const R = 20, at = (a: number, r: number, x = 0): Vec3 => [x, Math.cos(a) * r, 24 + Math.sin(a) * r];
  return facing([
    ...many(16, (i) => bar(at((i / 16) * Math.PI * 2, R), at(((i + 1) / 16) * Math.PI * 2, R), 4.6, 4.6, color, 6)),
    ...many(teeth, (i) => bar(at((i / teeth) * Math.PI * 2, R + 2), at((i / teeth) * Math.PI * 2, R + 10), 4.4, 3.4, color, 4)),
    ...many(spokes, (i) => bar(at((i / spokes) * Math.PI * 2, 2), at((i / spokes) * Math.PI * 2, R), 2.8, 2.8, color, 5)),
    ...bar([-5, 0, 24], [6, 0, 24], 7, 7, DARK, 10),
  ]);
}

export const pipe = (color: number): Poly[] => [
  ...bar([-22, 0, 12], [10, 0, 12], 9, 9, color, 10), ...ball([10, 0, 12], 10.5, color), ...bar([10, 0, 12], [10, 0, 40], 9, 9, color, 10),
  ...bar([-26, 0, 12], [-21, 0, 12], 12, 12, DARK, 10), ...bar([10, 0, 38], [10, 0, 43], 12, 12, DARK, 10),
];
export const boiler = (): Poly[] => [
  ...bar([-18, 0, 22], [16, 0, 22], 17, 17, 0xc87a3c, 12), ...[-12, 0, 11].flatMap((x) => bar([x, 0, 22], [x + 3, 0, 22], 18, 18, BRASS, 12)),
  ...ball([16, 0, 22], [6, 16, 16], 0xc87a3c), ...bar([-6, 0, 37], [-6, 0, 47], 5, 5, DARK), ...flat(ball([22, 0, 24], [1.5, 6, 6], CREAM)), ...both((s) => box([0, s * 10, 4], [24, 6, 8], DARK)),
];
export const piston = (): Poly[] => [
  ...bar([0, 0, 24], [0, 0, 44], 14, 14, IRON, 12), ...[28, 33].flatMap((z) => bar([0, 0, z], [0, 0, z + 2], 14.6, 14.6, DARK, 12)), ...bar([0, 0, 8], [0, 0, 24], 4.5, 4.5, 0xd5dbe6, 8), ...bar([-6, 0, 6], [6, 0, 6], 8, 8, DARK, 8),
];
export const part = (): Poly[] => [...cog(IRON, 8, 0), ...move(cog(BRASS, 7, 0), (p) => [p[0] * 0.5 + 8, p[1] * 0.5 + 17, p[2] * 0.5])];
export const rail = (): Poly[] => [
  ...[-14, 0, 14].flatMap((x) => box([x, 0, 2], [8, 44, 4], WOOD_DARK)),
  ...both((s) => [...box([0, s * 12, 6], [46, 7, 3], DARK), ...box([0, s * 12, 9], [46, 3, 4], IRON), ...box([0, s * 12, 12], [46, 6, 3], 0xdfe4ec)]),
];
export const wagonToy = (): Poly[] => [
  ...box([0, 0, 24], [44, 28, 18], 0xb4553a), ...box([0, 0, 34], [46, 30, 3], DARK), ...box([0, 0, 13], [46, 24, 5], DARK),
  ...[-13, 13].flatMap((x) => both((s) => bar([x, s * 13, 9], [x, s * 17, 9], 9, 9, DARK, 10))),
];
export const engineToy = (): Poly[] => [
  ...bar([-6, 0, 26], [22, 0, 26], 13, 13, 0x3d7a5a, 10), ...box([-16, 0, 30], [20, 30, 30], 0x2f6247), ...box([-16, 0, 47], [24, 34, 5], DARK),
  ...bar([14, 0, 36], [14, 0, 50], 4.5, 7, DARK, 8), ...ball([2, 0, 40], 6, BRASS, 0), ...box([3, 0, 13], [52, 24, 6], RED), ...bar([22, 0, 26], [26, 0, 26], 11, 11, DARK, 10),
  ...[-14, 4, 18].flatMap((x) => both((s) => bar([x, s * 13, 9], [x, s * 17, 9], 9, 9, DARK, 10))),
];

export const lamp = (): Poly[] => [
  ...bar([0, 0, 0], [0, 0, 6], 15, 12, BRASS, 10), ...bar([0, 0, 6], [0, 0, 16], 9, 11, BRASS, 10), ...flat(ball([0, 0, 27], [11, 11, 13], 0xffe27a)),
  ...flat(ball([8, -5, 26], [3, 4, 7], 0xf8931d, 0)), ...bar([0, 0, 38], [0, 0, 44], 9, 5, BRASS, 10),
];
export const bulb = (): Poly[] => [...flat(ball([0, 0, 32], [15, 15, 16], 0xfff08a)), ...flat(ball([10, -7, 37], 3.4, 0xffffff, 0)), ...bar([0, 0, 6], [0, 0, 18], 7, 8, IRON, 8), ...[8, 13].flatMap((z) => bar([0, 0, z], [0, 0, z + 2], 8.4, 8.4, DARK, 8)), ...ball([0, 0, 5], 4, DARK, 0)];
export const battery = (body: number, cap: number): Poly[] => [
  ...bar([0, 0, 0], [0, 0, 28], 14, 14, body, 12), ...bar([0, 0, 28], [0, 0, 38], 14.2, 14.2, cap, 12), ...bar([0, 0, 38], [0, 0, 43], 5, 5, IRON, 8),
  ...flat(box([14.6, -3, 16], [1, 4, 12], CREAM)), ...flat(box([14.6, -3, 16], [1, 12, 4], CREAM)),
];
export const radio = (): Poly[] => [
  ...box([0, 0, 17], [18, 42, 30], WOOD), ...box([10, -9, 17], [2, 18, 20], DARK), ...flat(ball([10.5, 11, 23], [1.5, 6, 6], CREAM)), ...ball([11, 11, 9], 3.6, BRASS, 0),
  ...bar([0, 14, 32], [-6, 26, 52], 1.6, 1.2, IRON, 4), ...ball([-6, 26, 52], 3, RED, 0),
];
export const circuit = (board: number): Poly[] => [
  ...box([0, 0, 4], [42, 42, 5], board), ...box([4, 2, 9], [16, 16, 6], DARK), ...many(4, (i) => [...flat(box([4, -13 + i * 8.6, 7], [28, 2, 1.4], 0xf2c84a)), ...ball([-15, -13 + i * 9, 10], 3.4, i & 1 ? RED : BRASS, 0)]),
];
export const chip = (): Poly[] => [
  ...box([0, 0, 8], [28, 28, 10], DARK), ...flat(box([0, 0, 13.4], [13, 13, 1], 0x57d8ff)),
  ...[-9, 0, 9].flatMap((t) => [...both((s) => box([t, s * 18, 5], [5, 9, 3], BRASS)), ...both((s) => box([s * 18, t, 5], [9, 5, 3], BRASS))]),
];
export const magnet = (): Poly[] => facing([
  ...many(6, (i) => {
    const at = (k: number): Vec3 => [0, Math.cos(Math.PI * (1 + k / 6)) * 16, 20 + Math.sin(Math.PI * (1 + k / 6)) * 16];
    return bar(at(i), at(i + 1), 7.5, 7.5, RED, 8);
  }),
  ...both((s) => [...bar([0, s * 16, 20], [0, s * 16, 36], 7.5, 7.5, RED, 8), ...bar([0, s * 16, 36], [0, s * 16, 46], 7.6, 7.6, 0xd5dbe6, 8)]),
]);
export const dynamo = (): Poly[] => [
  ...box([0, 0, 4], [38, 30, 8], DARK), ...bar([-14, 0, 22], [12, 0, 22], 15, 15, 0x3d7ab8, 12), ...many(3, (i) => bar([-10 + i * 8, 0, 22], [-6 + i * 8, 0, 22], 16, 16, 0xc87a3c, 12)),
  ...bar([12, 0, 22], [20, 0, 22], 5, 5, IRON, 8), ...bar([20, 0, 22], [24, 0, 22], 11, 11, BRASS, 10),
];
export const reel = (): Poly[] => [...cog(DARK, 0, 3), ...facing(bar([-2, 0, 24], [3, 0, 24], 14, 14, 0x8a5a3a, 14)), ...facing(bar([3, 0, 24], [6, 0, 24], 5, 5, CREAM, 8))];
export const compass = (): Poly[] => [
  ...bar([0, 0, 0], [0, 0, 10], 24, 24, BRASS, 14), ...bar([0, 0, 10], [0, 0, 11], 19, 19, CREAM, 14),
  ...bar([0, 0, 13], [13, -9, 13], 4, 0.5, RED, 4, 0.5), ...bar([0, 0, 13], [-13, 9, 13], 4, 0.5, DARK, 4, 0.5), ...ball([0, 0, 13], 3.2, BRASS, 0), ...bar([-22, -12, 6], [-27, -15, 8], 4, 4, BRASS, 8),
];
export const pulley = (): Poly[] => [...cog(WOOD, 0, 4), ...facing([...both((s) => bar([s * 6, 0, 24], [s * 6, 0, 50], 3, 3, IRON, 4)), ...bar([-7, 0, 50], [7, 0, 50], 3.6, 3.6, IRON), ...bar([0, -20, 24], [0, -20, 0], 2.4, 2.4, 0xd9b060), ...bar([0, 20, 24], [0, 20, 6], 2.4, 2.4, 0xd9b060)])];
export const lens = (glass: number, rim: number): Poly[] => facing([
  ...many(14, (i) => {
    const at = (k: number): Vec3 => [0, Math.cos((k / 14) * Math.PI * 2) * 18, 28 + Math.sin((k / 14) * Math.PI * 2) * 18];
    return bar(at(i), at(i + 1), 4, 4, rim, 6);
  }),
  ...flat(bar([-1, 0, 28], [1, 0, 28], 17, 17, glass, 14)), ...flat(bar([1, -6, 34], [2, -6, 34], 4.5, 4.5, 0xffffff, 8)), ...bar([0, -13, 15], [0, -24, 2], 3.6, 4.4, WOOD_DARK),
]);
export const pane = (color: number): Poly[] => facing([...box([0, 0, 24], [4, 38, 40], color), ...both((s) => box([0, s * 20, 24], [6, 4, 44], WOOD)), ...[3, 45].flatMap((z) => box([0, 0, z], [6, 44, 4], WOOD)), ...flat(bar([3, -12, 20], [3, 2, 38], 2.2, 2.2, 0xffffff, 4))]);
export const solar = (): Poly[] => move(
  [...box([0, 0, 2], [44, 46, 4], IRON), ...[-11, 11].flatMap((x) => [-15, 0, 15].flatMap((y) => box([x, y, 4.6], [19, 12.6, 1.4], 0x2a4f9e)))],
  (p) => [p[0] * 0.86 - p[2] * 0.5, p[1], 14 + p[0] * 0.5 + p[2] * 0.86],
);
export const porthole = (): Poly[] => lens(0x6fb8e8, BRASS).filter((f) => f.color !== WOOD_DARK);
export const tank = (color: number): Poly[] => [...bar([-18, 0, 20], [18, 0, 20], 16, 16, color, 12), ...both((s) => ball([s * 18, 0, 20], [8, 15.5, 15.5], color)), ...bar([0, 0, 35], [0, 0, 42], 5, 5, RED), ...[-10, 10].flatMap((x) => box([x, 0, 4], [6, 26, 8], DARK))];
export const beacon = (lit: number): Poly[] => [...bar([0, 0, 0], [0, 0, 8], 18, 16, DARK, 8), ...bar([0, 0, 8], [0, 0, 30], 11, 8, 0xf08a24, 8), ...flat(ball([0, 0, 37], [9, 9, 9], lit)), ...bar([0, 0, 45], [0, 0, 54], 1.4, 1, IRON, 4)];
export const computer = (screen: number): Poly[] => [...box([0, 0, 5], [24, 38, 10], 0xc3ccda), ...box([-6, 0, 24], [6, 36, 28], 0xc3ccda), ...flat(box([-2.6, 0, 24], [1, 30, 22], screen)), ...many(5, (i) => box([6, -12 + i * 6, 11], [5, 4, 2], DARK))];
export const core = (glow: number): Poly[] => [...flat(ball([0, 0, 24], 11, glow)), ...many(3, (i) => many(12, (k) => {
  const at = (n: number): Vec3 => {
    const a = (n / 12) * Math.PI * 2, c = Math.cos(a) * 21, s = Math.sin(a) * 21;
    return i === 0 ? [c, s, 24] : i === 1 ? [c * 0.5, c * 0.85, 24 + s] : [c * 0.85, -c * 0.5, 24 + s];
  };
  return bar(at(k), at(k + 1), 2.4, 2.4, BRASS, 4);
}))];
export const hullPlate = (): Poly[] => facing([...box([0, 0, 24], [8, 40, 40], 0xd3dae6), ...[-14, 14].flatMap((y) => [10, 38].flatMap((z) => ball([4.5, y, z], 3.2, DARK, 0))), ...box([4.5, 0, 24], [1, 40, 7], 0xf08a24)]);
export const rocket = (): Poly[] => [...bar([0, 0, 22], [0, 0, 36], 11, 9, IRON, 12), ...bar([0, 0, 2], [0, 0, 22], 19, 9, DARK, 12), ...bar([0, 0, 36], [0, 0, 46], 13, 13, 0xf08a24, 12), ...[-1, 1].flatMap((s) => bar([0, s * 14, 40], [0, s * 10, 24], 2, 2, BRASS)), ...flat(ball([0, 0, 2], [13, 13, 3], 0xf8931d, 0))];
export const jerrycan = (color: number, mark: number): Poly[] => facing([...box([0, 0, 20], [16, 32, 40], color), ...box([0, 6, 44], [10, 14, 6], color), ...bar([0, -9, 40], [0, -13, 50], 4, 4, DARK), ...bar([8.6, -10, 8], [8.6, 10, 30], 2.4, 2.4, mark, 4), ...bar([8.6, 10, 8], [8.6, -10, 30], 2.4, 2.4, mark, 4)]);
export const crystal = (color: number, n = 4): Poly[] => [[0, 0, 44, 9], [-13, 6, 26, 7], [12, -7, 30, 7], [6, 13, 20, 6], [-8, -12, 22, 6]].slice(0, n).flatMap(([x, y, h, r]) => [...bar([x * 0.5, y * 0.5, 0], [x, y, h * 0.7], r, r, color, 6), ...bar([x, y, h * 0.7], [x * 1.15, y * 1.15, h], r, 0.3, color, 6)]);
export const coral = (color: number): Poly[] => [...bar([0, 0, 0], [0, 0, 18], 6, 5, color), ...[[-18, -4, 36], [15, 6, 42], [2, -12, 30], [-4, 12, 46]].flatMap(([x, y, z]) => [...bar([0, 0, 12], [x, y, z], 4.6, 3, color), ...ball([x, y, z], 4.2, color, 0), ...bar([x * 0.6, y * 0.6, z * 0.65], [x * 1.1, y * 0.6 - 6, z * 0.9], 2.6, 2, color), ...ball([x * 1.1, y * 0.6 - 6, z * 0.9], 2.6, color, 0)])];
/** A crack across a broken thing. */
export const crack = (): Poly[] => facing(flat([[[22, -12, 44], [22, 2, 30]], [[22, 2, 30], [22, -7, 22]], [[22, -7, 22], [22, 10, 6]]].flatMap(([a, b]) => bar(a as Vec3, b as Vec3, 2.8, 2.8, 0xff2f2f, 4))));
