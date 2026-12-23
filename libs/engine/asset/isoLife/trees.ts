/**
 * The trees at the scale of a person (200 to 300 sheet px high): 6 species, 3
 * shapes each, in summer, autumn and winter. And which of them stands for the
 * VoxTree label a harvest rule names. Pure.
 */
import type { Vec3 } from "../voxelEnv/types.ts";
import { rockLook, rockPicture } from "./rocks.ts";
import { hashName, subRng } from "../voxelEnv/params.ts";
import { add, ball, bar, box, type Poly, scale } from "./solid.ts";

export const SPECIES = ["oak", "birch", "pine", "palm", "dead", "fruit"] as const;
export type Species = typeof SPECIES[number];
export const SEASONS = ["summer", "autumn", "winter"] as const;
export type Season = typeof SEASONS[number];

/** The seasons a species has a picture of its own for. */
export const SEASONS_OF: Record<Species, readonly Season[]> = {
  oak: SEASONS, birch: SEASONS, fruit: SEASONS, pine: ["summer", "winter"], dead: ["summer", "winter"], palm: ["summer"],
};

export function treeLabel(species: Species, shape: number, season: Season = "summer"): string {
  const own = SEASONS_OF[species].includes(season) && season !== "summer";
  return `tree_${species}_${((shape % 3) + 3) % 3}${own ? `_${season}` : ""}`;
}

/** The tree drawn for a label of a tree (`vox_tree_oak`, `tree_oak`). Ferns, reeds, cactus and all that is no tree, a rock, a flower, keep their own picture. */
export function treePicture(label: string, seed: number, season: Season = "summer"): string {
  if (!/^(vox_)?tree_/.test(label) || /fern|reed/.test(label)) return label;
  const species: Species = label.includes("pine") || label.includes("cone")
    ? "pine"
    : label.includes("palm") ? "palm" : label.includes("birch") || label.includes("thin") ? "birch" : label.includes("bush") ? "fruit" : "oak";
  return treeLabel(species, seed, season);
}

/**
 * The picture of the plant of tile (x, y): neighbours differ, the same tile never changes. Snow lies on it where the `ground` (rgb) is white.
 * The page and the worker of a game both ask it. */
export function plantPicture(label: string, x: number, y: number, ground: readonly number[]): string {
  const seed = Math.abs(Math.imul(x, 7) + Math.imul(y, 13) + (x * y >> 2)), rock = rockPicture(label, rockLook(ground), seed);
  // a stone also turns by the tile it is on
  return rock ? `${rock}_${TURNS[(seed >> 3) % 4]}` : treePicture(label, seed, isSnowy(ground) ? "winter" : "summer");
}
const TURNS = ["NE", "NW", "SW", "SE"];
/** Is a ground of this colour (rgb) snow? Its darkest channel says it: the pale tundra (162) is grass, the white taiga (208) is not. */
export const isSnowy = (ground: readonly number[]): boolean => Math.min(...ground) > 190;

const BARK = 0x9a5a36, PALE = 0xf1ece0, SNOW = 0xf2f7fb, SNOW_SHADE = 0xd3e0ee;
const CROWN: Record<"oak" | "birch" | "fruit", Record<"summer" | "autumn", number[]>> = {
  oak: { summer: [0x4f9a36, 0x5cab3c, 0x458a33], autumn: [0xd9822b, 0xc55a27, 0xe0a030] },
  birch: { summer: [0x8dc043, 0x9dcd4e, 0x7eb13e], autumn: [0xf2c533, 0xe7ab2a, 0xf6d552] },
  fruit: { summer: [0x58a63c, 0x68b545, 0x4c9436], autumn: [0xc98a2e, 0xb06a2a, 0xd9a53c] },
};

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

function leafy(species: "oak" | "birch" | "fruit", rnd: Rnd, shape: number, season: Season): Poly[] {
  const birch = species === "birch", bush = species === "fruit";
  const h = bush ? 26 : birch ? 150 + shape * 12 : 100 + shape * 14, r = bush ? 6 : birch ? 9 : 16 + shape, reach = bush ? 22 : birch ? 30 : 48;
  const [out, ends] = wood(rnd, h, r, bush ? 4 : 5, reach, birch ? PALE : BARK);
  if (birch) for (let i = 1; i < 7; i++) out.push(...box([(i & 1 ? 1 : -1) * 5, -6 + (i % 3) * 5, (h * i) / 8], [8, 8, 3.4], 0x3a332c));
  const top: Vec3 = [0, 0, h + reach * (birch ? 2.1 : 1.25)];
  if (season === "winter") return [...out, ...bare(rnd, [...ends, top], birch ? 0xcfc6b4 : BARK)];
  const tones = CROWN[species][season], size = bush ? 22 : birch ? 30 : 46;
  const spots: Vec3[] = [...ends, top, [0, 0, h + reach * 0.6], ...(birch ? [[0, 0, h + reach * 1.3] as Vec3] : [])];
  spots.forEach((p, i) => {
    const k = size * (0.82 + rnd() * 0.34);
    out.push(...ball(add(p, [0, 0, 4]), [k, k, k * (birch ? 1.15 : 0.84)], tones[i % 3], 1));
  });
  if (bush) {
    for (let i = 0; i < 9; i++) {
      const a = rnd() * Math.PI * 2, p = spots[i % spots.length];
      out.push(...ball(add(p, [Math.cos(a) * 20, Math.sin(a) * 20, 6 + rnd() * 14]), 5.2, season === "autumn" ? 0xf2a02a : 0xe0382e, 0));
    }
  }
  return out;
}

function pine(rnd: Rnd, shape: number, season: Season): Poly[] {
  const h = 230 + shape * 30, tiers = 4 + (shape === 2 ? 1 : 0), wide = 62 - shape * 4;
  const out: Poly[] = [...bar([0, 0, 0], [0, 0, h * 0.34], 13, 10, 0x80492e, 7)];
  for (let i = 0; i < tiers; i++) {
    const z = h * 0.2 + (i * h * 0.66) / tiers, r = wide * (1 - (i / tiers) * 0.62) * (0.92 + rnd() * 0.16);
    out.push(...bar([0, 0, z], [0, 0, z + h * 0.27], r, 2, [0x2f7d46, 0x368a4c, 0x2a7240][i % 3], 9));
    if (season === "winter") out.push(...bar([0, 0, z + h * 0.12], [0, 0, z + h * 0.275], r * 0.6, 1, i & 1 ? SNOW : SNOW_SHADE, 9));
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
  if (species === "pine") return pine(rnd, shape, season);
  if (species === "palm") return palm(rnd, shape);
  if (species === "dead") return dead(rnd, shape, season);
  return leafy(species, rnd, shape, season);
}
