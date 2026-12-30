/**
 * The rocks of Iso game 2 (sheet life_rocks): loose stones of three sizes, five shapes each, dressed for the
 * ground they lie on, and the ore seams, each with its own colour and shape, at three states. The map and the
 * harvest rules keep their labels (vox_stone_*, vox_rock*, vox_ore_*): only the picture changes. Pure.
 */
import { icosphere } from "../../voxelEnv/primitives.ts";
import type { Vec3 } from "../../voxelEnv/types.ts";
import { type Poly, scale, sub, yaw } from "../solid.ts";

export const ROCK_GROUP = "life_rocks";
/** The cell of a rock: one tile wide, high enough for a standing stone. */
export const ROCK_CELL = { w: 128, h: 128 };
export const ROCK_SIZES = ["small", "large", "tall"] as const;
export const ROCK_SHAPES = 5;
export const ROCK_LOOKS = ["grey", "sand", "moss", "snow"] as const;
export const ORES = ["stone", "coal", "iron", "copper", "clay", "oil"] as const;

type Size = typeof ROCK_SIZES[number];
export type RockLook = typeof ROCK_LOOKS[number];
type Ore = typeof ORES[number];

/** The look a ground of this colour (rgb) gives to its stones. */
export function rockLook([r, g, b]: readonly number[]): RockLook {
  if (Math.min(r, g, b) > 190) return "snow";
  if (g > r * 1.08 && g > b) return "moss";
  return r > 140 && r >= g && g > b * 1.15 ? "sand" : "grey";
}

const sizeOfLabel = (label: string, seed: number): Size | null => {
  if (/^vox_(stone_small|rockSmall)/.test(label)) return "small";
  if (/^vox_(stone_large|rockLarge)/.test(label)) return "large";
  if (/^vox_(stone_tall|rocksTall)/.test(label)) return "tall";
  // the low cluster, the commonest of the maps: both sizes, so a field of them varies
  return /^vox_rocks(?![a-zA-Z])/.test(label) ? (seed & 4 ? "large" : "small") : null;
};

/** The picture (no direction) of a rock of the map, or null when `label` is not a rock. `seed` picks its shape. */
export function rockPicture(label: string, look: RockLook, seed: number): string | null {
  const ore = label.match(/^vox_ore_([a-z]+)(_mid|_low)?/);
  if (ore && (ORES as readonly string[]).includes(ore[1])) return `rock_ore_${ore[1]}${ore[2] ?? ""}${look === "snow" ? "_snow" : ""}`;
  const size = sizeOfLabel(label, seed);
  return size && `rock_${size}_${seed % ROCK_SHAPES}_${look}`;
}

// ---------- the solids ----------

/** A repeatable random series. */
function series(seed: number): () => number {
  let a = seed * 2654435761 >>> 0;
  return () => {
    a = a + 0x6d2b79f5 >>> 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** The colours of a stone: its faces take one of `body`; those turned up may take `top` (moss, snow). */
interface Skin {
  body: number[];
  top?: number[];
  /** How much a face must look up to take `top`, and the share of them that do. */
  up?: number;
  share?: number;
}

/** How much the triangle looks up, -1..1. */
function upward([a, b, c]: Vec3[]): number {
  const u = sub(b, a), v = sub(c, a);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  return n[2] / (Math.hypot(...n) || 1);
}

function paint(faces: Vec3[][], skin: Skin, random: () => number): Poly[] {
  const pick = (list: number[]) => list[Math.floor(random() * list.length)];
  return faces.map((pts) => ({ pts, color: skin.top && upward(pts) > skin.up! && random() < skin.share! ? pick(skin.top) : pick(skin.body) }));
}

interface Lump {
  /** Radii along the ground and height. */
  r: [number, number, number];
  at?: [number, number];
  z?: number;
  /** How uneven, 0..1, and 0 for few large facets or 1 for a rounder stone. */
  rough?: number;
  round?: 0 | 1;
}

/** A faceted stone sitting flat on `z`. */
function lump({ r, at = [0, 0], z = 0, rough = 0.34, round = 0 }: Lump, skin: Skin, seed: number): Poly[] {
  const random = series(seed), { verts, tris } = icosphere(round), turn = random() * 360;
  const moved = verts.map((v): Vec3 => {
    const k = 1 + (random() - 0.5) * 2 * rough, p = yaw([v[0] * r[0] * k, v[1] * r[1] * k, 0], turn);
    return [p[0] + at[0], p[1] + at[1], z + Math.max(0, (v[2] * k + 0.55) / 1.55) * r[2]];
  });
  return paint(tris.map((t) => t.map((i) => moved[i])), skin, random);
}

interface Spire {
  /** Radius at the foot and at the top. */
  base: number;
  tip: number;
  h: number;
  at?: [number, number];
  sides?: number;
  /** How far the top leans, sheet px along x and y. */
  lean?: [number, number];
}

/** A standing stone: an uneven prism with a tilted top. */
function spire({ base, tip, h, at = [0, 0], sides = 6, lean = [0, 0] }: Spire, skin: Skin, seed: number): Poly[] {
  const random = series(seed), turn = random() * 6.28;
  const ring = (r: number, z: number, dx: number, dy: number, tilt: number) =>
    Array.from({ length: sides }, (_, i): Vec3 => {
      const t = turn + (i / sides) * Math.PI * 2, k = r * (0.78 + random() * 0.44);
      return [at[0] + dx + Math.cos(t) * k, at[1] + dy + Math.sin(t) * k, z + Math.cos(t) * tilt];
    });
  const foot = ring(base, 0, 0, 0, 0), top = ring(tip, h * 0.9, lean[0], lean[1], tip * 0.6);
  const waist = ring((base + tip) * 0.54, h * 0.45, lean[0] / 2, lean[1] / 2, base * 0.3);
  const faces = [[foot, waist], [waist, top]].flatMap(([low, high]) =>
    low.flatMap((_, i) => {
      const j = (i + 1) % sides;
      return [[low[i], low[j], high[j]], [low[i], high[j], high[i]]];
    })
  );
  const peak: Vec3 = [at[0] + lean[0], at[1] + lean[1], h];
  const cap = top.map((p, i) => [p, top[(i + 1) % sides], peak]);
  return paint([...faces, ...cap], skin, random);
}

// ---------- the loose stones ----------

/** The small ones are drawn larger than their radii say, to be seen beside the player. */
const GROWN: Record<Size, number> = { small: 1.2, large: 1, tall: 1 };
const grown = (faces: Poly[], k: number): Poly[] => faces.map((f) => ({ ...f, pts: f.pts.map((p) => scale(p, k)) }));

const SKINS: Record<RockLook, Skin> = {
  grey: { body: [0x97897a, 0x8a7d70, 0xa29585] },
  sand: { body: [0xcb9f69, 0xbb8d58, 0xd9b27e] },
  moss: { body: [0x8f8676, 0x827a6b, 0x9a9180], top: [0x6c9e34, 0x7fb03e, 0x5d8c2e], up: 0.5, share: 0.8 },
  snow: { body: [0x7f766d, 0x736b64, 0x8a8178], top: [0xf4f8fc, 0xe4eef7], up: 0.55, share: 0.95 },
};

/** The five shapes of each size. */
const SHAPES: Record<Size, ((skin: Skin, seed: number) => Poly[])[]> = {
  small: [
    (s, n) => lump({ r: [15, 13, 15] }, s, n),
    (s, n) => [...lump({ r: [13, 11, 13], at: [-7, 3] }, s, n), ...lump({ r: [9, 9, 9], at: [11, -5] }, s, n + 1)],
    (s, n) => [...lump({ r: [11, 10, 10], at: [-10, -3] }, s, n), ...lump({ r: [9, 9, 9], at: [9, -7] }, s, n + 1), ...lump({ r: [8, 8, 7], at: [2, 11] }, s, n + 2)],
    (s, n) => [...lump({ r: [20, 15, 9], rough: 0.22 }, s, n), ...lump({ r: [6, 6, 6], at: [17, 13] }, s, n + 1)],
    (s, n) => spire({ base: 13, tip: 6, h: 19, sides: 5, lean: [4, -2] }, s, n),
  ],
  large: [
    (s, n) => lump({ r: [28, 25, 33], round: 1, rough: 0.2 }, s, n),
    (s, n) => [...lump({ r: [25, 22, 29], at: [-6, -3] }, s, n), ...lump({ r: [12, 11, 12], at: [23, 12] }, s, n + 1)],
    (s, n) => [...lump({ r: [31, 24, 16], rough: 0.2 }, s, n), ...lump({ r: [21, 17, 16], at: [-4, 2], z: 12, rough: 0.22 }, s, n + 1)],
    (s, n) => [...lump({ r: [20, 19, 26], at: [-14, 7] }, s, n), ...lump({ r: [18, 19, 19], at: [15, -9] }, s, n + 1)],
    (s, n) => [...spire({ base: 25, tip: 18, h: 30, sides: 5, lean: [-3, 3] }, s, n), ...lump({ r: [9, 9, 10], at: [25, 16] }, s, n + 1)],
  ],
  tall: [
    (s, n) => [...spire({ base: 16, tip: 9, h: 68 }, s, n), ...lump({ r: [10, 9, 9], at: [17, 10] }, s, n + 1)],
    (s, n) => [
      ...lump({ r: [25, 23, 24], rough: 0.2 }, s, n),
      ...lump({ r: [19, 18, 20], z: 17, rough: 0.2 }, s, n + 1),
      ...lump({ r: [14, 13, 16], z: 33, rough: 0.2 }, s, n + 2),
      ...lump({ r: [9, 9, 11], z: 46, rough: 0.2 }, s, n + 3),
    ],
    (s, n) => [...spire({ base: 16, tip: 4, h: 64, at: [-9, 3], sides: 5, lean: [-4, 0] }, s, n), ...spire({ base: 13, tip: 3, h: 42, at: [14, -6], sides: 5, lean: [5, 0] }, s, n + 1)],
    (s, n) => [...spire({ base: 17, tip: 8, h: 58, sides: 5, lean: [15, -6] }, s, n), ...lump({ r: [13, 12, 13], at: [-19, 9] }, s, n + 1)],
    (s, n) => [...spire({ base: 29, tip: 6, h: 54, sides: 7, lean: [-5, 2] }, s, n), ...lump({ r: [12, 11, 13], at: [27, 13] }, s, n + 1)],
  ],
};

// ---------- the ore seams ----------

/** Where the pieces of a seam lie, and their size. */
const SPOTS: [number, number, number][] = [[0, 0, 1], [-23, 7, 0.82], [21, -9, 0.86], [7, 22, 0.72], [-9, -21, 0.74], [27, 14, 0.56], [-29, -9, 0.52]];
const PIECES = { "": 7, _mid: 4, _low: 2 } as const;

const SEAMS: Record<Ore, (k: number, at: [number, number], n: number, snow: boolean) => Poly[]> = {
  // cut blocks of pale stone
  stone: (k, at, n, snow) =>
    spire({ base: 15 * k, tip: 14 * k, h: 19 * k, at, sides: 4 }, { body: [0xd8cfbb, 0xc9c0ab, 0xe4dcc8], ...(snow ? { top: [0xf4f8fc], up: 0.7, share: 0.8 } : {}) }, n),
  // black shards, a few of them glinting blue
  coal: (k, at, n, snow) =>
    lump({ r: [14 * k, 13 * k, 18 * k], at, rough: 0.55 }, { body: [0x232120, 0x191817, 0x2d2b29, 0x191817, 0x5d6a80], ...(snow ? { top: [0xe4eef7], up: 0.75, share: 0.6 } : {}) }, n),
  // rust red lumps with dark metal in them
  iron: (k, at, n, snow) =>
    lump({ r: [15 * k, 14 * k, 17 * k], at, rough: 0.34 }, { body: [0xa8432a, 0x8d3421, 0xbb5434, 0x4a454c], ...(snow ? { top: [0xe4eef7], up: 0.75, share: 0.6 } : {}) }, n),
  // grey rock streaked with bright metal and green
  copper: (k, at, n, snow) =>
    lump({ r: [15 * k, 14 * k, 17 * k], at }, { body: [0xf0872a, 0xd96f1e, 0x8a7a68, 0x25b394], top: snow ? [0xe4eef7] : [0xffa23c, 0x35c9a6], up: snow ? 0.75 : 0.45, share: snow ? 0.6 : 0.9 }, n),
  // smooth low mounds of terracotta
  clay: (k, at, n, snow) =>
    lump({ r: [20 * k, 18 * k, 11 * k], at, rough: 0.1, round: 1 }, { body: [0xe9a06c, 0xdd9160, 0xe9a06c], ...(snow ? { top: [0xf4f8fc], up: 0.93, share: 0.7 } : {}) }, n),
  // black pools with a violet shine and a bubble
  oil: (k, at, n) => [
    ...lump({ r: [21 * k, 18 * k, 3], at, rough: 0.28, round: 1 }, { body: [0x17111f, 0x140f1b], top: [0x17111f, 0x1d1628, 0x6a54a0], up: 0.6, share: 1 }, n),
    ...lump({ r: [5 * k, 5 * k, 7 * k], at: [at[0] + 4 * k, at[1] - 3 * k], rough: 0.1, round: 1 }, { body: [0x2a2138, 0x6a54a0] }, n + 1),
  ],
};

const seam = (ore: Ore, pieces: number, snow: boolean): Poly[] => SPOTS.slice(0, pieces).flatMap(([x, y, k], i) => SEAMS[ore](k, [x, y], 40 + ORES.indexOf(ore) * 10 + i, snow));

/** Every picture of the sheet. */
export const ROCKS: Record<string, () => Poly[]> = Object.fromEntries([
  ...ROCK_SIZES.flatMap((size, s) =>
    SHAPES[size].flatMap((shape, i) =>
      ROCK_LOOKS.map((look) => [`rock_${size}_${i}_${look}`, () => grown(shape(SKINS[look], 1 + s * 100 + i * 10), GROWN[size])] as const)
    )
  ),
  ...ORES.flatMap((ore) =>
    (Object.keys(PIECES) as (keyof typeof PIECES)[]).flatMap((state) => ["", "_snow"].map((snow) => [`rock_ore_${ore}${state}${snow}`, () => seam(ore, PIECES[state], !!snow)] as const))
  ),
]);
