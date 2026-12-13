/**
 * Preview terrain for the city simulator: a square height map made of value
 * noise, lakes (blocked tiles under the water line) and scattered rocks
 * (blocked tiles). Pure and seeded: the same params give the same terrain.
 */

export interface TerrainParams {
  seed: number;
  /** Width and height in tiles. */
  size: number;
  /** Highest level. The pathfinder refuses steps of more than 2 levels. */
  relief: number;
  /** Size of the hills, in tiles. */
  scale: number;
  /** Part of the land under water (blocked), 0..0.6. */
  water: number;
  /** Chance of a rock (blocked tile) on each tile, 0..0.2. */
  rocks: number;
  /** Tiles covered by one building (the game grows a real building there). */
  buildSize: number;
}

export const DEFAULT_TERRAIN: TerrainParams = {
  seed: 1,
  size: 260,
  relief: 24,
  scale: 48,
  water: 0.12,
  rocks: 0.01,
  buildSize: 14,
};

/** Ranges for the UI and for clamping stored values. */
export const TERRAIN_RANGES: Record<keyof TerrainParams, { min: number; max: number; step: number }> = {
  seed: { min: 0, max: 2 ** 31 - 1, step: 1 },
  size: { min: 60, max: 400, step: 10 },
  relief: { min: 0, max: 120, step: 1 },
  scale: { min: 8, max: 200, step: 1 },
  water: { min: 0, max: 0.6, step: 0.01 },
  rocks: { min: 0, max: 0.2, step: 0.01 },
  buildSize: { min: 1, max: 80, step: 1 },
};

export interface Terrain {
  size: number;
  /** Level of each tile (index y * size + x). */
  lvl: Float32Array;
  /** 1 = blocked (water or rock). */
  block: Uint8Array;
  /** 1 = water (also blocked), for the colours only. */
  water: Uint8Array;
  /** Per-tile random 0..1, the game's tile.rFlore. */
  rFlore: Float32Array;
}

/** Integer hash of (x, y, seed) to 0..1. */
export function hash01(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t: number) => t * t * (3 - 2 * t);

function valueNoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const tx = smooth(x - x0), ty = smooth(y - y0);
  const a = hash01(x0, y0, seed), b = hash01(x0 + 1, y0, seed);
  const c = hash01(x0, y0 + 1, seed), d = hash01(x0 + 1, y0 + 1, seed);
  return (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
}

/** Fractal noise 0..1 (4 octaves). */
function fbm(x: number, y: number, seed: number): number {
  let sum = 0, amp = 1, norm = 0, freq = 1;
  for (let o = 0; o < 4; o++) {
    sum += valueNoise(x * freq, y * freq, seed + o * 1013) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

export function makeTerrain(p: TerrainParams): Terrain {
  const n = p.size * p.size;
  const height = new Float32Array(n);
  for (let y = 0; y < p.size; y++) {
    for (let x = 0; x < p.size; x++) height[y * p.size + x] = fbm(x / p.scale, y / p.scale, p.seed);
  }
  // Water line: the `water` quantile of the heights.
  const sorted = Float32Array.from(height).sort();
  const waterLine = p.water > 0 ? sorted[Math.min(n - 1, Math.floor(n * p.water))] : -1;
  const lo = sorted[0], hi = sorted[n - 1];
  const span = Math.max(1e-6, hi - Math.max(lo, waterLine));

  const lvl = new Float32Array(n);
  const block = new Uint8Array(n);
  const water = new Uint8Array(n);
  const rFlore = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i % p.size, y = (i / p.size) | 0;
    const hgt = height[i];
    if (hgt < waterLine) {
      water[i] = 1;
      block[i] = 1;
      lvl[i] = 0;
    } else {
      lvl[i] = Math.round(((hgt - Math.max(lo, waterLine)) / span) * p.relief);
      if (hash01(x, y, p.seed ^ 0x5bd1e995) < p.rocks) block[i] = 1;
    }
    rFlore[i] = hash01(x, y, p.seed ^ 0x27d4eb2d);
  }
  return { size: p.size, lvl, block, water, rFlore };
}
