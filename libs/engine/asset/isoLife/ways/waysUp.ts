/**
 * The ways up to a high bridge (BRIDGES.md), one tile each, DIR (+x) being down or the open side: each hangs from
 * the edge of its tile, as the step of a path does. Wooden and stone stairs and the ramp of blocks of a cart (one
 * level), the stone facing of an earth bank, the abutments where a bank meets the deck, a ladder. Sheet px, a level
 * is 26 of them, z = 0 on the tile the piece is laid on. Pure.
 */
import type { Vec3 } from "../../voxelEnv/types.ts";
import { bar, box, type Poly } from "../solid.ts";

const LEVEL = 26, END = 45.5;
const COBBLE = 0xc4bba9;
const STONE = 0xc3b9a6, STONE_B = 0xb3a893, DARK_STONE = 0x8f8575, CAP = 0xdcd4c2;
const WOOD = 0xb57a42, WOOD_DARK = 0x6b4a30, WOOD_LIGHT = 0xc98d50;

const both = (f: (side: number) => Poly[]): Poly[] => [...f(1), ...f(-1)];

/** A block along x of half width `w`, from `low` up to a top going from `a` at x0 to `b` at x1. */
function prism(x0: number, x1: number, y: number, w: number, low: number, a: number, b: number, side: number, top = side): Poly[] {
  const q = (color: number, ...pts: Vec3[]): Poly => ({ pts, color });
  return [
    q(side, [x1, y + w, low], [x0, y + w, low], [x0, y + w, a], [x1, y + w, b]),
    q(side, [x0, y - w, low], [x1, y - w, low], [x1, y - w, b], [x0, y - w, a]),
    q(top, [x0, y - w, a], [x1, y - w, b], [x1, y + w, b], [x0, y + w, a]),
    q(side, [x1, y - w, low], [x1, y + w, low], [x1, y + w, b], [x1, y - w, b]),
    q(side, [x0, y + w, low], [x0, y - w, low], [x0, y - w, a], [x0, y + w, a]),
  ];
}

/** Where the stairs and the ramp start on their tile and end below the next one. */
const TOP = END - 16, BOTTOM = END + 24;

/** One level of stairs down towards +x: planks on stringers with a handrail, or stone between two cheeks. */
function stairs(stone: boolean): Poly[] {
  const steps = 3, run = (BOTTOM - TOP) / steps, rise = LEVEL / steps, wide = 46;
  const treads = Array.from({ length: steps }, (_, i) => {
    const x = TOP + run * (i + 0.5), z = -rise * (i + 1) + 2;
    return stone
      ? [...box([x, 0, (z - LEVEL) / 2 - 1], [run, wide, z + LEVEL], i & 1 ? STONE_B : STONE), ...box([x - 1, 0, z], [run + 2, wide + 2, 3], CAP)]
      : box([x, 0, z - 1], [run + 1.5, wide, 4], i & 1 ? WOOD_LIGHT : WOOD);
  }).flat();
  const sides = both((s) => {
    const y = s * (wide / 2 + 3);
    if (stone) return [...prism(TOP - 4, BOTTOM, y, 4, -LEVEL - 2, 5, -LEVEL + 5, STONE_B), ...bar([TOP - 4, y, 6], [BOTTOM, y, -LEVEL + 6], 4, 4, CAP, 4, 1.3)];
    return [
      ...bar([TOP - 4, y, -3], [BOTTOM, y, -LEVEL - 3], 3.4, 3.4, WOOD_DARK, 4),
      ...bar([TOP - 3, y, 22], [BOTTOM - 2, y, -LEVEL + 22], 2.4, 2.4, WOOD, 4),
      ...box([TOP - 3, y, 10], [5, 5, 26], WOOD_DARK),
      ...box([BOTTOM - 3, y, -LEVEL + 9], [5, 5, 30], WOOD_DARK),
    ];
  });
  return [...treads, ...sides];
}

/** The ramp of blocks of a cart, one level down towards +x, ridges across it and a kerb of wood on each side. */
function ramp(): Poly[] {
  const wide = 30, at = (x: number) => (-LEVEL * (x - TOP)) / (BOTTOM - TOP);
  return [
    ...prism(TOP, BOTTOM, 0, wide, -LEVEL - 2, 1, -LEVEL + 1, STONE_B, COBBLE),
    ...[0.15, 0.4, 0.65, 0.9].flatMap((k) => {
      const x = TOP + (BOTTOM - TOP) * k;
      return bar([x, -wide + 5, at(x) + 1.6], [x, wide - 5, at(x) + 1.6], 1.3, 1.3, DARK_STONE, 4);
    }),
    ...both((s) => bar([TOP, s * (wide - 3), 3], [BOTTOM, s * (wide - 3), -LEVEL + 3], 3.2, 3.2, WOOD_DARK, 4)),
  ];
}

/** The face of a wall on the edge of the tile, from z = 0 down `n` levels: courses of stone, joints in turns. */
function wall(n: number): Poly[] {
  const high = LEVEL * n, courses = 2 * n, tall = high / courses;
  return Array.from({ length: courses }, (_, i) => {
    const z = -tall * (i + 0.5), shift = i & 1 ? 0 : 11;
    return [
      ...box([END - 2.5, 0, z], [5, 2 * END, tall], DARK_STONE),
      ...[-34, -11, 12, 35].flatMap((y) => box([END + 0.5, Math.min(34, y + shift), z], [2, 21, tall - 1.6], (y + i) & 1 ? STONE : STONE_B)),
    ];
  }).flat();
}

/** An earth bank faced with stone, one level. */
const facing = (): Poly[] => [...wall(1), ...box([END - 1, 0, 0], [9, 2 * END, 3], CAP)];

/** Where a bank meets a stone deck `n` levels up: a full wall, two pilasters, a coping and its footing. */
const stoneAbutment = (n: number): Poly[] => [
  ...wall(n),
  ...both((s) => [...box([END + 1, s * 38, -LEVEL * n / 2], [8, 13, LEVEL * n], STONE_B), ...box([END + 1, s * 38, 5], [11, 16, 10], CAP)]),
  ...box([END - 1, 0, 0], [9, 2 * END, 3.5], CAP),
  ...box([END + 2, 0, -LEVEL * n + 3], [10, 2 * END, 6], DARK_STONE),
];

/** The same of wood: planks held by three posts, braced, with a beam under the deck. */
function woodAbutment(n: number): Poly[] {
  const high = LEVEL * n, planks = 3 * n, tall = high / planks;
  return [
    ...Array.from({ length: planks }, (_, i) => box([END - 2, 0, -tall * (i + 0.5)], [5, 2 * END, tall - 1.2], i & 1 ? WOOD : WOOD_LIGHT)).flat(),
    ...[-39, 0, 39].flatMap((y) => [...bar([END + 2, y, -high], [END + 2, y, 3], 4.6, 4.6, WOOD_DARK, 6)]),
    ...both((s) => bar([END + 13, s * 39, -high], [END + 3, s * 39, -high * 0.35], 3, 3, WOOD_DARK, 4)),
    ...box([END, 0, -1], [10, 2 * END, 5], WOOD_DARK),
  ];
}

/** A wooden ladder from the water up to a deck `n` levels above it, hung on the edge of the tile. */
function ladder(n: number): Poly[] {
  const low = -LEVEL * n, x = END + 4;
  return [
    ...both((s) => bar([x + 3, s * 10, low - 2], [x, s * 10, 12], 2.6, 2.4, WOOD_DARK, 4)),
    ...Array.from({ length: Math.floor(-low / 9) + 1 }, (_, i) => bar([x + 1.5, -10, low + 9 * i + 4], [x + 1.5, 10, low + 9 * i + 4], 1.8, 1.8, WOOD_LIGHT, 4)).flat(),
  ];
}

/** The head of a way up seen from behind: its landing on the edge and the two posts one goes down between. */
function head(stone: boolean, wide: number): Poly[] {
  const post = stone ? STONE_B : WOOD_DARK, cap = stone ? CAP : WOOD_LIGHT;
  return [
    ...box([END - 4, 0, 1], [8, wide, 2], stone ? CAP : WOOD),
    ...both((s) => [...box([END - 4, s * (wide / 2 + 3), 7], [7, 7, 14], post), ...box([END - 4, s * (wide / 2 + 3), 15], [10, 10, 4], cap)]),
  ];
}

/** What shows of a way on a far side, where its own pieces over the edge would be loose tips. */
export const FAR_HEADS: Record<string, () => Poly[]> = {
  stairs_wood: () => head(false, 46), stairs_stone: () => head(true, 46), ramp_block: () => head(true, 60),
};

/** A piece on a far side (NE, NW) is hidden below its tile by the tile itself: only what stands over the edge. */
export function overEdge(faces: Poly[]): Poly[] {
  return faces.flatMap((f) => {
    const pts: Vec3[] = [];
    f.pts.forEach((a, i) => {
      const b = f.pts[(i + 1) % f.pts.length], da = a[2] + 1, db = b[2] + 1;
      if (da >= 0) pts.push(a);
      if (da * db < 0) pts.push([0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * da) / (da - db)) as Vec3);
    });
    return pts.length < 3 ? [] : [{ ...f, pts }];
  });
}

const HIGH = [1, 2, 3, 4, 5];

export const WAYS_UP: Record<string, () => Poly[]> = Object.fromEntries([
  ["stairs_wood", () => stairs(false)], ["stairs_stone", () => stairs(true)], ["ramp_block", ramp],
  ["bank_stone", facing], ["ladder_up3", () => ladder(3)],
  ...HIGH.map((n) => [`abutment_wood_up${n}`, () => woodAbutment(n)]),
  ...HIGH.map((n) => [`abutment_stone_up${n}`, () => stoneAbutment(n)]),
] as [string, () => Poly[]][]);
