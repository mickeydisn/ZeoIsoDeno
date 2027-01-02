/**
 * The rocks of Iso game 2 (sheet life_rocks): loose stones of three sizes, five shapes each, dressed for the
 * ground they lie on, and the ore seams, each with its own colour and shape, at three states. The map and the
 * harvest rules keep their labels (vox_stone_*, vox_rock*, vox_ore_*): only the picture changes. Pure.
 */
import type { Vec3 } from "../../voxelEnv/types.ts";
import { add, type Poly, scale, yaw } from "../solid.ts";
import { type Dot, LAND_RAMPS, type Mass, type Piece, type Ramp, type Solid, solidsOf, stone } from "./foliage.ts";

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

// ---------- the stones ----------

interface Shape {
  turn?: number;
  /** How far it goes sideways for each px of height. */
  lean?: [number, number];
  /** 0 for a block, 1.5 for a needle. */
  taper?: number;
  /** Where its top is cut, and the number of its sides. */
  top?: number;
  cuts?: number;
}

/** A block of half sizes `r` standing at `at`, turned, narrowed upwards and leaning (its planes stay planes). */
function rock(at: Vec3, r: Vec3, seed: number, { turn = 0, lean = [0, 0], taper = 0, top = 0.8, cuts = 7 }: Shape = {}): Poly[] {
  const h = r[2] * (1 + top);
  return stone([0, 0, 0], r, seed, cuts, top).map((f) => ({
    ...f,
    pts: f.pts.map((p): Vec3 => {
      const t = p[2] / h, k = 1 / (1 + taper * t), q = yaw([p[0] * k, p[1] * k, p[2] * (1 + taper) * k], turn);
      return [at[0] + q[0] + q[2] * lean[0], at[1] + q[1] + q[2] * lean[1], at[2] + q[2]];
    }),
  }));
}

const hard = (faces: Poly[], ramp: Ramp, moss?: Ramp, share?: number): Solid => ({ faces, ramp, look: "stone", moss, share });
/** A tuft of grass or moss at the foot. */
const tuft = (x: number, y: number, r: number): Mass => ({ at: [x, y, r * 0.35], r: [r, r, r * 0.85], ramp: LAND_RAMPS.moss, leaf: 9 });
/** A low heap of something soft (snow, sand) lying on the ground or on a rock. */
const pad = (at: Vec3, rx: number, ry: number, rz: number, ramp: Ramp, seed: number): Solid => hard(rock(at, [rx, ry, rz], seed, { top: 0.4, cuts: 8, turn: seed * 47 }), ramp);

// ---------- the loose stones ----------

const SKINS: Record<RockLook, Ramp> = {
  grey: LAND_RAMPS.stone,
  sand: [0x604931, 0x7f5f40, 0x946f4b, 0xb1855a, 0xcaa275, 0xddbe7f],
  moss: LAND_RAMPS.stone,
  snow: [0x36445e, 0x47526a, 0x5b636b, 0x6e757d, 0x9aa0aa, 0xb5bac2],
};

/** The stones of a shape (each one its own block), and where things grow or gather at its foot: x, y, size. */
interface Heap {
  stones: Poly[][];
  foot: [number, number, number][];
}

/** The five shapes of the small and large stones, `k` times the large size. */
const BOULDERS: ((k: number, n: number) => Heap)[] = [
  // one boulder and a pebble
  (k, n) => ({
    stones: [rock([0, 2 * k, 0], [31 * k, 27 * k, 22 * k], n), rock([20 * k, -24 * k, 0], [10 * k, 9 * k, 6 * k], n + 1)],
    foot: [[-30, 10, 8], [-6, -30, 7], [32, -6, 8]],
  }),
  // a boulder with a smaller one leaning on it
  (k, n) => ({
    stones: [rock([-9 * k, 3 * k, 0], [24 * k, 23 * k, 24 * k], n, { turn: 20 }), rock([29 * k, -5 * k, 0], [11 * k, 15 * k, 15 * k], n + 1, { lean: [-0.55, 0.05], top: 0.95 })],
    foot: [[-32, -12, 8], [10, -27, 7], [28, 18, 7]],
  }),
  // three of them
  (k, n) => ({
    stones: [
      rock([-18 * k, 6 * k, 0], [19 * k, 18 * k, 19 * k], n, { turn: 30 }),
      rock([20 * k, 8 * k, 0], [16 * k, 15 * k, 13 * k], n + 1),
      rock([3 * k, -21 * k, 0], [13 * k, 12 * k, 9 * k], n + 2, { turn: 15 }),
    ],
    foot: [[-28, -16, 8], [24, -14, 7], [2, 30, 7]],
  }),
  // flat slabs one on another
  (k, n) => ({
    stones: [
      rock([0, 0, 0], [35 * k, 28 * k, 7 * k], n, { cuts: 6 }),
      rock([-7 * k, 5 * k, 11 * k], [25 * k, 19 * k, 6.5 * k], n + 1, { turn: 28, cuts: 6 }),
      rock([3 * k, -1 * k, 22 * k], [16 * k, 13 * k, 6 * k], n + 2, { turn: -20, cuts: 6 }),
    ],
    foot: [[-34, -18, 8], [30, -20, 7], [28, 24, 6]],
  }),
  // a stone split in two
  (k, n) => ({
    stones: [
      rock([-14 * k, 0, 0], [13 * k, 25 * k, 23 * k], n, { lean: [-0.28, 0], cuts: 6 }),
      rock([15 * k, -1 * k, 0], [14 * k, 23 * k, 19 * k], n + 1, { lean: [0.34, 0], cuts: 6 }),
      rock([1 * k, -22 * k, 0], [7 * k, 7 * k, 5 * k], n + 2),
    ],
    foot: [[-30, -18, 7], [30, 14, 8], [4, 28, 7]],
  }),
];

const TALL: ((n: number) => Heap)[] = [
  // a standing stone
  (n) => ({
    stones: [rock([0, 2, 0], [18, 14, 40], n, { top: 0.9, taper: 0.35, cuts: 7 }), rock([19, -15, 0], [10, 9, 7], n + 1)],
    foot: [[-22, -8, 8], [4, -22, 7], [24, 8, 7]],
  }),
  // a leaning one, with a block at its back
  (n) => ({
    stones: [rock([-13, 2, 0], [17, 13, 35], n, { lean: [0.42, -0.08], taper: 0.4, top: 0.9 }), rock([17, 10, 0], [15, 14, 13], n + 1, { turn: 30 })],
    foot: [[-30, -10, 8], [6, -18, 7], [30, -10, 7]],
  }),
  // twin needles
  (n) => ({
    stones: [
      rock([-13, 5, 0], [14, 13, 40], n, { taper: 1.6, top: 0.9, lean: [-0.08, 0], cuts: 6 }),
      rock([15, -7, 0], [12, 11, 28], n + 1, { taper: 1.5, top: 0.9, lean: [0.12, 0], cuts: 6, turn: 30 }),
    ],
    foot: [[-22, -14, 8], [1, -20, 7], [26, 10, 7]],
  }),
  // stones piled up
  (n) => ({
    stones: [
      rock([0, 0, 0], [28, 24, 11], n, { cuts: 7 }),
      rock([-3, 2, 18], [20, 18, 9.5], n + 1, { turn: 35 }),
      rock([3, -1, 34], [15, 14, 8.5], n + 2, { turn: -15 }),
      rock([-1, 1, 49], [9, 9, 8], n + 3, { turn: 20 }),
    ],
    foot: [[-30, -14, 8], [28, -16, 7], [22, 24, 6]],
  }),
  // a broad crag
  (n) => ({
    stones: [
      rock([-4, 6, 0], [22, 18, 36], n, { taper: 0.55, top: 0.85 }),
      rock([18, -3, 0], [17, 16, 23], n + 1, { taper: 0.4, turn: 30 }),
      rock([-24, -6, 0], [15, 15, 16], n + 2, { turn: -25 }),
      rock([2, -20, 0], [13, 11, 9], n + 3),
    ],
    foot: [[-30, 14, 8], [22, -22, 7], [36, 8, 6]],
  }),
];

/** A heap dressed for its ground. */
function dress({ stones, foot }: Heap, look: RockLook, k: number, seed: number): Piece {
  const cover = look === "moss" ? LAND_RAMPS.moss : look === "snow" ? LAND_RAMPS.snow : undefined;
  const solids = stones.map((f) => hard(f, SKINS[look], cover, look === "snow" ? 0.72 : 0.6)), size = Math.max(0.8, k);
  const masses: Mass[] = [];
  foot.forEach(([x, y, r], i) => {
    const at: Vec3 = [x * k, y * k, 0];
    if (look === "moss" || look === "grey" && i < 2) masses.push(tuft(at[0], at[1], r * size * (look === "moss" ? 1 : 0.72)));
    else if (look === "snow") solids.push(pad(at, r * 1.4 * size, r * 1.1 * size, 2.6, LAND_RAMPS.snow, seed + i));
  });
  // a drift of sand against it
  const [x, y] = foot[0];
  if (look === "sand") solids.push(pad([x * k * 0.85, y * k * 0.85, 0], 19 * size, 11 * size, 2.6, SKINS.sand.slice(2).concat(0xe8cd8a, 0xf6e3ab), seed));
  return { solids, masses };
}

const SHAPES: Record<Size, ((look: RockLook, seed: number) => Piece)[]> = {
  small: BOULDERS.map((heap) => (look, n) => dress(heap(0.74, n), look, 0.74, n)),
  large: BOULDERS.map((heap) => (look, n) => dress(heap(1, n), look, 1, n)),
  tall: TALL.map((heap) => (look, n) => dress(heap(n), look, 1, n)),
};

// ---------- the ore seams ----------

/** A seam mined is lower: its main rock (half sizes), and what leans on it: x, y and half sizes. */
const STATES = {
  "": { main: [27, 24, 20], by: [[-29, 14, 15, 14, 13], [27, -17, 13, 12, 10]] },
  _mid: { main: [20, 18, 14], by: [[-22, 10, 11, 10, 9]] },
  _low: { main: [18, 16, 7], by: [[-22, 9, 7, 6, 5], [20, -14, 6, 5, 4]] },
} as const;
type State = keyof typeof STATES;

const SNOW = LAND_RAMPS.snow, DARK: Ramp = [0x312926, 0x3b3129, 0x433b31, 0x5c4f49, 0x605d59, 0x787a71];
const unit = (v: Vec3): Vec3 => scale(v, 1 / (Math.hypot(...v) || 1));
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A place of a vein: which way from the middle of the rock (degrees round, and up), and its size. */
type Place = [number, number, number];
/** One vein waving round the rock: from every side, a diagonal of three spots, and one on the top. */
const VEIN: Place[] = [...[0.8, 0.35, -0.05, 0.35, 0.8, 0.35, -0.05, 0.35].map((up, i): Place => [180 + i * 45, up, i % 2 ? 1 : 0.85]), [225, 2.6, 0.7]];

/** The point of the skin of a convex block seen from `from` towards `way`, and the way its face looks. */
function skin(faces: Poly[], from: Vec3, way: Vec3): { at: Vec3; n: Vec3 } {
  let best = Infinity, up: Vec3 = [0, 0, 1];
  for (const { pts } of faces) {
    // over all its corners: three of them may be in line
    let n = unit(pts.map((p, i) => cross(p, pts[(i + 1) % pts.length])).reduce((a, b) => add(a, b)));
    let d = dot(n, add(pts[0], scale(from, -1)));
    if (d < 0) n = scale(n, -1), d = -d;
    const k = dot(n, way), t = d / k;
    if (k > 0.05 && t < best) best = t, up = n;
  }
  return { at: add(from, scale(way, best)), n: up };
}

/** Spots of ore lying on the faces of a rock, long along one diagonal, each with a smaller one after it. */
function vein(faces: Poly[], [x, y, h]: Vec3, places: Place[], ramp: Ramp, k: number): Solid[] {
  return places.map(([round, up, size]) => {
    const a = round * Math.PI / 180, { at, n } = skin(faces, [x, y, h * 0.6], unit([Math.cos(a), Math.sin(a), up]));
    const flat = unit(cross([0, 0, 1], Math.abs(n[2]) > 0.9 ? [-1, 1, 0] : n)), u = unit(add(flat, scale(unit(cross(n, flat)), 0.6))), v = cross(n, u);
    const r = size * k;
    const patch = (du: number, dv: number, long: number, wide: number): Poly => ({
      color: ramp[1],
      pts: [[1, 0], [0.5, 1], [-0.5, 1], [-1, 0], [-0.5, -1], [0.5, -1]].map(([i, j]): Vec3 => add(at, add(scale(n, 2.5), add(scale(u, (du + i * long) * r), scale(v, (dv + j * wide) * r))))),
    });
    return { faces: [patch(-1, 0, 7, 5), patch(7, 3, 4, 3.5)], ramp, look: "plain" };
  });
}

/** A block whose flat top is under snow when it snows. */
function capped(faces: Poly[], ramp: Ramp, snow: boolean): Solid[] {
  if (!snow) return [hard(faces, ramp)];
  const top = faces.map((f) => unit(f.pts.map((p, i) => cross(p, f.pts[(i + 1) % f.pts.length])).reduce((a, b) => add(a, b)))[2] > 0.86);
  return [hard(faces.filter((_, i) => !top[i]), ramp), hard(faces.filter((_, i) => top[i]), SNOW)];
}

/** One rock, what leans on it, and ore in it. */
interface Look {
  rock: Ramp;
  ore: Ramp;
  places: Place[];
  cuts: number;
  more?: { ore: Ramp; places: Place[] };
  glint?: Ramp;
}

const LOOKS: Record<"iron" | "copper" | "coal", Look> = {
  // brown red, a vein of bright rust and a few glints of steel
  iron: { rock: [0x312926, 0x512a28, 0x632c20, 0x744642, 0x82442e, 0x99412f], ore: [0xc17641, 0xeb865f, 0xfe9a52], places: VEIN, cuts: 7, glint: [0x9aa0aa, 0xb5bac2, 0xeef3f8] },
  // warm brown grey, a vein of orange metal, two patches of patina
  copper: {
    rock: [0x3b3129, 0x433b31, 0x5c4f49, 0x71563a, 0x7d6c4f, 0x9e8d6b],
    ore: [0xc17641, 0xcc8438, 0xfe9a52],
    places: VEIN,
    cuts: 7,
    more: { ore: [0x209086, 0x2abfae, 0x2ddbbb], places: [[250, 1.1, 0.9], [70, 1.1, 0.9]] },
  },
  // charcoal, sharp planes, two glints
  coal: { rock: [0x141319, 0x231f21, 0x2b3138, 0x353d46, 0x47526a, 0x5b636b], ore: [0x7c8cb1, 0xbbe7ee, 0xeef3f8], places: [[225, 2, 0.6], [180, 0.5, 0.55], [0, 0.5, 0.55], [90, 0.9, 0.5]], cuts: 5 },
};

/** A pad of snow against the foot of the main rock. */
const drift = ([rx, ry]: readonly number[], seed: number): Solid => pad([-rx * 0.5, -ry * 0.75, 0], rx * 0.5, ry * 0.38, 2.6, SNOW, seed);

function rocky({ rock: ramp, ore, places, cuts, more, glint }: Look, state: State, snow: boolean, seed: number): Piece {
  const { main, by } = STATES[state], low = state === "_low", k = low ? 0.75 : state ? 0.85 : 1;
  const faces = rock([0, 0, 0], [...main], seed, { cuts, top: low ? 0.6 : 0.8 });
  const solids = [...capped(faces, ramp, snow), ...by.flatMap(([x, y, ...r], i) => capped(rock([x, y, 0], r as Vec3, seed + i + 1, { cuts, turn: 25 + i * 40 }), ramp, snow))];
  const middle: Vec3 = [0, 0, main[2] * (low ? 1.2 : 1.5)];
  solids.push(...vein(faces, middle, places, ore, k));
  if (more) solids.push(...vein(faces, middle, more.places, more.ore, k));
  if (snow) solids.push(drift(main, seed));
  const dots = glint && [[205, 0.55], [25, 0.55], [115, 0.4], [295, 0.4]].map(([round, up]): Dot => {
    const a = round * Math.PI / 180, { at, n } = skin(faces, [0, 0, main[2] * 0.9], unit([Math.cos(a), Math.sin(a), up]));
    return { at: add(at, scale(n, 2)), r: 4, ramp: glint };
  });
  return { solids, dots };
}

/** A block cut square: half sizes along the ground, height. */
function box([x, y]: [number, number], a: number, b: number, h: number, turn: number): Poly[] {
  const v = [0, 1, 2, 3, 4, 5, 6, 7].map((j): Vec3 => add(yaw([j & 1 ? a : -a, j & 2 ? b : -b, 0], turn), [x, y, j & 4 ? h : 0]));
  return [[4, 5, 7, 6], [0, 1, 5, 4], [1, 3, 7, 5], [3, 2, 6, 7], [2, 0, 4, 6]].map((f) => ({ color: 0xc9c0ad, pts: f.map((j) => v[j]) }));
}

/** Pale blocks: x, y, half sizes, height, turn. */
const BLOCKS: Record<State, [number, number, number, number, number, number][]> = {
  "": [[3, 6, 21, 17, 30, 12], [-22, -9, 12, 11, 17, -14], [13, -20, 11, 10, 12, 30]],
  _mid: [[2, 3, 17, 14, 19, 12], [-22, -12, 10, 9, 11, -18]],
  _low: [[0, 2, 18, 14, 9, 12], [-19, -10, 6, 5, 6, -25], [10, -18, 5, 5, 5, 35]],
};

/** A dome of clay in rings: two of them darker, its top under snow when it snows. */
function mound([x, y]: [number, number], rx: number, ry: number, h: number, snow: boolean): Solid[] {
  const levels = [0, 0.22, 0.36, 0.54, 0.68, 0.86, 1], sides = 16;
  const ring = (t: number): Vec3[] => {
    const z = levels[t], k = Math.max(0.2, Math.sqrt(1 - (z * 0.94) ** 2));
    return Array.from({ length: sides }, (_, i): Vec3 => [x + Math.cos(i * 6.2832 / sides) * rx * k, y + Math.sin(i * 6.2832 / sides) * ry * k, z * h]);
  };
  const band = (t: number): Poly[] => {
    const a = ring(t), b = ring(t + 1);
    return a.map((p, i) => ({ color: 0xab6943, pts: [p, a[(i + 1) % sides], b[(i + 1) % sides], b[i]] }));
  };
  const top: Poly = { color: 0xab6943, pts: ring(levels.length - 1) };
  const plain = (faces: Poly[], ramp: Ramp): Solid => ({ faces, ramp, look: "plain" });
  const clay = [0x99412f, 0xab6943, 0xc17641];
  return [
    plain([0, 2].flatMap(band), clay),
    plain([1, 3].flatMap(band), [0x512a28, 0x632c20, 0x783a34]),
    plain(band(4), clay),
    plain([...band(5), top], snow ? SNOW.slice(1) : clay),
  ];
}

const MOUNDS: Record<State, [number, number, number, number, number][]> = {
  "": [[6, 6, 32, 29, 21], [-31, 17, 16, 15, 12]],
  _mid: [[3, 3, 24, 22, 15], [-23, 13, 11, 10, 8]],
  _low: [[0, 0, 22, 19, 8], [-22, 12, 8, 7, 5]],
};

/** A black pool on the ground, one curve of light on it, small dark stones round it. */
function pool(state: State, snow: boolean, seed: number): Piece {
  const R = { "": 33, _mid: 27, _low: 20 }[state], at = (a: number, k: number, z: number): Vec3 => [Math.cos(a) * R * k, Math.sin(a) * R * 0.82 * k, z];
  const flat = (pts: Vec3[], c: number): Solid => ({ faces: [{ color: c, pts }], ramp: [c, c, c], look: "plain" });
  const round = (k: number, z: number) => Array.from({ length: 24 }, (_, i) => at(i * 6.2832 / 24, k, z));
  // the curve, one thin piece after the other
  const light = Array.from({ length: 6 }, (_, i) => {
    const a = 2.4 + i * 0.4, b = a + 0.41;
    return flat([at(a, 0.74, 3), at(b, 0.74, 3), at(b, 0.48, 3), at(a, 0.48, 3)], i > 0 && i < 5 ? 0xbbe7ee : 0x7c8cb1);
  });
  const stones = (state === "_low" ? [0.3, 2, 3.7, 5.2] : [0.3, 1.5, 2.8, 4.1, 5.3]).map((a, i) =>
    hard(rock(at(a, 1.04, 0), [8 - i % 2 * 2, 7 - i % 2 * 2, 6 - i % 3], seed + i, { turn: i * 50, cuts: 6 }), DARK, snow ? SNOW : undefined, 0.6)
  );
  const solids = [flat(round(1.08, 1), 0x3b3129), flat(round(0.97, 2), 0x141319), ...light, ...stones];
  if (snow) solids.push(pad(at(4.1, 1, 0), 11, 8, 2.6, SNOW, seed));
  return { solids };
}

const SEAMS: Record<Ore, (state: State, snow: boolean, seed: number) => Piece> = {
  // pale blocks, their flat tops and clear edges
  stone: (state, snow, seed) => {
    const ramp = [0x6b6760, 0x888378, 0xb0a893, 0xc9c0ad, 0xdcd3bd, 0xeef3f8];
    const solids = BLOCKS[state].flatMap(([x, y, a, b, h, turn]) => capped(box([x, y], a, b, h, turn), ramp, snow));
    if (snow) solids.push(drift(STATES[state].main, seed));
    return { solids };
  },
  coal: (state, snow, seed) => rocky(LOOKS.coal, state, snow, seed),
  iron: (state, snow, seed) => rocky(LOOKS.iron, state, snow, seed),
  copper: (state, snow, seed) => rocky(LOOKS.copper, state, snow, seed),
  // wide low mounds of terracotta
  clay: (state, snow, seed) => {
    const solids = MOUNDS[state].flatMap(([x, y, rx, ry, h]) => mound([x, y], rx, ry, h, snow));
    if (snow) solids.push(drift(STATES[state].main, seed));
    return { solids };
  },
  oil: pool,
};

/** Every picture of the sheet, as the painter of foliage.ts takes it. */
export const ROCK_PIECES: Record<string, () => Piece> = Object.fromEntries([
  ...ROCK_SIZES.flatMap((size, s) =>
    SHAPES[size].flatMap((shape, i) => ROCK_LOOKS.map((look) => [`rock_${size}_${i}_${look}`, () => shape(look, 1 + s * 100 + i * 10)] as const))
  ),
  ...ORES.flatMap((ore) =>
    (Object.keys(STATES) as State[]).flatMap((state) => ["", "_snow"].map((snow) => [`rock_ore_${ore}${state}${snow}`, () => SEAMS[ore](state, !!snow, 41 + ORES.indexOf(ore) * 10)] as const))
  ),
]);

/** Their plain volumes, for the shadows and the tests. */
export const ROCKS: Record<string, () => Poly[]> = Object.fromEntries(Object.entries(ROCK_PIECES).map(([label, piece]) => [label, () => solidsOf(piece())]));
