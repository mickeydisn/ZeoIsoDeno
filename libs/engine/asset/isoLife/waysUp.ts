/**
 * The ways up to a high bridge, one tile each, climbing towards +x: the earth bank of a rail (its slope and its
 * flat), wooden and stone stairs, the ramp of blocks of a cart, the abutment the bank ends on, and a ladder.
 * Sheet px; a level is 26 of them. Pure.
 */
import type { Vec3 } from "../voxelEnv/types.ts";
import { bar, box, type Poly } from "./solid.ts";

const LEVEL = 26, END = 45.5;
const GRASS = 0x76b947, EARTH = 0xa9743f, BALLAST = 0x9a8e7a, COBBLE = 0xc4bba9;
const STONE = 0xc3b9a6, STONE_B = 0xb3a893, DARK_STONE = 0x8f8575, CAP = 0xdcd4c2;
const WOOD = 0xb57a42, WOOD_DARK = 0x6b4a30, WOOD_LIGHT = 0xc98d50;

const both = (f: (side: number) => Poly[]): Poly[] => [...f(1), ...f(-1)];

/** A block along x whose section goes from half widths (base, top) and height at `a` to those at `b`. */
function prism(a: [x: number, base: number, top: number, h: number], b: [number, number, number, number], side: number, top: number, ends = side): Poly[] {
  const [x0, b0, t0, h0] = a, [x1, b1, t1, h1] = b;
  const q = (color: number, ...pts: Vec3[]): Poly => ({ pts, color });
  return [
    q(side, [x1, b1, 0], [x0, b0, 0], [x0, t0, h0], [x1, t1, h1]),
    q(side, [x0, -b0, 0], [x1, -b1, 0], [x1, -t1, h1], [x0, -t0, h0]),
    q(top, [x0, -t0, h0], [x1, -t1, h1], [x1, t1, h1], [x0, t0, h0]),
    q(ends, [x1, -b1, 0], [x1, b1, 0], [x1, t1, h1], [x1, -t1, h1]),
    q(ends, [x0, b0, 0], [x0, -b0, 0], [x0, -t0, h0], [x0, t0, h0]),
  ];
}

/** Half the width of the top of the bank, and of its foot under a height. */
const BED = 31, foot = (h: number) => Math.min(END, BED + h * 0.3);

/** The earth bank of a track from height `h0` to `h1`: grass sides on a footing of stones, ballast on top. */
function bank(h0: number, h1: number): Poly[] {
  const stones = both((s) =>
    [-30, 0, 30].flatMap((x, i) => {
      const h = h0 + ((h1 - h0) * (x + END)) / (2 * END);
      return h < 9 ? [] : box([x + s * 4, s * (foot(h) - 1), 4], [13 + i * 2, 6, 8], i & 1 ? STONE_B : DARK_STONE);
    })
  );
  return [
    ...prism([-END, foot(h0), BED, h0], [END, foot(h1), BED, h1], GRASS, BALLAST, EARTH),
    // the shoulder of the ballast, so that the top reads apart from the grass
    ...both((s) => bar([-END, s * BED, h0 + 0.5], [END, s * BED, h1 + 0.5], 2.6, 2.6, DARK_STONE, 4)),
    ...stones,
    // tufts and bare earth, so that the long slope is not one flat colour
    ...both((s) =>
      [[-34, 0.55, 0x5f9c39], [-12, 0.3, EARTH], [9, 0.68, 0x5f9c39], [31, 0.42, 0x8bc956]].flatMap(([x, up, color]) => {
        const h = h0 + ((h1 - h0) * (x + END)) / (2 * END);
        return h < 16 ? [] : box([x + s * 3, s * (foot(h) + (BED - foot(h)) * up), h * up], [9, 3, 4], color);
      })
    ),
  ];
}

/** Stairs up `n` levels: of planks on posts, or solid stone between two low walls. */
function stairs(n: number, stone: boolean): Poly[] {
  const high = LEVEL * n, steps = 2 + 2 * n, run = 2 * END / steps, rise = high / steps, wide = 52;
  const tread = Array.from({ length: steps }, (_, i) => {
    const x = -END + run * (i + 0.5), z = rise * (i + 1);
    return stone
      ? [...box([x, 0, z / 2 - 1], [run, wide, z - 2], i & 1 ? STONE_B : STONE), ...box([x - 1, 0, z - 1], [run + 2, wide + 2, 3], CAP)]
      : box([x, 0, z - 2], [run + 1, wide, 4], i & 1 ? WOOD_LIGHT : WOOD);
  }).flat();
  const rail = 24;
  const sides = both((s) => {
    const y = s * (wide / 2 + 3);
    if (stone) return prism3([-END, 4], [END, high + 5], y, 8, STONE_B, CAP);
    return [
      ...bar([-END, y, 0], [END - 4, y, high - 3], 3.6, 3.6, WOOD_DARK, 4),
      ...bar([-END + 5, y, rise + rail], [END - 3, y, high + rail], 2.4, 2.4, WOOD, 4),
      ...[-END + 5, 0, END - 3].flatMap((x) => {
        const z = Math.max(rise, (high * (x + END)) / (2 * END));
        return box([x, y, (z + rail) / 2], [5, 5, z + rail], WOOD_DARK);
      }),
    ];
  });
  return [...tread, ...sides];
}

/** A low sloping wall at `y`, from (x0, top z0) to (x1, top z1), its coping on it. */
function prism3([x0, z0]: [number, number], [x1, z1]: [number, number], y: number, wide: number, color: number, cap: number): Poly[] {
  const wall = prism([x0, wide / 2, wide / 2, z0], [x1, wide / 2, wide / 2, z1], color, color).map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => [p[0], p[1] + y, p[2]]) }));
  return [...wall, ...bar([x0, y, z0 + 1], [x1, y, z1 + 1], 4.4, 4.4, cap, 4, 1.3)];
}

/** The ramp of blocks of a cart, one level up along the tile: from level `k` to `k + 1`. */
function ramp(k: number): Poly[] {
  const h0 = LEVEL * k, h1 = LEVEL * (k + 1), wide = 36, at = (x: number) => h0 + ((h1 - h0) * (x + END)) / (2 * END);
  return [
    ...prism([-END, wide, wide, h0], [END, wide, wide, h1], STONE_B, COBBLE, DARK_STONE),
    // the courses of its stones and the ridges that keep the wheels
    ...both((s) => [
      ...[9, 18, 35, 44, 61, 70].flatMap((z) => {
        const x = Math.max(-END, -END + ((z - h0) / (h1 - h0)) * 2 * END + 6);
        return z < h1 - 6 ? box([(x + END) / 2, s * (wide + 0.3), z], [END - x, 1, 1.4], DARK_STONE) : [];
      }),
      ...bar([-END, s * (wide - 3), h0 + 2], [END, s * (wide - 3), h1 + 2], 3.2, 3.2, WOOD_DARK, 4),
    ]),
    ...[-30, -10, 10, 30].flatMap((x) => bar([x, -wide + 6, at(x) + 0.6], [x, wide - 6, at(x) + 0.6], 1.2, 1.2, DARK_STONE, 4)),
  ];
}

/** The stone end of a bank against a bridge of level `n`: a full wall, its coping, and two wings going down. */
function abutment(n: number): Poly[] {
  const high = LEVEL * n;
  return [
    ...box([15, 0, high / 2 - 2], [61, 72, high - 4], STONE_B),
    ...box([15, 0, high - 2], [63, 78, 4], CAP),
    ...box([15, 0, high + 0.5], [61, 2 * BED, 2], BALLAST),
    // the joints of the courses
    ...Array.from({ length: Math.floor(high / 13) }, (_, i) => box([15, 0, 13 * i + 9], [62, 73, 1.4], DARK_STONE)).flat(),
    ...box([END - 4, 0, high / 2 - 3], [9, 76, high - 6], STONE),
    ...both((s) => prism3([-END, 6], [-16, high + 2], s * 38, 10, STONE, CAP)),
  ];
}

/** A wooden ladder up `n` levels, leaning on whatever stands at +x. */
function ladder(n: number): Poly[] {
  const high = LEVEL * n + 16, lean = (z: number) => END - 22 + (18 * z) / high;
  return [
    ...both((s) => bar([lean(0), s * 11, 0], [lean(high), s * 11, high], 2.6, 2.4, WOOD_DARK, 4)),
    ...Array.from({ length: Math.floor(high / 9) }, (_, i) => bar([lean(9 * i + 7), -11, 9 * i + 7], [lean(9 * i + 7), 11, 9 * i + 7], 1.8, 1.8, WOOD_LIGHT, 4)).flat(),
  ];
}

const LEVELS = [1, 2, 3];
const named = <T>(list: T[], f: (v: T) => [string, () => Poly[]]): Record<string, () => Poly[]> => Object.fromEntries(list.map(f));

/**
 * `bank_rail_ramp_0` to `_5` (half a level a tile, from the ground up), `bank_rail_flat_1` to `_3`;
 * `stairs_wood_1` to `_3`, `stairs_stone_…`, `abutment_…`, `ladder_…` by the levels climbed; `ramp_cart_0` to `_2`.
 */
export const WAYS_UP: Record<string, () => Poly[]> = {
  ...named([0, 1, 2, 3, 4, 5], (k) => [`bank_rail_ramp_${k}`, () => bank((LEVEL / 2) * k, (LEVEL / 2) * (k + 1))]),
  ...named(LEVELS, (n) => [`bank_rail_flat_${n}`, () => bank(LEVEL * n, LEVEL * n)]),
  ...named(LEVELS, (n) => [`stairs_wood_${n}`, () => stairs(n, false)]),
  ...named(LEVELS, (n) => [`stairs_stone_${n}`, () => stairs(n, true)]),
  ...named([0, 1, 2], (k) => [`ramp_cart_${k}`, () => ramp(k)]),
  ...named(LEVELS, (n) => [`abutment_${n}`, () => abutment(n)]),
  ...named(LEVELS, (n) => [`ladder_${n}`, () => ladder(n)]),
};
