/**
 * The pieces of the relief: the rail ramps (1 level over 2 tiles, a low half
 * then a high half, on a ballast bank), the sides of the land that was cut or
 * filled, and the step of a path from one block to the next. Pure.
 *
 * Sheet px like the ground: a tile is 128 x 64, a level 26. The columns of an
 * image are NE NW SW SE: the way UP of a ramp; for a side or a step, the side
 * of the UPPER tile where the land goes down.
 */
import { Raster } from "../../raster/raster.ts";
import { type Land, LANDS, rgb, type Rgb, TONES } from "./ground.ts";
import { linesOf } from "./lines.ts";
import { BELTS, type Image, LOOKS, type Rail, RAILS, ROADS, track } from "./track.ts";

/** Sheet px of one level. */
export const LEVEL = 26;
/** A rail climbs one level over this many tiles. */
export const RAMP_TILES = 2;
/** Degrees of the only slope there is: what a car leans on a ramp. */
export const RAMP_DEG = (Math.atan(LEVEL / RAMP_TILES / 90.5) * 180) / Math.PI;

/** The ramp stands on its lower land: the front vertex of the tile, 104 px down. */
export const RAMP_CELL = { w: 144, h: 112, anchor: [72, 104] as [number, number] };
/** A side hangs under the upper tile, whose front vertex is 72 px down. */
export const SIDE_CELL = { w: 144, h: 104, anchor: [72, 72] as [number, number] };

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
    // the near side of the bank: s along the line, n = 0.23 the edge of the ballast on top
    const q = along ? -a : a, s = (0.23 + q - SPREAD * c0 + SPREAD * b + 32 * SPREAD * q) / (1 + SPREAD * slope + 64 * SPREAD);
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

/** A side on `dir`: a face under the SW or SE edge, a lip on the NE or NW one. */
export function sideCell(dir: number, face: Face, lip: Lip): Raster {
  return fill(SIDE_CELL, (x, y) => {
    const a = (x - 72) / 64;
    if (dir >= 2) {
      const s = dir === 2 ? -a : a, d = y - 72 + 32 * s;
      if (s < -E || s > 1 + E || d < 0 || d > LEVEL) return undefined;
      const colour = face(s, d);
      return colour && shade(colour, dir === 2 ? 0.86 : 1);
    }
    const b = (72 - y) / 32, u = (a + b) / 2, v = (b - a) / 2;
    if (!inside(u) || !inside(v)) return undefined;
    return dir === 0 ? lip(v, 1 - u) : lip(u, 1 - v);
  });
}

/** The wall of a cutting: the land's own cover hanging over layered ground. */
function cutFace(land: Land): Face {
  const [top, dark, light] = TONES[land];
  const soil = land === "stone" ? rgb(0x8b8f99) : land === "sand" ? rgb(0xcfa86a) : rgb(0x95694a);
  return (s, d) => {
    const fringe = 3 + Math.round(noise(Math.floor(s * 11), 3) * 4);
    if (d < fringe) return d < 2 ? light : top;
    if (d < fringe + 2) return dark;
    if (d > LEVEL - 2) return shade(soil, 0.6);
    const stone = noise(Math.floor(s * 9 + Math.floor(d / 7) * 0.5), Math.floor(d / 7));
    if (stone > 0.8 && d % 7 > 1) return rgb(0xaaa59c);
    return shade(soil, Math.floor((d + 2 * Math.sin(s * 9)) / 7) % 2 ? 0.86 : 1);
  };
}

const lipOf = (bright: Rgb, edge: Rgb): Lip => (_s, inset) => inset < 0.025 ? edge : inset < 0.07 ? bright : undefined;

/** The bank of a fill: a neat facing of dry stones under a gravel edge. */
const bankFace: Face = (s, d) => {
  if (d < 3) return rgb(0xd8cbac);
  if (d < 5) return rgb(0x7d6a4c);
  if (d > LEVEL - 2) return rgb(0x6b6052);
  const row = Math.floor((d - 5) / 7), x = s * 5 + (row % 2) * 0.5;
  if (x - Math.floor(x) < 0.09 || (d - 5) % 7 < 1) return rgb(0x8a7d69);
  return shade(rgb(0xb4a68c), 0.93 + 0.12 * noise(Math.floor(x), row));
};

/** The riser of a step: its nosing and its body, as wide as the path. */
interface Step {
  half: number;
  nose: Rgb;
  body: (s: number, d: number) => Rgb;
}

/** Courses of blocks, every other one shifted. */
const courses = (tone: number, joint: number, n: number): Step["body"] => (s, d) => {
  const row = d > LEVEL / 2 ? 1 : 0, x = s * n + row * 0.5;
  if (x - Math.floor(x) < 0.1 || Math.abs(d - LEVEL / 2) < 1) return rgb(joint);
  return shade(rgb(tone), noise(Math.floor(x), row) > 0.5 ? 1.07 : 0.94);
};

const STEPS: Record<(typeof ROADS)[number] | (typeof BELTS)[number], Step> = {
  earth: { half: LOOKS.earth.half, nose: rgb(0xc9a374), body: (s, d) => d < 9 ? shade(rgb(0x8e5630), d < 5 ? 1.15 : 0.9) : shade(rgb(0xa87f55), noise(Math.floor(s * 20), Math.floor(d / 4)) > 0.85 ? 0.85 : 1) },
  planks: { half: LOOKS.planks.half, nose: rgb(0xd9a466), body: (s, d) => d % 10 < 2 ? rgb(0x6d4426) : Math.abs(s - 0.3) < 0.015 || Math.abs(s - 0.7) < 0.015 ? rgb(0x5a3a22) : rgb(0xa9713f) },
  gravel: { half: LOOKS.gravel.half, nose: rgb(0xd9d0bb), body: courses(0xaca28b, 0x7f7660, 8) },
  stone: { half: LOOKS.stone.half, nose: rgb(0xd3d5da), body: courses(0x999da7, 0x63666f, 5) },
  flagstone: { half: LOOKS.flagstone.half, nose: rgb(0xf3ead3), body: courses(0xd2c19b, 0x9c8a68, 3.5) },
  asphalt: { half: LOOKS.asphalt.half, nose: rgb(0xe2e4e9), body: (s, d) => d < 8 ? (Math.floor(s * 8) % 2 ? rgb(0xc9ccd2) : rgb(0xf2c84a)) : rgb(0x6c6f78) },
  belt: { half: 0.27, nose: rgb(0xd4dbe6), body: (s, d) => d % 9 < 2 ? rgb(0x555b67) : Math.abs(s - 0.5) < 0.04 ? rgb(0xffcf3d) : rgb(0x8c95a5) },
  strap: { half: 0.27, nose: rgb(0xe8c48a), body: (_s, d) => d % 9 < 2 ? rgb(0x5d3c20) : rgb(0xa77440) },
};

function stepFace({ half, nose, body }: Step): Face {
  return (s, d) => {
    const off = Math.abs(s - 0.5);
    if (off > half) return undefined;
    if (off > half - 0.025 || d > LEVEL - 2) return rgb(0x4a3b33);
    return d < 3 ? nose : d < 5 ? shade(nose, 0.6) : body(s, d);
  };
}

const stepLip = ({ half, nose }: Step): Lip => (s, inset) => Math.abs(s - 0.5) > half || inset > 0.1 ? undefined : inset < 0.03 ? rgb(0x4a3b33) : nose;

const sides = (label: string, face: Face, lip: Lip): Image => ({ label, cells: [0, 1, 2, 3].map((dir) => sideCell(dir, face, lip)) });

/** `ground_cut_<land>`, `ground_fill` and `path_<kind>_step`. */
export const sideImages = (): Image[] => [
  ...LANDS.map((land) => sides(`ground_cut_${land}`, cutFace(land), lipOf(TONES[land][2], TONES[land][1]))),
  sides("ground_fill", bankFace, lipOf(rgb(0xd8cbac), rgb(0x7d6a4c))),
  ...[...ROADS, ...BELTS].map((kind) => sides(`path_${kind}_step`, stepFace(STEPS[kind]), stepLip(STEPS[kind]))),
];
