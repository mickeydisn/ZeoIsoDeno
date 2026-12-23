/**
 * The pieces of the relief: the rail ramps (1 level over 2 tiles, a low half
 * then a high half, on a ballast bank), the sides of the land that was cut or
 * filled, and the stairs of a path from one block to the next (one level or two),
 * in the path's own material and with its two side lines running on. Pure.
 *
 * Sheet px like the ground: a tile is 128 x 64, a level 26. The columns of an
 * image are NE NW SW SE: the way UP of a ramp; for a side or a step, the side
 * of the UPPER tile where the land goes down.
 */
import { Raster } from "../../raster/raster.ts";
import { type Land, LANDS, rgb, type Rgb, TONES } from "./ground.ts";
import { linesOf } from "./lines.ts";
import { BELTS, type Belt, type Image, LOOKS, type Rail, RAILS, type Road, ROADS, ROAD_HALF, RIM, BED, track } from "./track.ts";

/** Sheet px of one level. */
export const LEVEL = 26;
/** A rail climbs one level over this many tiles. */
export const RAMP_TILES = 2;
/** Degrees of the only slope there is: what a car leans on a ramp. */
export const RAMP_DEG = (Math.atan(LEVEL / RAMP_TILES / 90.5) * 180) / Math.PI;

/** The ramp stands on its lower land: the front vertex of the tile, 104 px down. */
export const RAMP_CELL = { w: 144, h: 112, anchor: [72, 104] as [number, number] };
/** A side hangs under the upper tile, whose front vertex is 72 px down; two levels at most. */
export const SIDE_CELL = { w: 144, h: 128, anchor: [72, 72] as [number, number] };

const E = 0.009;
const inside = (v: number): boolean => v >= -E && v <= 1 + E;
const noise = (a: number, b: number): number => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const shade = (c: Rgb, k: number): Rgb => [Math.min(255, c[0] * k) | 0, Math.min(255, c[1] * k) | 0, Math.min(255, c[2] * k) | 0];

function fill(size: { w: number; h: number }, paint: (x: number, y: number) => Rgb | undefined): Raster {
  const out = new Raster(size.w, size.h);
  for (let y = 0; y < size.h; y++) {
    for (let x = 0; x < size.w; x++) {
      const colour = paint(x + 0.5, y + 0.5);
      if (colour) out.data.set([...colour, 255], (y * size.w + x) * 4);
    }
  }
  return out;
}

/** Where the side of the bank starts, just inside the edge of the ballast. */
const BANK = BED - 0.04;
/** How far the foot of the bank spreads beyond the ballast, per px of its height. */
const SPREAD = 0.09 / LEVEL;

/** One half of a ramp; `up`: 0 NE, 1 NW, 2 SW, 3 SE; `half`: 0 the low one, 1 the high one. */
export function rampCell(kind: Rail, half: 0 | 1, up: number): Raster {
  const rise = LEVEL / RAMP_TILES, from = half * rise, along = up % 2, back = up >= 2;
  // the height of the rail at (u, v): c0 + slope * the coordinate along the line
  const c0 = back ? from + rise : from, slope = back ? -rise : rise, lines = linesOf(along ? 10 : 5);
  const front = RAMP_CELL.anchor[1];
  return fill(RAMP_CELL, (x, y) => {
    const a = (x - 72) / 64, b = front - y, cu = along ? 0 : slope, cv = along ? slope : 0;
    const u = (b - c0 + (32 + cv) * a) / (64 + cu + cv), v = u - a;
    if (inside(u) && inside(v)) {
      const on = track(kind, lines, u, v);
      if (on) return on;
    }
    // the near side of the bank: s along the line, n = BANK the edge of the ballast on top
    const q = along ? -a : a, s = (BANK + q - SPREAD * c0 + SPREAD * b + 32 * SPREAD * q) / (1 + SPREAD * slope + 64 * SPREAD);
    const n = s - q, z = b - 32 * (s + n), high = c0 + slope * s;
    if (!inside(s) || z < 0 || z > high) return undefined;
    const base = rgb(along ? 0x7f7465 : 0x9a8e7a);
    if (z < 2) return shade(base, 0.72);
    if (high - z < 2) return shade(base, 1.14);
    const k = noise(Math.floor(s * 18), Math.floor(z / 4));
    return shade(base, k > 0.75 ? 0.86 : k < 0.18 ? 1.1 : 1);
  });
}

/** `path_<rail|erail>_ramp_<low|high>`. */
export const rampImages = (): Image[] =>
  RAILS.flatMap((kind) => ([0, 1] as const).map((half) => ({ label: `path_${kind}_ramp_${half ? "high" : "low"}`, cells: [0, 1, 2, 3].map((up) => rampCell(kind, half, up)) })));

// ---------- the sides ----------

/** `s` along the edge 0 to 1, `d` px below it: the colour of a face. */
type Face = (s: number, d: number) => Rgb | undefined;
/** `s` along the edge, `inset` tiles inside it: the line drawn on a top whose face is turned away. */
type Lip = (s: number, inset: number) => Rgb | undefined;

/** A side on `dir`: a face under the SW or SE edge, a lip on the NE or NW one; `levels` it goes down. */
export function sideCell(dir: number, face: Face, lip: Lip, levels = 1): Raster {
  return fill(SIDE_CELL, (x, y) => {
    const a = (x - 72) / 64;
    if (dir >= 2) {
      const s = dir === 2 ? -a : a, d = y - 72 + 32 * s;
      if (s < -E || s > 1 + E || d < 0 || d > levels * LEVEL) return undefined;
      const colour = face(s, d);
      return colour && shade(colour, dir === 2 ? 0.86 : 1);
    }
    const b = (72 - y) / 32, u = (a + b) / 2, v = (b - a) / 2;
    if (!inside(u) || !inside(v)) return undefined;
    return dir === 0 ? lip(v, 1 - u) : lip(u, 1 - v);
  });
}

/** The wall of a cutting: the land's own cover hanging over layered ground. */
function cutFace(land: Land, pebbles = true): Face {
  const [top, dark, light] = TONES[land];
  const soil = land === "stone" ? rgb(0x8b8f99) : land === "sand" ? rgb(0xcfa86a) : rgb(0x95694a);
  return (s, d) => {
    const fringe = 3 + Math.round(noise(Math.floor(s * 11), 3) * 4);
    // grass: the bank is a green shoulder like the natural steps, a thin brown lip at its foot
    if (land === "grass") {
      if (d < 2) return light;
      if (d > LEVEL - 5 + noise(Math.floor(s * 13), 5) * 2) return d > LEVEL - 2 ? shade(soil, 0.7) : soil;
      return shade(d < fringe ? top : dark, noise(Math.floor(s * 14), Math.floor(d / 6)) > 0.8 ? 1.07 : d < fringe ? 1 : 1.08);
    }
    if (d < fringe) return d < 2 ? light : top;
    if (d < fringe + 2) return dark;
    if (d > LEVEL - 2) return shade(soil, 0.6);
    const stone = noise(Math.floor(s * 9 + Math.floor(d / 7) * 0.5), Math.floor(d / 7));
    if (pebbles && stone > 0.8 && d % 7 > 1) return rgb(0xaaa59c);
    return shade(soil, Math.floor((d + 2 * Math.sin(s * 9)) / 7) % 2 ? 0.86 : 1);
  };
}

const lipOf = (bright: Rgb, edge: Rgb): Lip => (_s, inset) => inset < 0.025 ? edge : inset < 0.07 ? bright : undefined;

// ---------- the stairs of a path ----------

/** How a kind builds its stairs: so many for a level, the flat of a stair and the height under its edge. */
interface Stairs {
  half: number;
  count: number;
  nose: Rgb;
  tread: (s: number, k: number) => Rgb;
  riser: (s: number, k: number) => Rgb;
}

/** Blocks or boards `n` to the tile, shifted from a stair to the next. */
const blocks = (tone: number, joint: number, n: number): Stairs["tread"] => (s, k) => {
  const x = s * n + (k % 2) * 0.5;
  if (x - Math.floor(x) < 0.1) return rgb(joint);
  return shade(rgb(tone), noise(Math.floor(x), k) > 0.5 ? 1.05 : 0.95);
};
const plain = (tone: number): Stairs["tread"] => () => rgb(tone);
const grit = (tone: number, dark: number): Stairs["tread"] => (s, k) => noise(Math.floor(s * 26), k) > 0.82 ? rgb(dark) : rgb(tone);

const STAIRS: Record<Road | Belt, Stairs> = {
  // earth held by a log at each stair
  earth: { half: ROAD_HALF, count: 2, nose: rgb(0xb98a5a), tread: grit(0xc29a6a, 0xb0865a), riser: blocks(0x8a5e39, 0x6b472b, 2) },
  planks: { half: ROAD_HALF, count: 3, nose: rgb(0xdcaa6c), tread: blocks(0xc28b50, 0x7d5130, 3), riser: plain(0x8a5a33) },
  gravel: { half: ROAD_HALF, count: 2, nose: rgb(0xdfd6c0), tread: grit(0xc4baa3, 0xa2967c), riser: blocks(0x93866a, 0x766c58, 3) },
  stone: { half: ROAD_HALF, count: 3, nose: rgb(0xd3d5da), tread: blocks(0xb0b3bb, 0x8b8f99, 4), riser: blocks(0x848893, 0x6c6f78, 5) },
  flagstone: { half: ROAD_HALF, count: 3, nose: rgb(0xf6eedb), tread: blocks(0xe2d5b5, 0xb7a582, 3), riser: blocks(0xb09c74, 0x8d7a58, 4) },
  asphalt: { half: ROAD_HALF, count: 3, nose: rgb(0xdfe2e8), tread: grit(0x7b7f89, 0x6b6f79), riser: plain(0x4b4f57) },
  belt: { half: 0.27, count: 3, nose: rgb(0xd4dbe6), tread: plain(0x8c95a5), riser: plain(0x555b67) },
  strap: { half: 0.27, count: 3, nose: rgb(0xe8c48a), tread: plain(0xa77440), riser: plain(0x6d4a28) },
};

/** The side line of a kind, carried down the stairs without a break. */
const rimOf = (kind: Road | Belt): Rgb => kind === "belt" || kind === "strap" ? rgb(0x3b4049) : LOOKS[kind].rim;

/**
 * The flight seen from below: under each edge a nosing and a riser, then the flat of the next stair; the last
 * riser stands on the lower path, so nothing outlines the two tiles. `full`: a wide street, edge to edge.
 */
function stairFace(kind: Road | Belt, levels: number, full: boolean): Face {
  const { half, count, nose, tread, riser } = STAIRS[kind];
  const stairs = count * levels, period = (levels * LEVEL) / (stairs - 0.45), rise = period * 0.55;
  return (s, d) => {
    const off = Math.abs(s - 0.5);
    if (off > (full ? 0.5 + E : half)) return undefined;
    if (!full && off > half - RIM) return rimOf(kind);
    const k = Math.floor(d / period), in_ = d - k * period;
    if (in_ < 1.6) return nose;
    return in_ < rise ? riser(s, k) : tread(s, k);
  };
}

/** The flight seen from above, its risers turned away: the edges of the stairs, on the upper tile. */
function stairLip(kind: Road | Belt, levels: number, full: boolean): Lip {
  const { half, nose, riser } = STAIRS[kind];
  return (s, inset) => {
    if (Math.abs(s - 0.5) > (full ? 0.5 + E : half - RIM)) return undefined;
    for (let k = 0; k <= levels; k++) {
      const at = inset - k * 0.13;
      if (at >= 0 && at < 0.035) return riser(s, k);
      if (at >= 0.035 && at < 0.065) return nose;
    }
    return undefined;
  };
}

/** `path_<kind>_step` (one level), `_step2` (two) and, for the roads, `..._fill` for a wide street. */
const stairImages = (): Image[] =>
  [...ROADS, ...BELTS].flatMap((kind) =>
    [1, 2].flatMap((levels) =>
      (kind === "belt" || kind === "strap" ? [false] : [false, true]).map((full) =>
        sides(`path_${kind}_step${levels > 1 ? levels : ""}${full ? "_fill" : ""}`, stairFace(kind, levels, full), stairLip(kind, levels, full), levels)
      )
    )
  );

const sides = (label: string, face: Face, lip: Lip, levels = 1): Image => ({ label, cells: [0, 1, 2, 3].map((dir) => sideCell(dir, face, lip, levels)) });

/** `ground_cut_<land>`, `ground_fill` (the bank of earth and grass under a raised tile) and the stairs of the paths. */
export const sideImages = (): Image[] => [
  ...LANDS.map((land) => sides(`ground_cut_${land}`, cutFace(land), lipOf(TONES[land][2], TONES[land][1]))),
  sides("ground_fill", cutFace("grass", false), lipOf(TONES.grass[2], TONES.grass[1])),
  ...stairImages(),
];
