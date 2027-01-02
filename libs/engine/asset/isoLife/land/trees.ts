/**
 * The trees at the scale of a person (50 to 300 sheet px high): 6 species, 3 or
 * 4 shapes each (the 4th a young one), in summer, autumn and winter. And which of them stands for the
 * VoxTree label a harvest rule names. Pure.
 */
import type { Vec3 } from "../../voxelEnv/types.ts";
import { plantOf } from "./plants.ts";
import { rockLook, rockPicture } from "./rocks.ts";
import { hashName, subRng } from "../../voxelEnv/params.ts";
import { add, bar, type Poly, scale, sub, unit } from "../solid.ts";
import { type Blade, type Dot, LAND_RAMPS, type Mass, type Piece, type Ramp, type Solid, solidsOf } from "./foliage.ts";

export const SPECIES = ["oak", "birch", "pine", "palm", "dead", "fruit"] as const;
export type Species = typeof SPECIES[number];
export const SEASONS = ["summer", "autumn", "winter"] as const;
export type Season = typeof SEASONS[number];

/** The seasons a species has a picture of its own for. */
export const SEASONS_OF: Record<Species, readonly Season[]> = {
  oak: SEASONS, birch: SEASONS, fruit: SEASONS, pine: ["summer", "winter"], dead: ["summer", "winter"], palm: ["summer"],
};

/** The shapes of a species: the common ones have a young tree as their 4th. */
export const SHAPES_OF: Record<Species, number> = { oak: 4, birch: 4, pine: 4, palm: 3, dead: 3, fruit: 3 };
/** The shape of the young tree, where there is one. */
export const YOUNG = 3;

export function treeLabel(species: Species, shape: number, season: Season = "summer"): string {
  const own = SEASONS_OF[species].includes(season) && season !== "summer", n = SHAPES_OF[species];
  return `tree_${species}_${((shape % n) + n) % n}${own ? `_${season}` : ""}`;
}

/** The tree drawn for a label of a tree (`vox_tree_oak`, `tree_oak`). Ferns, reeds, cactus and all that is no tree, a rock, a flower, keep their own picture. */
export function treePicture(label: string, seed: number, season: Season = "summer"): string {
  if (!/^(vox_)?tree_/.test(label) || /fern|reed/.test(label)) return label;
  const species: Species = label.includes("pine") || label.includes("cone")
    ? "pine"
    : label.includes("palm") ? "palm" : label.includes("birch") || label.includes("thin") ? "birch" : label.includes("bush") ? "fruit" : "oak";
  // the seeds of neighbour tiles are close: stirred, so no row of the same tree shows
  const mixed = Math.imul(seed + 1, 0x9e3779b1) >>> 16;
  // one young tree in seven among the grown ones
  const young = SHAPES_OF[species] > YOUNG && mixed % 7 === 0;
  return treeLabel(species, young ? YOUNG : (mixed >>> 3) % 3, season);
}

/**
 * The picture of the plant of tile (x, y): neighbours differ, the same tile never changes. Snow lies on it where the `ground` (rgb) is white.
 * The page and the worker of a game both ask it. */
export function plantPicture(label: string, x: number, y: number, ground: readonly number[]): string {
  const seed = Math.abs(Math.imul(x, 7) + Math.imul(y, 13) + (x * y >> 2)), rock = rockPicture(label, rockLook(ground), seed);
  // a stone also turns by the tile it is on
  if (rock) return `${rock}_${TURNS[(seed >> 3) % 4]}`;
  const drawn = treePicture(label, seed, isSnowy(ground) ? "winter" : "summer");
  // a tree turns too: the same shape shows four faces
  const found = drawn === label ? plantOf(label) : drawn;
  return !found ? label : `${found}_${TURNS[(Math.imul(seed + 5, 0x2545f491) >>> 20) % 4]}`;
}
const TURNS = ["NE", "NW", "SW", "SE"];
/** Is a ground of this colour (rgb) snow? Its darkest channel says it: the pale tundra (162) is grass, the white taiga (208) is not. */
export const isSnowy = (ground: readonly number[]): boolean => Math.min(...ground) > 190;

type Rnd = () => number;
type Leafy = "oak" | "birch" | "fruit";
const { bark: BARK, birchBark: PALE, snow: SNOW } = LAND_RAMPS;
const GREY = [0x48494e, 0x6b6760, 0x888378, 0xa19c93], TWIG = [0x412d1f, 0x5b3f29], PALM_BARK = [0x513c31, 0x71563a, 0x936a44, 0xb1855a];
/** The greens (summer) and the golds (autumn) of each shape, dark and cold to light and warm. */
const CROWN: Record<Leafy, Record<"summer" | "autumn", Ramp[]>> = {
  oak: {
    summer: [
      LAND_RAMPS.oak,
      [0x25442b, 0x3c5f38, 0x41683d, 0x487536, 0x51813a, 0x73a045],
      [0x25442b, 0x35592f, 0x41683d, 0x5a7d36, 0x69923f, 0x85b74f],
      [0x35592f, 0x487536, 0x5c8a37, 0x73a045, 0x8cbd53, 0x99c75b],
    ],
    autumn: [
      [0x632c20, 0x82442e, 0xad4f38, 0xc17641, 0xcc8438, 0xddac38],
      [0x512a28, 0x632c20, 0x783a34, 0x99412f, 0xc84c35, 0xdc6746],
      [0x513c31, 0x6e5521, 0x806429, 0x9d7d38, 0xb18831, 0xd4a547],
      [0x82442e, 0x925b33, 0xc17641, 0xcc8438, 0xddac38, 0xf8c959],
    ],
  },
  birch: {
    summer: [
      LAND_RAMPS.birch,
      [0x35592f, 0x487536, 0x5c8a37, 0x73a045, 0x7eae4b, 0x8cbd53],
      [0x41683d, 0x51813a, 0x69923f, 0x78a748, 0x8cbd53, 0x92c257],
      [0x487536, 0x5c8a37, 0x73a045, 0x85b74f, 0x92c257, 0x99c75b],
    ],
    autumn: [
      [0x806429, 0x9d7d38, 0xb18831, 0xddac38, 0xf8c959, 0xfddd66],
      [0x82442e, 0x925b33, 0xc17641, 0xcc8438, 0xddac38, 0xe6b952],
      [0x6e5521, 0x806429, 0xbb9240, 0xd4b14f, 0xe6b952, 0xfddd66],
      [0x925b33, 0x9d7d38, 0xc79e43, 0xddac38, 0xf8c959, 0xfddd66],
    ],
  },
  fruit: {
    summer: [
      [0x25442b, 0x35592f, 0x487536, 0x5c8a37, 0x73a045, 0x8cbd53],
      [0x25442b, 0x2b3138, 0x35592f, 0x41683d, 0x51813a, 0x69923f],
      [0x35592f, 0x41683d, 0x5a7d36, 0x69923f, 0x78a748, 0x92c257],
    ],
    autumn: [
      [0x513c31, 0x6e5521, 0x806429, 0x9d7d38, 0xb18831, 0xc79e43],
      [0x512a28, 0x632c20, 0x82442e, 0x925b33, 0xab6943, 0xc17641],
      [0x604931, 0x806429, 0x9d7d38, 0xbb9240, 0xd4b14f, 0xe6b952],
    ],
  },
};
const PINES: Ramp[] = [
  LAND_RAMPS.pine,
  [0x25442b, 0x255650, 0x3c5f38, 0x41683d, 0x41725f, 0x5a7d36],
  [0x25442b, 0x35592f, 0x41683d, 0x487536, 0x5a7d36, 0x78a748],
  [0x35592f, 0x41683d, 0x487536, 0x51813a, 0x69923f, 0x85b74f],
];

const around = (i: number, n: number, r: number, rnd: Rnd): Vec3 => {
  const a = (i / n) * Math.PI * 2 + rnd() * 0.7;
  return [Math.cos(a) * r, Math.sin(a) * r, 0];
};
const ell = (at: Vec3, r: number, up: number, ramp: Ramp, leaf = 13, long?: number): Mass => ({ at, r: [r, r, up], ramp, leaf, long });
const limb = (a: Vec3, b: Vec3, ra: number, rb: number, ramp: Ramp, sides = 6): Poly[] => bar(a, b, ra, rb, ramp[2], sides);
const hard = (faces: Poly[], ramp: Ramp = BARK, look: Solid["look"] = "bark"): Solid => ({ faces, ramp, look });

/** A trunk of height `h` on its roots. */
const trunk = (h: number, r: number, ramp: Ramp = BARK): Poly[] => [
  ...limb([0, 0, 0], [0, 0, h], r, r * 0.62, ramp, 9),
  ...[0, 1, 2, 3, 4].flatMap((i) => limb([0, 0, r * 1.3], [Math.cos(i * 1.257 + 0.4) * r * 2.1, Math.sin(i * 1.257 + 0.4) * r * 2.1, 0], r * 0.55, 2, ramp)),
];
/** The boughs that go from the trunk into the leaves. */
const boughs = (h: number, r: number, ends: Vec3[]): Poly[] => ends.flatMap((e) => limb([0, 0, h * 0.72], [e[0] * 0.6, e[1] * 0.6, h * 0.72 + (e[2] - h * 0.72) * 0.6], r * 0.42, r * 0.2, BARK));

/** What the bare crowns grow: thick boughs as volumes, thin twigs as lines; `snowy`: snow lies on them. */
interface Bare {
  faces: Poly[];
  twigs: Blade[];
  snowy: boolean;
}
const nothing = (snowy = true): Bare => ({ faces: [], twigs: [], snowy });

/** A bough from `from` to `to`, forked `level` more times, each fork shorter and turned up. */
function fork(out: Bare, rnd: Rnd, from: Vec3, to: Vec3, r: number, level: number, ramp: Ramp, twig: Ramp) {
  if (r >= 4) out.faces.push(...limb(from, to, r, r * 0.6, ramp, 5));
  else out.twigs.push({ pts: [from, to], wide: r >= 2.6 ? 6 : 4, tip: 4, ramp: twig });
  // snow lies along the top of a bough, not on a steep one
  const rise = (to[2] - from[2]) / (Math.hypot(...sub(to, from)) || 1);
  if (out.snowy && rise < 0.93) {
    const on = (k: number): Vec3 => add(add(from, scale(sub(to, from), k)), [0, 0, Math.max(r, 2) + 3]);
    out.twigs.push({ pts: [on(0.3), on(0.92)], wide: r >= 6 ? 8 : 4, tip: 4, ramp: [SNOW[2], SNOW[3], SNOW[2]] });
  }
  if (level === 0) return;
  const d = sub(to, from), long = Math.hypot(...d), way = unit(d), side = unit([-way[1] || 0.1, way[0], 0]), turn = rnd() < 0.5 ? 1 : -1;
  for (const k of [0, 1]) {
    const start = add(from, scale(d, k ? 0.6 : 1));
    const dir = unit(add(add(way, scale(side, (k ? -turn : turn) * (0.6 + rnd() * 0.5))), [0, 0, k ? 0.5 : 0.2 + rnd() * 0.4]));
    fork(out, rnd, start, add(start, scale(dir, long * (0.55 + rnd() * 0.2))), r * 0.55, level - 1, ramp, twig);
  }
}

/** A bare winter crown on the `solids` of a trunk: a bough to each of `ends`, from `foot`, with snow along them. */
function winter(rnd: Rnd, solids: Solid[], foot: number, ends: Vec3[], r: number, ramp: Ramp = BARK, twig: Ramp = TWIG): Piece {
  const out = nothing();
  for (const e of ends) {
    const from: Vec3 = [0, 0, foot * (0.75 + rnd() * 0.25)];
    // the forks go further than their bough: it stops short of the end of the crown
    fork(out, rnd, from, add(from, scale(sub(e, from), 0.8)), r, 3, ramp, twig);
  }
  return { solids: [...solids, hard(out.faces, ramp)], blades: out.twigs };
}

/** An oak: lumpy and round, a tall column, an old broad one on thick limbs, a young one. */
function oak(rnd: Rnd, shape: number, season: Season): Piece {
  const [h, r] = [[104, 15], [84, 13], [76, 23], [58, 7]][shape];
  if (season === "winter") {
    const [n, reach, top, rise] = [[5, 52, 180, 30], [6, 30, 180, 48], [6, 74, 148, 20], [4, 32, 118, 20]][shape];
    const ends = Array.from({ length: n }, (_, i): Vec3 => add(around(i, n, reach * (0.75 + rnd() * 0.35), rnd), [0, 0, h + 16 + (i % 3) * rise * 0.5 + rnd() * 16]));
    return winter(rnd, [hard(trunk(h, r))], h, [...ends, [4, -3, top]], r * 0.5);
  }
  const ramp = CROWN.oak[season][shape], at = (x: number, y: number, z: number): Vec3 => [x, y, h + z];
  const ends: Vec3[] = [
    [[46, 12, 118], [-8, 48, 124], [-46, -4, 116], [6, -46, 120], [34, -34, 138]] as Vec3[],
    [at(24, 6, 36), at(-22, 14, 62), at(12, -22, 88)],
    [at(66, 14, 38), at(-14, 68, 46), at(-68, -6, 32), at(2, -66, 42), at(46, -46, 60)],
    [at(14, -8, 40), at(-16, 10, 16)],
  ][shape];
  const masses = shape === 0
    ? [
      ell([0, 0, 150], 48, 40, ramp),
      ...ends.map(([x, y, z], i) => ell([x, y, z + 6], [35, 31, 36, 33, 27][i], [28, 26, 29, 26, 22][i], ramp)),
      ell([12, -8, 188], 33, 27, ramp),
      ell([-22, 16, 176], 29, 24, ramp),
    ]
    : shape === 1
    ? [
      ell(at(0, 0, 18), 40, 36, ramp),
      ell(at(-8, 6, 58), 38, 38, ramp),
      ell(at(8, -5, 98), 32, 36, ramp),
      ell(at(-3, 2, 138), 22, 30, ramp),
      ell(at(24, 6, 36), 22, 22, ramp),
      ell(at(-22, 14, 70), 20, 21, ramp),
      ell(at(14, -22, 104), 18, 19, ramp),
    ]
    : shape === 2
    ? [
      ...ends.map((e, i) => ell(add(e, [0, 0, 8]), [38, 34, 40, 33, 29][i], [24, 21, 25, 21, 19][i], ramp)),
      ell(at(-6, 4, 72), 47, 30, ramp),
      ell(at(14, -10, 100), 27, 20, ramp),
    ]
    : [ell(at(0, 0, 24), 31, 29, ramp, 11), ell(at(10, -6, 50), 21, 21, ramp, 11), ell(at(-16, 10, 14), 20, 18, ramp, 11)];
  const [mid, radius] = [[145, 70], [h + 68, 90], [h + 56, 90], [h + 28, 40]][shape];
  return { solids: [hard([...trunk(h, r), ...boughs(h, r, ends)])], masses, centre: [0, 0, mid], radius };
}

/** A birch: one slender stem, a clump of two, a tall one with hanging leaves, a young one. */
function birch(rnd: Rnd, shape: number, season: Season): Piece {
  const stems: [Vec3, number][] = ([
    [[[4, -4, 178], 9]],
    [[[-40, 26, 158], 8], [[36, -24, 122], 7]],
    [[[-6, 6, 204], 10]],
    [[[2, -2, 92], 5]],
  ] as [Vec3, number][][])[shape];
  const stem = stems.flatMap(([top, r]) => limb([0, 0, 0], top, r, r * 0.55, PALE, 9));
  if (season === "winter") {
    const pale: Bare = nothing();
    for (const [top] of stems) {
      const k = Math.max(0.75, top[2] / 178), n = stems.length > 1 ? 3 : 5;
      for (let i = 0; i < n; i++) {
        const from = scale(top, 0.55 + i * 0.4 / n);
        fork(pale, rnd, from, add(from, add(around(i, n, 27 * k, rnd), [0, 0, 24 * k])), 4.6, 3, PALE, [0x48494e, 0x6b6760]);
      }
      fork(pale, rnd, top, add(top, [3, -3, 26 * k]), 4.4, 3, PALE, [0x48494e, 0x6b6760]);
    }
    return { solids: [hard(stem, PALE, "birch"), hard(pale.faces, PALE, "birch")], blades: pale.twigs };
  }
  const ramp = CROWN.birch[season][shape], leaves = (x: number, y: number, z: number, r: number, up: number, long?: number) => ell([x, y, z], r, up, ramp, 11, long);
  const side = (a: Vec3, b: Vec3): Poly[] => limb(a, b, 3.5, 2, PALE, 5);
  const [sides, masses, mid, radius]: [Poly[], Mass[], number, number] = shape === 0
    ? [
      [...side([2, -2, 100], [20, -14, 145]), ...side([2, -2, 90], [-17, 10, 128])],
      [leaves(4, -4, 188, 29, 36), leaves(20, -14, 150, 24, 25), leaves(-17, 10, 132, 21, 22), leaves(-2, 4, 222, 17, 24), leaves(-12, -16, 166, 19, 20)],
      175,
      60,
    ]
    : shape === 1
    ? [
      [],
      [leaves(-40, 26, 164, 29, 32), leaves(-42, 28, 196, 17, 21), leaves(-22, 14, 130, 19, 19), leaves(36, -24, 128, 27, 28), leaves(39, -26, 156, 15, 19), leaves(22, -14, 98, 16, 16)],
      145,
      75,
    ]
    : shape === 2
    ? [
      [],
      [
        leaves(-6, 6, 214, 31, 30),
        leaves(-7, 7, 244, 18, 22),
        ...[0, 1, 2, 3, 4].map((i) => {
          const [x, y] = around(i, 5, 35, rnd);
          return leaves(x - 5, y + 5, 188 - (i % 3) * 20, 14, 36, 2);
        }),
      ],
      185,
      70,
    ]
    : [[], [leaves(2, -2, 98, 22, 30), leaves(10, -8, 70, 16, 18), leaves(-8, 6, 78, 14, 16), leaves(2, -2, 126, 12, 18)], 95, 40];
  return { solids: [hard([...stem, ...sides], PALE, "birch")], masses, centre: [0, 0, mid], radius };
}

/** A fruit bush: a round one, a low wide one, a small standard tree. */
function fruit(rnd: Rnd, shape: number, season: Season): Piece {
  const [h, r] = [[30, 8], [20, 8], [64, 10]][shape];
  if (season === "winter") {
    const [n, reach, z] = [[6, 40, 58], [7, 50, 36], [5, 34, 104]][shape];
    const ends = Array.from({ length: n }, (_, i): Vec3 => add(around(i, n, reach * (0.75 + rnd() * 0.35), rnd), [0, 0, z + (i % 3) * 8]));
    return winter(rnd, [hard(trunk(h, r))], h, shape === 1 ? ends : [...ends, [2, -2, z + 30]], 5.5);
  }
  const ramp = CROWN.fruit[season][shape];
  const masses = shape === 0
    ? [
      ell([0, 0, 48], 36, 32, ramp, 11),
      ...[0, 1, 2, 3].map((i) => ell(add(around(i, 4, 27, rnd), [0, 0, 32 + (i % 2) * 8]), 23, 20, ramp, 11)),
    ]
    : shape === 1
    ? [ell([0, 0, 30], 32, 22, ramp, 11), ...[0, 1, 2, 3, 4].map((i) => ell(add(around(i, 5, 40, rnd), [0, 0, 20 + (i % 3) * 4]), 25 - (i % 2) * 4, 17, ramp, 11))]
    : [
      ell([0, 0, 94], 35, 32, ramp, 11),
      ell([10, -8, 122], 21, 19, ramp, 11),
      ...[0, 1, 2].map((i) => ell(add(around(i, 3, 27, rnd), [0, 0, 82 + i * 6]), 20, 17, ramp, 11)),
    ];
  // the fruit sit on the skin of the leaves, out of the other masses
  const skin = season === "autumn" ? [0xc84c35, 0xfe9a52, 0xf8c959] : [0x783a34, 0xc84c35, 0xeb865f], dots: Dot[] = [];
  for (let i = 0; dots.length < 16 && i < 90; i++) {
    const m = masses[i % masses.length], a = i * 2.4 + rnd(), z = -0.35 + rnd() * 0.85, w = Math.sqrt(1 - z * z);
    const at = add(m.at, [Math.cos(a) * w * m.r[0] * 1.02, Math.sin(a) * w * m.r[1] * 1.02, z * m.r[2]]);
    const buried = masses.some((o) => o !== m && Math.hypot(...sub(at, o.at).map((v, k) => v / o.r[k])) < 0.95);
    if (!buried && dots.every((d) => Math.hypot(...sub(d.at, at)) > 19)) dots.push({ at, r: 4, ramp: skin });
  }
  const ends = shape === 2 ? [0, 1, 2].map((i): Vec3 => add(around(i, 3, 24, rnd), [0, 0, 94])) : [];
  const [mid, radius] = [[42, 52], [24, 62], [98, 48]][shape];
  return { solids: [hard([...trunk(h, r), ...boughs(h, r, ends)])], masses, dots, centre: [0, 0, mid], radius };
}

/** A pine: the classic one, a slim spire, an old one with a bare foot and leaning tiers, a young one. */
function pine(rnd: Rnd, shape: number, season: Season): Piece {
  /** A tier: radius, height of its rim (the mass starts 16 under it), height of its cone. */
  const tiers: [number, number, number][] = ([
    [[60, 60, 62], [51, 97, 58], [41, 133, 54], [31, 167, 50], [20, 199, 50]],
    [[40, 58, 62], [37, 92, 62], [33, 126, 60], [28, 160, 58], [23, 192, 56], [18, 223, 54], [12, 252, 50]],
    [[68, 116, 48], [56, 158, 48], [44, 198, 48], [27, 234, 46]],
    [[38, 34, 44], [29, 62, 40], [19, 88, 40]],
  ] as [number, number, number][][])[shape];
  const ramp = PINES[shape], cap = season === "winter" ? { ramp: SNOW, up: 0.24 } : undefined;
  const masses = tiers.map(([r, z, h], i): Mass => {
    // the tiers of the old one lean each its way
    const off: Vec3 = shape === 2 && i < 3 ? [[18, -11, 0], [-19, 12, 0], [13, 7, 0]][i] as Vec3 : [0, 0, 0];
    return { at: add(off, [0, 0, z - 16]), r: [r, r, h], cone: true, ramp, cap, leaf: shape === 3 ? 10 : 12, long: 1.9 };
  });
  const [h, r] = [[70, 11], [68, 10], [226, 17], [40, 7]][shape];
  // dead stubs on the bare foot of the old one
  const stubs = shape === 2 ? [[[0, 0, 62], [30, -22, 74]], [[0, 0, 86], [-34, 20, 94]], [[0, 0, 44], [-14, -18, 52]]].flatMap(([a, b]) => limb(a as Vec3, b as Vec3, 4.5, 2.5, BARK, 5)) : [];
  const [mid, radius] = [[130, 110], [165, 130], [185, 90], [68, 60]][shape];
  return { solids: [hard([...trunk(h, r), ...stubs])], masses, centre: [0, 0, mid], radius };
}

/** A palm: a curved ringed trunk, arched fronds with their drooping leaflets, coconuts. */
function palm(rnd: Rnd, shape: number): Piece {
  const h = 176 + shape * 26, lean = [26, 46, 10][shape], at = (t: number): Vec3 => [lean * t * t, 0, h * t];
  const rings = 12 + shape * 2, solids: Solid[] = [hard(trunk(14, 12, PALM_BARK), PALM_BARK, "plain")];
  for (let i = 0; i < rings; i++) {
    const r = 11 - 4 * i / rings;
    solids.push(hard(limb(at(i / rings), at((i + 1) / rings), r * 0.86, r * 1.14, PALM_BARK, 8), i & 1 ? PALM_BARK : PALM_BARK.slice(0, 3), "plain"));
  }
  const top = at(1), blades: Blade[] = [], n = [9, 8, 10][shape];
  const greens = [[0x25442b, 0x35592f, 0x487536, 0x5c8a37], [0x3c5f38, 0x51813a, 0x73a045, 0x85b74f], [0x487536, 0x73a045, 0x85b74f, 0x99c75b]];
  for (let i = 0; i < n; i++) {
    const d = around(i, n, 1, rnd), side: Vec3 = [-d[1], d[0], 0], lift = i % 3, ramp = greens[lift];
    const reach = 92 + rnd() * 18, rise = [16, 34, 56][lift], fall = [-52, -30, -6][lift] - rnd() * 10;
    // the rib: up and out, then down
    const rib = (t: number): Vec3 => add(top, add(scale(d, reach * t), [0, 0, 4 * rise * t * (1 - t) + fall * t * t]));
    blades.push({ pts: [0, 0.2, 0.4, 0.6, 0.8, 1].map(rib), wide: 12, tip: 4, ramp });
    for (let t = 0.14; t < 0.96; t += 0.08) {
      for (const s of [1, -1]) {
        const from = rib(t), long = 32 * Math.sin(Math.PI * (t * 0.8 + 0.12));
        blades.push({ pts: [from, add(from, add(add(scale(side, s * long), scale(d, 14)), [0, 0, -long * 0.5]))], wide: 9, tip: 4, ramp });
      }
    }
  }
  const dots = [0, 1, 2, 3].map((i): Dot => ({ at: add(top, add(around(i, 4, 17, rnd), [0, 0, -16 - (i % 2) * 6])), r: 6, ramp: [0x412d1f, 0x71563a, 0xa97f56] }));
  return { solids, blades, dots };
}

/** A dead tree: forked grey boughs; a wide one, a tall broken one, a gnarled low one. */
function dead(rnd: Rnd, shape: number, season: Season): Piece {
  const [h, r] = [[96, 15], [168, 13], [70, 19]][shape];
  const out = nothing(season === "winter"), grow = (from: number, to: Vec3, wide: number) => fork(out, rnd, [0, 0, from], to, wide, 2, GREY, [0x48494e, 0x6b6760]);
  if (shape === 0) grow(h - 8, [-44, 26, 164], 9), grow(h - 8, [40, -22, 176], 9), grow(h * 0.62, [46, 30, 104], 6);
  else if (shape === 1) grow(h * 0.55, [-46, 24, 150], 7), grow(h * 0.74, [40, -20, 180], 7), grow(h - 6, [-10, -6, 222], 6.5);
  else grow(h - 6, [-64, 30, 104], 10), grow(h - 6, [58, -34, 116], 9), grow(h - 6, [16, 26, 152], 8), grow(h * 0.6, [-30, -40, 76], 6);
  // the broken top of the tall one
  const stump = shape === 1 ? [...limb([0, 0, h - 4], [6, -4, h + 24], r * 0.5, 2, GREY), ...limb([0, 0, h - 4], [-7, 4, h + 10], r * 0.4, 2, GREY)] : [];
  return { solids: [hard([...trunk(h, r, GREY), ...stump, ...out.faces], GREY)], blades: out.twigs };
}

export function treePiece(species: Species, shape: number, season: Season = "summer"): Piece {
  const rnd = subRng(hashName(species) + shape * 7919, "tree");
  const draw = { oak, birch, pine, fruit, dead, palm }[species];
  return draw(rnd, shape, season);
}

export const tree = (species: Species, shape: number, season: Season = "summer"): Poly[] => solidsOf(treePiece(species, shape, season));

/** Every tree of the sheets, by its label. */
export const TREES: Record<string, () => Piece> = Object.fromEntries(SPECIES.flatMap((s) =>
  SEASONS_OF[s].flatMap((season) => Array.from({ length: SHAPES_OF[s] }, (_, k) => [treeLabel(s, k, season), () => treePiece(s, k, season)] as const))
));
