/**
 * The flat pieces of the ways, cut like the ground (144 x 80): each kind of path
 * in its 16 joins, rails, level crossing, pavements and the belts that run. Pure.
 */
import { Raster } from "../../raster/raster.ts";
import { cell, rgb, type Rgb } from "./ground.ts";
import { between, type Line, linesOf, MIDDLE, type Near, near, sidesOf } from "./lines.ts";

/** The kinds of roads.ts laid flat (a test compares them). */
export const ROADS = ["earth", "planks", "gravel", "stone", "flagstone", "asphalt"] as const;
export type Road = typeof ROADS[number];
export const RAILS = ["rail", "erail"] as const;
export type Rail = typeof RAILS[number];
export const BELTS = ["belt", "strap"] as const;
export type Belt = typeof BELTS[number];
export const TURNS = ["straight", "left", "right"] as const;
export type Turn = typeof TURNS[number];

export interface Image {
  label: string;
  cells: Raster[];
}

export const noise = (a: number, b: number): number => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const frac = (v: number): number => v - Math.floor(v);

/** Stones of a grid of `n` per tile, every other row shifted: its own tone, or the joint. */
function stones(u: number, v: number, n: number, tones: Rgb[], joint: Rgb, gap: number): Rgb {
  const row = Math.floor(v * n), x = u * n + (row & 1) * 0.5, col = Math.floor(x);
  if (frac(x) < gap || frac(v * n) < gap) return joint;
  return tones[Math.floor(noise((col + n) % n, (row + n) % n) * tones.length) % tones.length];
}

export interface Look {
  half: number;
  rim: Rgb;
  paint: (u: number, v: number, at: Near) => Rgb;
}

/** Half the width of every path, in tiles: 88 % of the tile, the same for all kinds so that any two meet to the pixel. */
export const ROAD_HALF = 0.44;
/** Width of the darker line along each side of a path. */
export const RIM = 0.06;

export const LOOKS: Record<Road, Look> = {
  earth: { half: ROAD_HALF, rim: rgb(0x7a5432), paint: (u, v, at) => noise(Math.floor(u * 22), Math.floor(v * 22)) > 0.93 ? rgb(0x97714b) : Math.abs(at.d - 0.19) < 0.035 ? rgb(0xb0865a) : rgb(0xc29a6a) },
  planks: {
    half: ROAD_HALF,
    rim: rgb(0x6d4426),
    paint: (_u, _v, at) => {
      const k = at.s * 8;
      return frac(k) < 0.14 ? rgb(0x7d5130) : (Math.floor(k) & 1 ? rgb(0xc99255) : rgb(0xb98146));
    },
  },
  gravel: { half: ROAD_HALF, rim: rgb(0x766c58), paint: (u, v) => stones(u, v, 12, [rgb(0xc9bfa8), rgb(0xb3a992), rgb(0xd9d0bb)], rgb(0xa2967c), 0.16) },
  stone: { half: ROAD_HALF, rim: rgb(0x6c6f78), paint: (u, v) => stones(u, v, 6, [rgb(0xb0b3bb), rgb(0x9da1ab), rgb(0xc1c3c9)], rgb(0x7b7e88), 0.13) },
  flagstone: { half: ROAD_HALF, rim: rgb(0x85724f), paint: (u, v) => stones(u, v, 4, [rgb(0xe6d9ba), rgb(0xd9caa6), rgb(0xede2c8)], rgb(0xb7a582), 0.07) },
  asphalt: {
    half: ROAD_HALF,
    rim: rgb(0xdfe2e8),
    paint: (u, v, at) => at.d < 0.025 && frac(at.s * 3) < 0.55 ? rgb(0xf2c84a) : noise(Math.floor(u * 30), Math.floor(v * 30)) > 0.85 ? rgb(0x5d616b) : rgb(0x53575f),
  },
};

/** The nearest of the lines. */
const closest = (u: number, v: number, lines: Line[]): Near => lines.map((l) => near(u, v, l)).reduce((a, b) => (b.d < a.d ? b : a));

const CENTRE: [number, number] = [0.5, 0.5];

/**
 * The shape of a path tile: how far a point is outside it (negative inside, in tiles
 * along a side) and the lines it follows. A bend goes straight from side to side, so
 * that a zigzag of tiles reads as one diagonal band with clean edges.
 */
function roadShape(mask: number): { outside: (u: number, v: number) => number; lines: Line[] } {
  const sides = sidesOf(mask);
  const stubs = sides.map((s): Line => [MIDDLE[s], CENTRE]);
  if (sides.length < 2) {
    const line: Line = stubs[0] ?? [CENTRE, CENTRE];
    return { lines: [line], outside: (u, v) => near(u, v, line).d - ROAD_HALF };
  }
  const pairs = sides.flatMap((a, i) => sides.slice(i + 1).map((b) => [a, b]));
  const distances = pairs.map(([a, b]): ((u: number, v: number) => number) => {
    if (b - a === 2) return a === 0 ? (_u, v) => Math.abs(v - 0.5) : (u) => Math.abs(u - 0.5);
    // a bend: the distance to the whole diagonal through the two side middles, measured along a side
    const [[px, py], [qx, qy]] = [MIDDLE[a], MIDDLE[b]];
    return (u, v) => Math.abs((qx - px) * (v - py) - (qy - py) * (u - px)) * 2;
  });
  // the marks on a junction run to its centre; a bend's follow its diagonal
  return { lines: sides.length > 2 ? stubs : [[MIDDLE[sides[0]], MIDDLE[sides[1]]]], outside: (u, v) => Math.min(...distances.map((d) => d(u, v))) - ROAD_HALF };
}

/** Where a point is by the nearest line, `s` counted on past its ends so the boards go on to the edge. */
export function along(u: number, v: number, lines: Line[]): Near {
  const found = lines.map((line) => ({ line, at: near(u, v, line) })).reduce((a, b) => (b.at.d < a.at.d ? b : a));
  const [[ax, ay], [bx, by]] = found.line, dx = bx - ax, dy = by - ay, square = dx * dx + dy * dy;
  // whole boards on each line, so two pieces meet on a joint
  const s = square ? ((u - ax) * dx + (v - ay) * dy) / square * Math.round(Math.sqrt(square) * 8) / 8 : u;
  return { ...found.at, s };
}

export function roadCell(kind: Road, mask: number): Raster {
  const look = LOOKS[kind], { outside, lines } = roadShape(mask);
  return cell((_x, _y, u, v) => {
    const out = outside(u, v);
    if (out > 0) return undefined;
    return out > -RIM ? look.rim : look.paint(u, v, along(u, v, lines));
  });
}

/** The whole tile, for the inside of a wide street. */
export const roadFill = (kind: Road): Raster => cell((_x, _y, u, v) => LOOKS[kind].paint(u, v, { d: 0.2, s: u, off: 0, past: false, length: 1 }));

/** A pavement with its kerb on the side (or corner) `dir` of a tile of street. */
export function pavementCell(dir: number): Raster {
  return cell((_x, _y, u, v) => {
    const far = [1 - u, 1 - v, u, v];
    const d = dir < 4 ? far[dir] : Math.max(far[[0, 1, 2, 3][dir - 4]], far[[1, 2, 3, 0][dir - 4]]);
    if (d > 0.22) return undefined;
    return d > 0.17 ? rgb(0x8d8f98) : stones(u, v, 6, [rgb(0xd9d6cc), rgb(0xcfccc0)], rgb(0xaeaba0), 0.08);
  });
}

const STEEL = rgb(0xe4e9f0), STEEL_SIDE = rgb(0x6a7080), BALLAST = rgb(0xa89d8c), BALLAST_DARK = rgb(0x8d8272);

/** The middle of each rail from the middle of the track, in tiles: the wheels of the trains (trainFigures.ts). */
export const GAUGE = 0.29;
/** Half the width of the sleepers and of the ballast bed. */
const SLEEPER = 0.4;
export const BED = 0.45;

/** Rails over their sleepers; `lines` may hold several ways through the tile (a switch). */
export function track(kind: Rail, lines: Line[], u: number, v: number): Rgb | undefined {
  const all = lines.map((l) => near(u, v, l)).filter((at) => !at.past);
  if (!all.length) return undefined;
  if (all.some((at) => Math.abs(at.d - GAUGE) < 0.03)) return STEEL;
  if (all.some((at) => Math.abs(at.d - GAUGE) < 0.058)) return STEEL_SIDE;
  const sleeper = kind === "rail" ? rgb(0x7a4e30) : rgb(0xc9c6bd);
  if (all.some((at) => at.d < SLEEPER && frac((at.s / at.length) * Math.round(at.length * 4) + 0.28) < 0.48)) return sleeper;
  if (all.some((at) => at.d < BED)) return noise(Math.floor(u * 24), Math.floor(v * 24)) > 0.6 ? BALLAST_DARK : BALLAST;
  return undefined;
}

export const railCell = (kind: Rail, mask: number): Raster => cell((_x, _y, u, v) => track(kind, linesOf(mask || 5), u, v));

/** A road of planks over the rails; `axis` 0: the rails run NE to SW, 1: NW to SE. */
export function crossingCell(axis: number): Raster {
  const rails = [between(axis, axis + 2)], road = [between(1 - axis, 3 - axis)];
  return cell((_x, _y, u, v) => {
    const at = closest(u, v, road), on = track("rail", rails, u, v);
    if (on === STEEL || on === STEEL_SIDE) return on;
    if (at.d < ROAD_HALF - RIM) return LOOKS.planks.paint(u, v, at);
    return at.d < ROAD_HALF ? LOOKS.planks.rim : on;
  });
}

/** The side a belt enters by: opposite its exit, or a quarter turn from it. */
export const entryOf = (turn: Turn, exit: number): number => (exit + (turn === "straight" ? 2 : turn === "left" ? 1 : 3)) % 4;

export function beltCell(kind: Belt, turn: Turn, exit: number, frame: number): Raster {
  const line = between(entryOf(turn, exit), exit), steam = kind === "strap";
  return cell((_x, _y, u, v) => {
    const at = near(u, v, line);
    if (at.d > 0.27) return undefined;
    if (at.d > 0.2) return at.d > 0.245 ? rgb(0x3b4049) : steam ? rgb(0xc58a3c) : rgb(0xaab3c2);
    // chevrons that point where it runs, 3 per tile, moving a quarter of a step a frame
    const k = frac(((at.s + at.d * 0.7) / at.length) * 3 - frame / 4);
    if (at.d < 0.13 && k < 0.28) return steam ? rgb(0xe8c48a) : rgb(0xffcf3d);
    return steam ? rgb(0x86572f) : rgb(0x555b67);
  });
}

// ---------- the images of the three sheets ----------

const four = [0, 1, 2, 3], eight = [0, 1, 2, 3, 4, 5, 6, 7];
const masks = Array.from({ length: 16 }, (_, m) => m);
const same = (label: string, c: Raster): Image => ({ label, cells: four.map(() => c) });

export const pathImages = (): Image[] => [
  ...ROADS.flatMap((k) => masks.map((m) => same(`path_${k}_${m}`, roadCell(k, m)))),
  ...ROADS.map((k) => same(`path_${k}_fill`, roadFill(k))),
  { label: "path_pavement", cells: eight.map(pavementCell) },
];

export const railImages = (): Image[] => [
  ...RAILS.flatMap((k) => masks.map((m) => same(`path_${k}_${m}`, railCell(k, m)))),
  { label: "rail_crossing", cells: four.map((col) => crossingCell(col % 2)) },
];

/** `<belt|strap>_<turn>_<frame>`: the columns are the side it goes out by. */
export const beltImages = (): Image[] =>
  BELTS.flatMap((k) => TURNS.flatMap((t) => four.map((f) => ({ label: `${k}_${t}_${f}`, cells: four.map((exit) => beltCell(k, t, exit, f)) }))));
