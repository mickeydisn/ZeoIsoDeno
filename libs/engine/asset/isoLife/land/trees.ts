/**
 * The trees at the scale of a person (50 to 300 sheet px high): 6 species, 3 or
 * 4 shapes each (the 4th a young one), in summer, autumn and winter. And which of them stands for the
 * VoxTree label a harvest rule names. Pure.
 */
import type { Vec3 } from "../../voxelEnv/types.ts";
import { rockLook, rockPicture } from "./rocks.ts";
import { hashName, subRng } from "../../voxelEnv/params.ts";
import { add, ball, bar, box, type Poly, scale } from "../solid.ts";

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
  return drawn === label ? label : `${drawn}_${TURNS[(Math.imul(seed + 5, 0x2545f491) >>> 20) % 4]}`;
}
const TURNS = ["NE", "NW", "SW", "SE"];
/** Is a ground of this colour (rgb) snow? Its darkest channel says it: the pale tundra (162) is grass, the white taiga (208) is not. */
export const isSnowy = (ground: readonly number[]): boolean => Math.min(...ground) > 190;

const BARK = 0x9a5a36, PALE = 0xf1ece0, SNOW = 0xf2f7fb, SNOW_SHADE = 0xd3e0ee;
/** The greens (summer) and the golds (autumn) of each shape: close, not the same. */
const CROWN: Record<"oak" | "birch" | "fruit", Record<"summer" | "autumn", number[][]>> = {
  oak: {
    summer: [[0x4f9a36, 0x5cab3c, 0x458a33], [0x3d8840, 0x479749, 0x347838], [0x6d9632, 0x7ba43a, 0x5f852c], [0x6db542, 0x7cc24c, 0x61a63b]],
    autumn: [[0xd9822b, 0xc55a27, 0xe0a030], [0xb84d28, 0xa63f22, 0xcc6a2a], [0xc69a2c, 0xb3822a, 0xd4ac36], [0xe8a82c, 0xdc8a28, 0xeec040]],
  },
  birch: {
    summer: [[0x8dc043, 0x9dcd4e, 0x7eb13e], [0x78b148, 0x86bd52, 0x6a9f40], [0xa2bf3e, 0xb1cc48, 0x92ad36], [0x97cc4a, 0xa8d856, 0x88bd42]],
    autumn: [[0xf2c533, 0xe7ab2a, 0xf6d552], [0xe79a28, 0xd68a22, 0xefb436], [0xf6d84a, 0xe9c23a, 0xf9e468], [0xf0b42e, 0xe49a26, 0xf5c844]],
  },
  fruit: {
    summer: [[0x58a63c, 0x68b545, 0x4c9436], [0x477f34, 0x52903c, 0x3d702e], [0x6aa93a, 0x78b844, 0x5d9732]],
    autumn: [[0xc98a2e, 0xb06a2a, 0xd9a53c], [0xa85a2a, 0x8f4a24, 0xbc7430], [0xd6a23a, 0xc28a30, 0xe2b848]],
  },
};
const PINE = [[0x2f7d46, 0x368a4c, 0x2a7240], [0x276a4a, 0x2e7754, 0x225e42], [0x49793a, 0x548743, 0x3f6a32], [0x3f9450, 0x4aa25a, 0x368446]];

type Rnd = () => number;
const around = (i: number, n: number, r: number, rnd: Rnd): Vec3 => {
  const a = (i / n) * Math.PI * 2 + rnd() * 0.7;
  return [Math.cos(a) * r, Math.sin(a) * r, 0];
};

/** A trunk with roots and `n` boughs, their ends returned to carry the leaves. */
function wood(rnd: Rnd, h: number, r: number, n: number, reach: number, color = BARK): [Poly[], Vec3[]] {
  const out: Poly[] = [...bar([0, 0, 0], [0, 0, h], r, r * 0.62, color, 7)];
  for (let i = 0; i < 4; i++) out.push(...bar([0, 0, r * 1.1], add(around(i, 4, r * 2, rnd), [0, 0, 0]), r * 0.5, 2, color, 5));
  const ends = Array.from({ length: n }, (_, i) => {
    const from: Vec3 = [0, 0, h * (0.68 + rnd() * 0.3)], end = add(around(i, n, reach * (0.7 + rnd() * 0.5), rnd), [0, 0, from[2] + reach * (0.45 + rnd() * 0.6)]);
    out.push(...bar(from, end, r * 0.42, r * 0.16, color, 5));
    return end;
  });
  return [out, ends];
}

/** A winter crown: the bare boughs with their twigs and caps of snow. */
function bare(rnd: Rnd, ends: Vec3[], color: number): Poly[] {
  return ends.flatMap((e, i) => {
    const twigs = [0, 1].flatMap((k) => bar(e, add(e, [(rnd() - 0.5) * 46, (rnd() - 0.5) * 46, 14 + rnd() * 26 - k * 8]), 3.4, 1, color, 4));
    return [...twigs, ...ball(add(e, [0, 0, 4]), [13 + (i % 3) * 3, 13, 6], SNOW, 0)];
  });
}

/** Clumps of leaves at `spots`, each [where, radius across, radius up], the tones in turn. */
function clumps(rnd: Rnd, spots: [Vec3, number, number][], tones: number[]): Poly[] {
  return spots.flatMap(([p, r, up], i) => {
    const k = 0.9 + rnd() * 0.2;
    return ball(p, [r * k, r * k, up * k], tones[i % 3], 1);
  });
}

/** An oak: lumpy and round, a tall column, an old broad one, a young one. */
function oak(rnd: Rnd, shape: number, season: Season): Poly[] {
  const [h, r, n, reach] = [[100, 16, 5, 48], [84, 13, 3, 24], [72, 24, 6, 66], [54, 7, 3, 20]][shape];
  const [out, ends] = wood(rnd, h, r, n, reach);
  if (season === "winter") return [...out, ...bare(rnd, [...ends, [0, 0, h + [60, 110, 46, 36][shape]]], BARK)];
  const at = (x: number, y: number, z: number): Vec3 => [x, y, h + z];
  const spots: [Vec3, number, number][] = shape === 0
    ? [[at(0, 0, 48), 56, 46], ...ends.map((e, i): [Vec3, number, number] => [e, [38, 30, 34][i % 3], [31, 26, 30][i % 3]]), [at(14, -8, 90), 27, 24]]
    : shape === 1
    ? [[at(0, 0, 12), 44, 40], [at(-8, 6, 56), 40, 40], [at(7, -5, 96), 32, 36], [at(-2, 2, 130), 19, 28], ...ends.map((e): [Vec3, number, number] => [e, 23, 21])]
    : shape === 2
    ? [...ends.map((e, i): [Vec3, number, number] => [add(e, [0, 0, 8]), 40 - (i % 3) * 5, 22]), [at(-6, 4, 66), 46, 27], [at(12, -10, 94), 25, 18]]
    : [[at(0, 0, 22), 30, 28], [at(10, -6, 46), 21, 20], [at(-12, 8, 12), 19, 17]];
  return [...out, ...clumps(rnd, spots, CROWN.oak[season][shape])];
}

/** A birch: one slender stem, a clump of two, a tall one with hanging leaves, a young one. */
function birch(rnd: Rnd, shape: number, season: Season): Poly[] {
  const stems: [number, number, number, number][] = [ // lean x, lean y, height, radius
    [[4, -4, 178, 9]],
    [[-34, 22, 154, 8], [30, -20, 120, 7]],
    [[-6, 6, 200, 10]],
    [[2, -2, 92, 5]],
  ][shape] as [number, number, number, number][];
  const tones = season === "winter" ? [] : CROWN.birch[season][shape], out: Poly[] = [];
  for (const [lx, ly, h, r] of stems) {
    const at = (t: number): Vec3 => [lx * t, ly * t, h * t];
    out.push(...bar([0, 0, 0], at(1), r, r * 0.55, PALE, 7));
    for (let i = 1; i < 6; i++) out.push(...box(add(at(i / 7), [(i & 1 ? 1 : -1) * r * 0.5, -r * 0.6 + (i % 3) * r * 0.55, 0]), [r * 0.9, r * 0.9, 3.4], 0x3a332c));
    const top = at(1);
    if (season === "winter") {
      const ends = [0, 1, 2, 3].map((i) => {
        const from = at(0.62 + i * 0.1), end = add(from, add(around(i, 4, 30, rnd), [0, 0, 26]));
        out.push(...bar(from, end, 3.6, 1.4, 0xcfc6b4, 4));
        return end;
      });
      out.push(...bare(rnd, [...ends, add(top, [0, 0, 20])], 0xcfc6b4));
      continue;
    }
    const spots: [Vec3, number, number][] = shape === 0
      ? [[add(top, [0, 0, 6]), 30, 38], [add(at(0.8), [14, -10, 0]), 26, 28], [add(at(0.68), [-18, 10, 0]), 22, 24], [add(top, [-4, 4, 40]), 18, 27]]
      : shape === 1
      ? [[add(top, [0, 0, 8]), 28, 32], [add(at(0.76), [lx * 0.3, ly * 0.3, 0]), 22, 22], [add(top, [0, 0, 34]), 16, 20]]
      : shape === 2
      ? [[add(top, [0, 0, 14]), 30, 34], ...[0, 1, 2, 3, 4].map((i): [Vec3, number, number] => [add(at(0.9), add(around(i, 5, 34, rnd), [0, 0, -(i % 3) * 16])), 15, 30])]
      : [[add(top, [0, 0, 6]), 21, 30], [add(at(0.76), [8, -6, 0]), 16, 18]];
    out.push(...clumps(rnd, spots, tones));
  }
  return out;
}

/** A fruit bush: a round one, a low wide one, a small standard tree. */
function fruit(rnd: Rnd, shape: number, season: Season): Poly[] {
  const [h, r, n, reach] = [[26, 6, 4, 24], [10, 6, 5, 38], [62, 7, 3, 16]][shape];
  const [out, ends] = wood(rnd, h, r, n, reach);
  if (season === "winter") return [...out, ...bare(rnd, ends, BARK)];
  const spots: [Vec3, number, number][] = shape === 0
    ? [...ends.map((e): [Vec3, number, number] => [e, 22, 19]), [[0, 0, h + 34], 24, 22]]
    : shape === 1
    ? ends.map((e, i): [Vec3, number, number] => [[e[0], e[1], 18 + (i % 3) * 5], 24 - (i % 2) * 4, 18])
    : [[[0, 0, h + 30], 34, 32], [[10, -8, h + 56], 20, 19], ...ends.map((e): [Vec3, number, number] => [e, 18, 16])];
  out.push(...clumps(rnd, spots, CROWN.fruit[season][shape]));
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2, [p, wide] = spots[i % spots.length];
    out.push(...ball(add(p, [Math.cos(a) * wide * 0.9, Math.sin(a) * wide * 0.9, rnd() * 12 - 2]), 5.2, season === "autumn" ? 0xf2a02a : 0xe0382e, 0));
  }
  return out;
}

/** A pine: the classic one, a slim spire, an old one with a bare foot, a young one. */
function pine(rnd: Rnd, shape: number, season: Season): Poly[] {
  const [h, tiers, wide, foot, trunk] = [[240, 4, 62, 0.2, 13], [292, 6, 44, 0.16, 11], [262, 4, 64, 0.4, 17], [128, 3, 38, 0.14, 7]][shape];
  const out: Poly[] = [...bar([0, 0, 0], [0, 0, h * (foot + 0.16)], trunk, trunk * 0.75, 0x80492e, 7)];
  const step = (0.86 - foot) / tiers;
  for (let i = 0; i < tiers; i++) {
    const z = h * (foot + i * step), r = wide * (1 - (i / tiers) * 0.62) * (0.9 + rnd() * 0.2), tall = h * (step + 0.11);
    // the tiers of the old one lean each its way
    const off: Vec3 = shape === 2 ? around(i, tiers, 9, rnd) : [0, 0, 0];
    out.push(...bar(add(off, [0, 0, z]), [off[0] / 2, off[1] / 2, z + tall], r, 2, PINE[shape][i % 3], 9));
    if (season === "winter") out.push(...bar(add(off, [0, 0, z + tall * 0.45]), [off[0] / 2, off[1] / 2, z + tall * 1.02], r * 0.6, 1, i & 1 ? SNOW : SNOW_SHADE, 9));
  }
  return out;
}

function palm(rnd: Rnd, shape: number): Poly[] {
  const h = 190 + shape * 30, lean = 22 + shape * 12, at = (t: number): Vec3 => [lean * t * t, 0, h * t];
  const out: Poly[] = [];
  for (let i = 0; i < 8; i++) out.push(...bar(at(i / 8), at((i + 1) / 8), 12 - i * 0.55, 10 - i * 0.6, i & 1 ? 0xb9874e : 0xa57440, 7));
  const top = at(1);
  for (let i = 0; i < 7; i++) {
    const d = around(i, 7, 1, rnd), side: Vec3 = [-d[1], d[0], 0];
    const mid = add(top, add(scale(d, 44), [0, 0, 22])), end = add(top, add(scale(d, 96 + rnd() * 16), [0, 0, -24 - rnd() * 18]));
    const l = add(mid, scale(side, 19)), r = add(mid, scale(side, -19)), color = i & 1 ? 0x4fae45 : 0x419a3c;
    for (const pts of [[top, l, mid], [top, mid, r], [mid, l, end], [mid, end, r]]) out.push({ pts, color }, { pts: [...pts].reverse(), color });
  }
  for (let i = 0; i < 3; i++) out.push(...ball(add(top, add(around(i, 3, 11, rnd), [0, 0, -9])), 9, 0x8a5a2c, 0));
  return out;
}

function dead(rnd: Rnd, shape: number, season: Season): Poly[] {
  const [out, ends] = wood(rnd, 130 + shape * 22, 14, 4 + shape, 44, 0x8a7662);
  for (const e of ends) {
    out.push(...bar(e, add(e, [(rnd() - 0.5) * 50, (rnd() - 0.5) * 50, 10 + rnd() * 34]), 4, 1, 0x8a7662, 4));
    if (season === "winter") out.push(...ball(add(e, [0, 0, 3]), [9, 9, 4.5], SNOW, 0));
  }
  return out;
}

export function tree(species: Species, shape: number, season: Season = "summer"): Poly[] {
  const rnd = subRng(hashName(species) + shape * 7919, "tree");
  const draw = { oak, birch, pine, fruit, dead, palm: (r: Rnd, k: number) => palm(r, k) }[species];
  return draw(rnd, shape, season);
}
