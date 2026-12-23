/**
 * What stands on the ways: bridges over the water, the hoods of the belts, the
 * sorting arm, buffer stop, signal and electric pole. Facing +x, sheet px. Pure.
 */
import type { Vec3 } from "../voxelEnv/types.ts";
import { add, ball, bar, box, flat, move, type Poly } from "./solid.ts";
import { GAUGE } from "./track.ts";
import type { Anim, Cell } from "./sheet.ts";

const WOOD = 0xb57a42, WOOD_DARK = 0x7d5130, STONE = 0xb4b7bf, STONE_DARK = 0x8a8d96, IRON = 0x8f9aab, DARK = 0x3b4049, ORANGE = 0xf08a24;
const DECK = 7;
const both = (f: (side: number) => Poly[]): Poly[] => [...f(1), ...f(-1)];

/** A deck along x, its height going from `z0` to `z1`, with its guard on the `guards` sides (1 left, -1 right). */
function deck(stone: boolean, z0 = DECK, z1 = DECK, guards: number[] = [1, -1], width = 80): Poly[] {
  // the guards of a one tile deck stay inside the tile
  const edge = width === 80 ? 39 : width / 2 + 2;
  const x0 = -45.5, x1 = 45.5, step = (x1 - x0) / 8, len = x1 - x0;
  const slabs = Array.from({ length: 8 }, (_, i) =>
    box([x0 + step * (i + 0.5), 0, 0], [step - (stone ? 0.3 : 1.4), width, stone ? 7 : 5], stone ? (i & 1 ? STONE : 0xc6c8ce) : i & 1 ? WOOD : 0xc98d50)).flat();
  const sides = guards.flatMap((s) =>
    stone
      ? [...box([0, s * edge, 8], [len, 9, 14], STONE), ...box([0, s * edge, 16], [len, 11, 3], STONE_DARK)]
      : [...box([0, s * (edge - 2), -2], [len, 6, 8], WOOD_DARK), ...[-39, 39].flatMap((x) => box([x, s * (edge - 2), 11], [5, 5, 20], WOOD_DARK)), ...box([0, s * (edge - 2), 21], [len, 4, 4], WOOD)]);
  return move([...slabs, ...sides], (p) => [p[0], p[1], p[2] + z0 + ((z1 - z0) * (p[0] - x0)) / len]);
}

/** The two rails of a track laid on a deck, as wide apart as the flat ones. */
const rails = (): Poly[] => [
  ...[-33, -11, 11, 33].flatMap((x) => box([x, 0, DECK + 4], [9, 72, 2], WOOD_DARK)),
  ...both((s) => box([0, s * GAUGE * 90.5, DECK + 6.5], [91, 5, 3], 0xdfe4ec)),
];

/** A rail bridge sits flush: its rails at the height of the track on the banks. */
const flush = (faces: Poly[]): Poly[] => move(faces, (p) => [p[0], p[1], p[2] - DECK - 6.5]);

const pillar = (stone: boolean): Poly[] =>
  stone
    ? [...box([0, 0, -7], [24, 82, 20], STONE_DARK), ...both((s) => bar([0, s * 46, -17], [0, s * 46, 2], 13, 9, STONE, 4)), ...box([0, 0, 3], [28, 82, 3], STONE)]
    : [...both((s) => [...bar([0, s * 33, -18], [0, s * 33, 4], 5, 5, WOOD_DARK, 6), ...bar([0, s * 33, -12], [0, -s * 33, 1], 2.6, 2.6, WOOD_DARK, 4)]), ...box([0, 0, 2], [10, 80, 5], WOOD_DARK)];

/** The feet of a stone span: two steps of an arch at each end. */
const arch = (): Poly[] => both((s) => [...box([s * 39, 0, -8], [14, 76, 16], STONE_DARK), ...box([s * 27, 0, -3], [10, 76, 7], STONE_DARK)]);

const hood = (x: number, mouth: number): Poly[] => [
  ...both((s) => box([x, s * 27, 13], [40, 9, 26], IRON)),
  ...box([x, 0, 30], [42, 66, 9], ORANGE),
  ...flat(box([x + mouth * 8, 0, 12], [24, 45, 23], 0x1d2027)),
  ...box([x + mouth * 21, 0, 27], [3, 66, 6], 0xffcf3d),
];

/** The arm that moves a piece from behind to in front; `frame` 0 behind, 1 up, 2 in front, 3 up again. */
export function arm(power: boolean, frame: number): Poly[] {
  const paint = power ? ORANGE : WOOD, x = [-40, 0, 40, 0][frame], z = [20, 56, 20, 56][frame];
  const shoulder: Vec3 = [0, 0, 36], wrist: Vec3 = [x, 0, z], elbow: Vec3 = [x * 0.4, 0, Math.max(z, 36) + 20];
  return [
    ...box([0, 0, 4], [30, 30, 8], DARK), ...bar([0, 0, 8], shoulder, 8, 6, IRON, 8),
    ...bar(shoulder, elbow, 5, 4.4, paint, 6), ...bar(elbow, wrist, 4.4, 3.4, paint, 6),
    ...ball(shoulder, 7.5, DARK, 0), ...ball(elbow, 6, DARK, 0), ...ball(wrist, 5, IRON, 0),
    ...both((s) => bar(wrist, add(wrist, [0, s * 8, -11]), 2.4, 1.4, IRON, 4)),
    // the piece it carries on the way there
    ...(frame < 3 ? box(add(wrist, [0, 0, -12]), [11, 11, 10], 0xc88a45) : []),
  ];
}

export const ARM_CELL: Cell = { w: 144, h: 160 };
export const armAnims = (): Anim[] => [false, true].map((power) => ({ label: `arm_${power ? "power" : "hand"}`, frames: 4, draw: (f) => arm(power, f) }));

const pole = (): Poly[] => [...bar([0, 0, 0], [0, 0, 104], 4.4, 3, WOOD_DARK, 6), ...box([0, 0, 2], [13, 13, 5], STONE_DARK), ...bar([0, 0, 92], [0, 34, 92], 2, 2, IRON, 4), ...flat(ball([0, 34, 88], 3.2, 0x58c8e8, 0))];
/** Beside the track, not on it. */
const aside = (faces: Poly[]): Poly[] => move(faces, (p) => [p[0], p[1] - 44, p[2]]);
/** `k` times as high: what stands by a track, beside the big trains. */
const high = (faces: Poly[], k: number): Poly[] => move(faces, (p) => [p[0], p[1], p[2] * k]);

const signal = (lamp: number, z: number): Poly[] =>
  high(aside([...box([0, 0, 3], [14, 14, 6], STONE_DARK), ...bar([0, 0, 0], [0, 0, 56], 2.8, 2.4, IRON, 6), ...box([0, 0, 66], [12, 14, 24], DARK), ...both((s) => flat(ball([s * 7, 0, z], [2, 4.6, 4.6], lamp)))]), 1.7);

/** The standing pieces, seen NE NW SW SE; a bridge end names where the land is. */
export const WORKS: Record<string, () => Poly[]> = {
  bridge_wood_mid: () => deck(false),
  bridge_wood_end: () => deck(false, DECK, 1),
  bridge_wood_pillar: () => pillar(false),
  // a bridge wider than one tile: decks side by side, then one guard on each outer edge
  bridge_wood_deck: () => deck(false, DECK, DECK, [], 91),
  bridge_wood_side: () => deck(false, DECK, DECK, [1], 84),
  bridge_wood_rail: () => flush([...deck(false, DECK, DECK, []), ...rails()]),
  bridge_stone_mid: () => [...arch(), ...deck(true)],
  bridge_stone_end: () => deck(true, DECK, 1),
  bridge_stone_pillar: () => pillar(true),
  bridge_stone_deck: () => deck(true, DECK, DECK, [], 91),
  bridge_stone_side: () => [...arch(), ...deck(true, DECK, DECK, [1], 84)],
  bridge_stone_rail: () => flush([...arch(), ...deck(true), ...rails()]),
  // DIR is where the belt runs
  belt_tunnel_in: () => hood(18, -1),
  belt_tunnel_out: () => hood(-18, 1),
  belt_end: () => [...both((s) => box([30, s * 25, 6], [14, 6, 12], IRON)), ...bar([30, -26, 9], [30, 26, 9], 8, 8, DARK, 8), ...both((s) => ball([30, s * 29, 9], 3.4, ORANGE, 0))],
  // DIR is the side the rail comes from: its two buffers at the height of the cars'
  rail_buffer: () => [
    ...both((s) => [...box([-3, s * 26, 30], [9, 8, 60], DARK), ...bar([-3, s * 26, 40], [-26, s * 26, 1], 3.4, 3.4, DARK, 4), ...ball([7, s * 26, 55], [5, 7, 7], IRON, 0)]),
    ...box([0, 0, 55], [9, 74, 14], 0xd8402f), ...box([4.9, 0, 55], [1, 18, 14], 0xf6efd8),
  ],
  rail_signal_red: () => signal(0xff4a3d, 71),
  rail_signal_green: () => signal(0x54e06a, 61),
  // a platform on the far side of a track that runs along x (dir SE for a track along y), its roof over a car's door
  station: () => move([
    ...box([0, 46, 12], [88, 30, 24], STONE_DARK), ...box([0, 46, 25], [86, 28, 3], STONE),
    ...both((s) => bar([s * 26, 56, 26], [s * 26, 56, 164], 3.2, 2.8, WOOD_DARK, 4)),
    ...box([0, 53, 168], [72, 26, 8], 0xd8402f), ...box([0, 53, 175], [56, 14, 7], 0xb53226),
    ...box([0, 59, 96], [36, 3, 24], 0xf6efd8), ...box([-18, 42, 38], [24, 9, 4], WOOD), ...box([28, 46, 36], [15, 15, 19], 0xc88a45),
  ], (p) => [p[0], p[1] + 9, p[2]]),
  // the same platform going on along the rail, one tile a piece, so that a whole train stands at it
  station_platform: () => [
    ...box([0, 55, 12], [91, 30, 24], STONE_DARK), ...box([0, 55, 25], [91, 28, 3], STONE), ...box([0, 41.5, 26], [91, 3, 3], 0xffcf3d),
  ],
  // the arm at the height of the electric engine's pantograph (262 px)
  pole_electric: () => aside([...high(pole(), 2.9), ...bar([0, 0, 232], [0, 44, 264], 2.2, 2.2, IRON, 4)]),
  pole_wire_end: () => aside([...high(pole(), 2.9), ...bar([0, 0, 284], [-30, 0, 2], 1.2, 1.2, DARK, 4), ...box([-9, 0, 90], [7, 7, 34], STONE_DARK)]),
};

/** The bridges drawn 1 to 5 levels higher (`_up1`...): laid on the water or in a hollow, they meet the banks.
 *  A pillar keeps its foot in the water and grows up to its deck. */
export const RAISED: Record<string, () => Poly[]> = Object.fromEntries(
  Object.entries(WORKS).filter(([id]) => id.startsWith("bridge_")).flatMap(([id, draw]) =>
    [1, 2, 3, 4, 5].map((n) => [`${id}_up${n}`, () => move(draw(), (p) => [p[0], p[1], id.endsWith("pillar") && p[2] < -10 ? p[2] : p[2] + 26 * n])])
  ),
);
