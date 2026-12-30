/** The noise step of the terrain generator (generate.ts): the raw fields on a grid. Pure. */
import { type NoiseKey, type NoiseLayer } from "../types.ts";
import { shaper } from "../lands/shape.ts";
import { aside } from "../lands/nature.ts";
import { climateAt } from "./climate.ts";
import type { CompiledMap } from "./compile.ts";

/** One noise layer at world (x, y): FactoryTileRawGenerator._factalNoise + the big noise + the fold. */
export function noiseAt(
  cm: CompiledMap,
  layer: NoiseLayer,
  x: number,
  y: number,
): number {
  const w = cm.conf.world;
  if (w.zoom !== 1 || w.grain > 0) {
    // FactoryGenerator._zoom_and_grain
    x = w.zoom * x;
    y = w.zoom * y;
    const g = w.grain;
    if (g > 0) {
      x -= x > 0 ? (x % g - g / 2) : (x % g + g / 2);
      y -= y > 0 ? (y % g - g / 2) : (y % g + g / 2);
    }
  }
  const F = w.frequencyScale;
  const f0 = w.noiseBase;
  const simplex = cm.simplex;
  const noise = (nx: number, ny: number) =>
    (simplex.noise2D(f0 * nx, f0 * ny) + 1) / 2;

  // No octave: a flat layer, 0.5 (byte 128), before the big noise and the fold.
  let lvl = 0.5;
  if (layer.octaves.length) {
    const sum = layer.octaves.reduce((acc, v) => acc + v.a, 0);
    lvl = 0;
    for (const o of layer.octaves) {
      const f = F * o.f;
      lvl += noise(f * x + o.t, f * y + o.t) * o.a;
    }
    lvl /= sum;
  }
  if (layer.big) {
    const fBig = F * 1 / layer.big.period;
    const t = layer.big.t;
    lvl = lvl + (noise(fBig * x + t, fBig * y + t) * 2 - 1) * layer.big.a;
  }
  if (layer.fold === "abs") {
    lvl = (lvl - .5) * 2;
    lvl = lvl > 0 ? lvl : -lvl;
  } else if (layer.fold === "up") {
    if (lvl < 0.5) lvl = 1 - lvl;
  }
  return lvl;
}

/** Samples (i, j) at world (x0 + i * step, y0 + j * step), index j * w + i. */
export interface Grid {
  x0: number;
  y0: number;
  w: number;
  h: number;
  step: number;
}

type RawKey =
  | "rLvl"
  | "rLvl2"
  | "rPeak"
  | "rErosion"
  | "rTemp"
  | "rHydro"
  | "rFlore"
  | "rDensity"
  | "rBuildTile";

const RAW_OF: [RawKey, NoiseKey][] = [
  ["rLvl", "lvl"],
  ["rLvl2", "lvl2"],
  ["rPeak", "peak"],
  ["rErosion", "erosion"],
  ["rTemp", "temperature"],
  ["rHydro", "hydro"],
  ["rFlore", "flore"],
  ["rDensity", "density"],
  ["rBuildTile", "buildTile"],
];

/** The noise step on a grid (float64, like the game's numbers). */
export interface NoiseGrid extends Grid {
  raw: Record<RawKey, Float64Array>;
  fLvl: Float64Array;
  fTemp: Float64Array;
  fHydro: Float64Array;
  fDensity: Float64Array;
}

/** A slow noise in [-1, 1] around world (x, y); `size` is its wavelength in tiles, `salt` makes another noise. */
export function slow(cm: CompiledMap, x: number, y: number, size: number, salt: number): number {
  return cm.simplex.noise2D(x / size + salt, y / size + salt * 0.7);
}

/** Where the peak and erosion noises are read: pushed sideways by a slow noise, so the river meanders (riverWarp 0: nowhere moved). */
function warped(cm: CompiledMap, x: number, y: number): [number, number] {
  const pk = cm.conf.relief.peak;
  if (!(pk.riverWarp > 0)) return [x, y];
  const a = pk.riverWarp, s = pk.riverWarpSize;
  // two octaves: the long bends, and smaller irregular ones
  const dx = a * slow(cm, x, y, s, 31.1) + a * 0.35 * slow(cm, x, y, s / 3, 47.3);
  const dy = a * slow(cm, x, y, s, 83.9) + a * 0.35 * slow(cm, x, y, s / 3, 12.7);
  return [x + dx, y + dy];
}

/** How much wider (>1) or narrower (<1) the river is at (x, y): slow width changes and rough banks. 1 when both are 0. */
export const FORD_SALT = 8.2; // moves the fords along the river (this one keeps the start camp on open water)
export function riverScale(cm: CompiledMap, x: number, y: number): number {
  const pk = cm.conf.relief.peak;
  if (!(pk.riverWidth > 0) && !(pk.riverBank > 0)) return 1;
  const w = 1 + pk.riverWidth * slow(cm, x, y, 70, 5.5);
  const b = 1 + pk.riverBank * (0.7 * slow(cm, x, y, 9, 9.1) + 0.3 * slow(cm, x, y, 4, 2.3));
  return Math.max(0.25, w * b);
}

/** A number from a seed, never 0. */
const seedNumber = (seed: string): number => [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) | 0, 17) || 1;

export function noiseGrid(cm: CompiledMap, g: Grid): NoiseGrid {
  const n = g.w * g.h;
  const raw = Object.fromEntries(
    RAW_OF.map(([k]) => [k, new Float64Array(n)]),
  ) as NoiseGrid["raw"];
  const fLvl = new Float64Array(n),
    fTemp = new Float64Array(n),
    fHydro = new Float64Array(n),
    fDensity = new Float64Array(n);
  const layers = cm.conf.noise.layers;
  const shape = cm.conf.world.shape && shaper(cm.conf.world.shape, cm.conf.world.seed);
  const bends = cm.conf.world.shape?.natural ? seedNumber(cm.conf.world.seed) : 0;
  const climate = cm.conf.biomes.climate?.patch ? cm.conf.biomes.climate : null;
  const salt = climate ? seedNumber(cm.conf.world.seed) : 0;
  const pk = cm.conf.relief.peak;
  for (let j = 0; j < g.h; j++) {
    const y = g.y0 + j * g.step;
    for (let i = 0; i < g.w; i++) {
      const x = g.x0 + i * g.step;
      const k = j * g.w + i;
      // a natural land reads every place a little aside
      const [ax, ay] = bends ? aside(x, y, bends) : [x, y];
      for (const [field, key] of RAW_OF) {
        // only the river's noises are moved by the meander
        if (field === "rPeak" || field === "rErosion") {
          const [wx, wy] = warped(cm, ax, ay);
          raw[field][k] = noiseAt(cm, layers[key], wx, wy);
        } else raw[field][k] = noiseAt(cm, layers[key], ax, ay);
      }
      if (shape) [raw.rLvl[k], raw.rPeak[k]] = shape(ax, ay, raw.rLvl[k], raw.rPeak[k]);
      // getFunc*: byte of the raw value (the game computes the raw value again: same number).
      fHydro[k] = raw.rHydro[k] * 256 & 0xFF;
      fTemp[k] = raw.rTemp[k] * 256 & 0xFF;
      fLvl[k] = raw.rLvl[k] * 256 & 0xFF;
      fDensity[k] = raw.rDensity[k] * 255 & 0xFF;
      if (climate) {
        const near = (1 - raw.rErosion[k]) * raw.rPeak[k] / (pk.riverPeak * 8);
        const bank = raw.rErosion[k] > pk.riverErosion && near < 1 ? 1 - near : 0;
        [fTemp[k], fHydro[k]] = climateAt(climate, x, y, salt, fTemp[k], fHydro[k], fLvl[k] - cm.conf.world.waterLvl, bank);
      }
    }
  }
  return { ...g, raw, fLvl, fTemp, fHydro, fDensity };
}
