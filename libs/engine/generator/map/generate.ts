/**
 * The game's terrain generator, driven by a MapConf (the game runs on it
 * through @iso-engine/map/source.ts). It keeps the formulas, order
 * and float operations of the game's former generator (FactoryTileRawGenerator,
 * FactoryTileGenerator, FactoryBiomes, the old chunk class, removed in Phase 9):
 *
 *   noise    FactoryTileRawGenerator: rLvl rLvl2 rPeak rErosion rFlore rBuildTile, fHydro fTemp fLvl fDensity
 *   relief   FactoryTileGenerator.genTilePeak, genLvl, genLvlScale (its bands as one curve of points per type)
 *   biomes   FactoryTileGenerator.genRawBiome, genColor
 *   items    FactoryTileGenerator.genItems (conditions of FactoryBiomes)
 *   smooth   old chunk class: each chunk with its border, 8-neighbour average in place
 *
 * With the default config the result is the game's old tiles (iso-game/map/tests, golden_tiles.json).
 * Pure: runs in the web worker, the server and the tests.
 */
import { SimplexNoise } from "../../core/simplexNoise.ts";
import { hslToRgb, rgbToHsl } from "../../core/color.ts";
import {
  type CurvePoint,
  type FieldKey,
  type MapConf,
  type MapRegion,
  type MapRegionRequest,
  type NoiseKey,
  type NoiseLayer,
  sortedPoints,
  type SpecialBiome,
} from "./types.ts";

import { shaper } from "./shape.ts";
import { aside } from "./nature.ts";
import { climateAt } from "./climate.ts";
import { type CompiledDeposits, compileDeposits, depositAmount, depositAt } from "./deposits.ts";

type ColorFn = (lvl: number, flore: number) => [number, number, number];

/** A config ready to generate: simplex, compiled colours, scales and item rules. */
export interface CompiledMap {
  conf: MapConf;
  simplex: SimplexNoise;
  /** Biome index by id. */
  biomeIndex: Map<string, number>;
  colors: ColorFn[];
  /** Per biome: the curve of its relief type. */
  scales: ReliefCurve[];
  /** temp * 8 + hydro -> biome index. */
  matrix: Uint8Array;
  special: Record<SpecialBiome, number>;
  /** Per biome: item indexes, last added first (FactoryBiomes unshifts). */
  itemsByBiome: number[][];
  /** The patches of ore, if the map has some. */
  deposits: CompiledDeposits | null;
  /** Per item: it grows at the water's edge (`banks.keep`). */
  edgeItem: boolean[];
}

/**
 * A relief curve ready to evaluate: for each level byte 0..255, its pinned
 * level (NaN = none) and the line it is read on (through two points).
 */
export interface ReliefCurve {
  pin: Float64Array;
  x0: Float64Array;
  y0: Float64Array;
  x1: Float64Array;
  y1: Float64Array;
}

/**
 * The line of a byte: from the last point at or before it to the next point
 * (the first two points before the curve, the last two after it). Points at
 * one byte make a step: the left side ends on the first, the right side
 * starts from the last. This is genLvlScale's band choice.
 */
export function compileCurve(points: readonly CurvePoint[]): ReliefCurve {
  const pts = sortedPoints(points);
  const c: ReliefCurve = {
    pin: new Float64Array(256).fill(NaN),
    x0: new Float64Array(256),
    y0: new Float64Array(256),
    x1: new Float64Array(256),
    y1: new Float64Array(256),
  };
  for (let b = 0; b < 256; b++) {
    let i = -1;
    for (let k = 0; k < pts.length; k++) if (pts[k].byte <= b) i = k;
    // Before the first point: the first line. After the last: the last line.
    let lo = Math.max(i, 0), hi = lo + 1;
    if (hi >= pts.length) {
      hi = pts.length - 1;
      lo = hi - 1;
      while (lo > 0 && pts[lo].byte === pts[hi].byte) lo--;
    } else {
      while (hi < pts.length - 1 && pts[hi].byte === pts[lo].byte) hi++;
    }
    const p0 = pts[Math.max(lo, 0)] ?? { byte: 0, lvl: 0 }, p1 = pts[hi] ?? p0;
    c.x0[b] = p0.byte, c.y0[b] = p0.lvl, c.x1[b] = p1.byte, c.y1[b] = p1.lvl;
    for (const p of pts) if (p.pin && p.byte === b) c.pin[b] = p.lvl;
  }
  return c;
}

/** The level of a tile: its byte picks the line (or the pin), its raw level (rLvl × 255) is read on it. */
export function curveLevel(c: ReliefCurve, byte: number, raw: number): number {
  const b = byte < 0 ? 0 : byte > 255 ? 255 : byte | 0;
  const pin = c.pin[b];
  if (pin === pin) return pin;
  const x0 = c.x0[b], x1 = c.x1[b], y0 = c.y0[b];
  if (x1 === x0) return y0;
  // scaleLinear of factoryTileGenerator.ts, same operations.
  return y0 + (c.y1[b] - y0) * ((raw - x0) / (x1 - x0));
}

export function compileMap(conf: MapConf): CompiledMap {
  const biomes = conf.biomes.biomes;
  const biomeIndex = new Map(biomes.map((b, i) => [b.id, i]));
  const colors = biomes.map((b) =>
    new Function(
      "lvl",
      "flore",
      `return [(${b.rgb[0]}) & 0xFF, (${b.rgb[1]}) & 0xFF, (${
        b.rgb[2]
      }) & 0xFF];`,
    ) as ColorFn
  );
  const typeNames = Object.keys(conf.relief.types);
  const curves = new Map(
    typeNames.map((t) => [t, compileCurve(conf.relief.types[t])]),
  );
  const scales = biomes.map((b) =>
    curves.get(b.lvlType) ?? curves.get(typeNames[0])!
  );
  const idx = (id: string) => biomeIndex.get(id) ?? 0;
  const matrix = new Uint8Array(64);
  for (let t = 0; t < 8; t++) {
    for (let h = 0; h < 8; h++) {
      matrix[t * 8 + h] = idx(conf.biomes.matrix[t][h]);
    }
  }
  const special = Object.fromEntries(
    Object.entries(conf.biomes.special).map(([k, id]) => [k, idx(id)]),
  ) as Record<SpecialBiome, number>;
  const itemsByBiome: number[][] = biomes.map(() => []);
  conf.items.items.forEach((it, i) => {
    for (const id of it.b) {
      const bi = biomeIndex.get(id);
      if (bi !== undefined) itemsByBiome[bi].unshift(i);
    }
  });
  return {
    conf,
    simplex: new SimplexNoise(conf.world.seed),
    biomeIndex,
    colors,
    scales,
    matrix,
    special,
    itemsByBiome,
    deposits: compileDeposits(conf.items, biomes.map((b) => b.id), conf.world.seed),
    edgeItem: conf.items.items.map((it) => (conf.items.banks?.keep ?? []).some((w) => it.key.includes(w))),
  };
}

// ---------- noise ----------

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
interface Grid {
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
function slow(cm: CompiledMap, x: number, y: number, size: number, salt: number): number {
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
const FORD_SALT = 8.2; // moves the fords along the river (this one keeps the start camp on open water)
function riverScale(cm: CompiledMap, x: number, y: number): number {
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

// ---------- tiles ----------

export interface TilesGrid {
  peakLocal: Float64Array;
  peakValue: Float64Array;
  /** Index in PEAK_TYPES. */
  peakType: Uint8Array;
  climate: Uint8Array;
  biome: Uint8Array;
  genLvl: Float64Array;
  genLvlWater: Float64Array;
  genLvl2: Float64Array;
  biomeRgb: Uint8Array;
  rgb: Uint8Array;
  item: Int16Array;
}

/** The biome of one tile, looked at alone; -1 in the water. */
function biomeOf(cm: CompiledMap, x: number, y: number): number {
  const bare = { ...cm, deposits: null };
  const one = tilesGrid(bare, noiseGrid(bare, { x0: x, y0: y, w: 1, h: 1, step: 1 }));
  const wet = one.peakType[0] === 1 || one.biome[0] === cm.special.ocean || one.biome[0] === cm.special.river;
  return wet ? -1 : one.biome[0];
}

/** The pieces of ore in the tile (x, y) of the world (0: none). */
export function oreAmountAt(cm: CompiledMap, x: number, y: number): number {
  const at = (a: number, b: number) => biomeOf(cm, a, b);
  return cm.deposits ? depositAmount(cm.deposits, x, y, at(x, y), at) : 0;
}

export function tilesGrid(cm: CompiledMap, ng: NoiseGrid): TilesGrid {
  const biomeAt = (x: number, y: number): number => biomeOf(cm, x, y);
  const n = ng.w * ng.h;
  const { world, relief, biomes } = cm.conf;
  const pk = relief.peak, cv = relief.curve;
  const waterLvl = world.waterLvl, mountLvl = world.mountLvl;
  const out: TilesGrid = {
    peakLocal: new Float64Array(n),
    peakValue: new Float64Array(n),
    peakType: new Uint8Array(n),
    climate: new Uint8Array(n),
    biome: new Uint8Array(n),
    genLvl: new Float64Array(n),
    genLvlWater: new Float64Array(n),
    genLvl2: new Float64Array(n),
    biomeRgb: new Uint8Array(n * 3),
    rgb: new Uint8Array(n * 3),
    item: new Int16Array(n).fill(-1),
  };
  const items = cm.conf.items.items, banks = cm.conf.items.banks;
  const c = new Uint8Array(4);

  // mixed biomes share the relief of the plain, or the ground would be spikes at their edges
  const oneRelief = cm.conf.biomes.climate?.patch ? cm.scales[cm.matrix[3 * 8 + 3]] : null;
  const own = new Set([cm.special.ocean, cm.special.mount, cm.special.beach, cm.special.mountEdge, cm.special.river]);
  for (let k = 0; k < n; k++) {
    const rLvl = ng.raw.rLvl[k], rLvl2 = ng.raw.rLvl2[k];
    const fLvl = ng.fLvl[k];

    // genTilePeak
    const eroLvl = ng.raw.rErosion[k];
    const peakLvl = ng.raw.rPeak[k];
    const peakLocal: number = (1 - eroLvl) * peakLvl;
    let peakType = 0, peakValue = 0;
    // world position of the tile, and this tile's river width (the setting, times the width changes)
    const wx = ng.x0 + (k % ng.w) * ng.step, wy = ng.y0 + Math.floor(k / ng.w) * ng.step;
    const riverPeak = pk.riverPeak * riverScale(cm, wx, wy);
    // a ford: a stretch of the river that is shallow gravel instead of water
    // a natural land has no ford at the level of the sea: it would be a dam of sand across the estuary
    const ford = pk.riverFord > 0 && !(cm.conf.world.shape?.natural && fLvl < waterLvl + 6) && slow(cm, wx, wy, 60, FORD_SALT) > 1 - 4.5 * pk.riverFord;
    let sand = false;
    if (peakLocal < riverPeak && eroLvl > pk.riverErosion) {
      const factor = 1 - peakLocal * (1 / riverPeak);
      if (ford) {
        // walkable: not a river tile, a little under the banks
        peakValue = -pk.riverBase;
        sand = true;
      } else {
        peakType = 1;
        peakValue = -(pk.riverDepth * factor + pk.riverBase);
      }
    } else if (pk.riverSand > 0 && eroLvl > pk.riverErosion && peakLocal < riverPeak * (1 + pk.riverSand) && slow(cm, wx, wy, 14, 3.7) > 0.15) {
      // a sand bar on the bank
      sand = true;
    } else if (peakLocal < pk.talusPeak && eroLvl < pk.talusErosion) {
      const factor = 1 - peakLocal * (1 / pk.talusPeak);
      peakType = 2;
      peakValue = pk.talusHeight * factor;
    } else if (peakLocal > pk.hillPeak) {
      let factor = (peakLocal - pk.hillPeak) * (1 / (1 - pk.hillPeak));
      factor = 1 - Math.pow(1 - factor, pk.hillPow);
      peakType = 3;
      peakValue = pk.hillHeight * factor + pk.hillBase;
    }
    out.peakLocal[k] = peakLocal;
    out.peakType[k] = peakType;
    out.peakValue[k] = peakValue;

    // genRawBiome
    const lvl = Math.floor(fLvl);
    const mod = 32;
    const fTemp = ng.fTemp[k], fHydro = ng.fHydro[k];
    const temp = (fTemp - fTemp % mod) / mod;
    const hydro = (fHydro - fHydro % mod) / mod;
    const climate = cm.matrix[temp * 8 + hydro];
    let biome = climate;
    if (lvl < waterLvl) biome = cm.special.ocean;
    else if (lvl > mountLvl) biome = cm.special.mount;
    else if (lvl >= waterLvl && lvl < waterLvl + biomes.beachBand) {
      biome = cm.special.beach;
    } else if (lvl == mountLvl) biome = cm.special.mountEdge;
    else if (peakValue < 0 && !sand) biome = cm.special.river;
    else if (sand) biome = cm.special.beach;
    out.climate[k] = climate;
    out.biome[k] = biome;

    // genLvl
    {
      const rawLvl = rLvl * 256;
      const rawLvlMod = fLvl;
      let g = 0;
      if (rawLvlMod < cv.pivot) {
        g = cv.sea * Math.pow(rawLvl - cv.pivot, 3) + cv.base;
      } else g = cv.land * Math.pow(rawLvl - cv.pivot, 2) + cv.base;
      let water = g;
      if (rawLvlMod < waterLvl) {
        g -= cv.waterGap;
        water = waterLvl;
      } else if (rawLvlMod > waterLvl) {
        if (peakType === 1) {
          water = g - cv.waterGap;
          g = g - cv.waterGap + peakValue;
        } else {
          g += peakValue;
          water = g;
        }
      }
      out.genLvl[k] = g;
      out.genLvlWater[k] = water;
    }

    // genLvlScale
    {
      const rawLvl = rLvl * 255;
      const r2 = 0.5 - (rLvl2 < .5 ? rLvl2 : 1 - rLvl2);
      // The game's bands M1_M2 and M2_T get the mountain ridge: bytes over the mountain level.
      let v = curveLevel(oneRelief && !own.has(biome) ? oneRelief : cm.scales[biome], fLvl, rawLvl);
      if (fLvl > mountLvl) v += r2 * relief.ridgeMountain;
      v += r2 * relief.ridgeAll;
      v = v * relief.gain;
      out.genLvl2[k] = v;
    }

    // genColor
    const col = cm.colors[biome](fLvl, 0);
    c[0] = col[0], c[1] = col[1], c[2] = col[2];
    out.biomeRgb[k * 3] = c[0],
      out.biomeRgb[k * 3 + 1] = c[1],
      out.biomeRgb[k * 3 + 2] = c[2];
    const hsl = rgbToHsl(c[0], c[1], c[2]);
    c.set(hslToRgb(hsl[0], hsl[1] * biomes.saturation, hsl[2]));
    out.rgb[k * 3] = c[0], out.rgb[k * 3 + 1] = c[1], out.rgb[k * 3 + 2] = c[2];

    // genItems: the biome's conditions, last added first.
    const flore = ng.raw.rFlore[k] * 255;
    // nothing grows in the water; along it, a bare bank where only the plants of the edge stand
    const river = eroLvl > pk.riverErosion ? peakLocal / riverPeak : Infinity;
    const bank = banks ? river < banks.river || lvl < waterLvl + banks.sea : false;
    // a deposit takes its tiles before the plants
    if (cm.deposits && !bank && peakType !== 1 && lvl >= waterLvl) {
      const ore = depositAt(cm.deposits, ng.x0 + (k % ng.w) * ng.step, ng.y0 + Math.floor(k / ng.w) * ng.step, biome, biomeAt);
      if (ore >= 0) {
        out.item[k] = ore;
        continue;
      }
    }
    for (const ii of cm.itemsByBiome[biome]) {
      const it = items[ii];
      // the middle of the water stays open, the edge has its reeds
      if (bank && (lvl < waterLvl || river < 0.75 || river > 1.35 || !cm.edgeItem[ii])) continue;
      if (
        (flore * 1024 | 0) % it.flore.mod == it.flore.eq &&
        flore >= it.flore.min && flore < it.flore.max &&
        fLvl >= it.l[0] && fLvl < it.l[1]
      ) {
        out.item[k] = ii;
        break;
      }
    }
  }
  return out;
}

// ---------- smoothing ----------

/**
 * Old chunk class: every chunk is generated with `border` extra tiles around it,
 * smoothed `passes` times in place (8 neighbours, in the game's order), and
 * only its own tiles are kept. `grid` must start `border` tiles before a
 * chunk and hold whole chunks. Returns the smoothed levels on the grid.
 */
export function smoothByChunk(
  grid: Grid,
  lvl: Float64Array,
  chunkSize: number,
  border: number,
  passes: number,
): Float64Array {
  const out = Float64Array.from(lvl);
  const S = chunkSize + 2 * border;
  const win = new Float64Array(S * S);
  const chunksX = (grid.w - 2 * border) / chunkSize,
    chunksY = (grid.h - 2 * border) / chunkSize;
  for (let cy = 0; cy < chunksY; cy++) {
    for (let cx = 0; cx < chunksX; cx++) {
      const ox = cx * chunkSize, oy = cy * chunkSize;
      // win[i * S + j] = matrixGen[i][j], i along x.
      for (let i = 0; i < S; i++) {
        for (let j = 0; j < S; j++) {
          win[i * S + j] = lvl[(oy + j) * grid.w + ox + i];
        }
      }
      for (let p = 0; p < passes; p++) {
        for (let i = 1; i < S - 1; i++) {
          for (let j = 1; j < S - 1; j++) {
            const sum = [
              win[(i + 1) * S + j],
              win[(i - 1) * S + j],
              win[i * S + j + 1],
              win[i * S + j - 1],
              win[(i + 1) * S + j + 1],
              win[(i - 1) * S + j - 1],
              win[(i - 1) * S + j + 1],
              win[(i + 1) * S + j - 1],
            ].reduce((a: number, b: number) => a + (b || 0), 0);
            win[i * S + j] = sum / 8;
          }
        }
      }
      for (let i = 0; i < chunkSize; i++) {
        for (let j = 0; j < chunkSize; j++) {
          out[(oy + border + j) * grid.w + ox + border + i] =
            win[(i + border) * S + j + border];
        }
      }
    }
  }
  return out;
}

// ---------- region ----------

/**
 * Keeps the noise step between runs: edits of relief, biomes or items skip it.
 * Holds the last `capacity` grids (least recently used dropped), so a map
 * made of many blocks keeps the noise of each; `key` and `grid` are the last used.
 */
export interface NoiseCache {
  key: string;
  grid: NoiseGrid | null;
  capacity: number;
  entries: Map<string, NoiseGrid>;
}

export function newNoiseCache(capacity = 1): NoiseCache {
  return {
    key: "",
    grid: null,
    capacity: Math.max(1, Math.floor(capacity)),
    entries: new Map(),
  };
}

/** The grid generated for a request: whole chunks plus their border when step is 1. */
export function gridOf(conf: MapConf, req: MapRegionRequest): Grid {
  const step = Math.max(1, Math.floor(req.step));
  if (step > 1) return { x0: req.x, y0: req.y, w: req.size, h: req.size, step };
  const cs = conf.world.chunkSize, b = conf.world.chunkBorder;
  const cx0 = Math.floor(req.x / cs),
    cx1 = Math.floor((req.x + req.size - 1) / cs);
  const cy0 = Math.floor(req.y / cs),
    cy1 = Math.floor((req.y + req.size - 1) / cs);
  return {
    x0: cx0 * cs - b,
    y0: cy0 * cs - b,
    w: (cx1 - cx0 + 1) * cs + 2 * b,
    h: (cy1 - cy0 + 1) * cs + 2 * b,
    step: 1,
  };
}

/** Every step of the terrain for `size` × `size` samples. */
export function generateRegion(
  conf: MapConf,
  req: MapRegionRequest,
  cache?: NoiseCache,
  compiled?: CompiledMap,
): MapRegion {
  const t0 = performance.now();
  const cm = compiled ?? compileMap(conf);
  const grid = gridOf(conf, req);
  const key = JSON.stringify([
    { ...conf.world, description: "" },
    conf.noise,
    grid,
  ]);
  let ng = cache?.entries.get(key);
  if (!ng) ng = noiseGrid(cm, grid);
  if (cache) {
    cache.entries.delete(key);
    cache.entries.set(key, ng);
    while (cache.entries.size > cache.capacity) {
      cache.entries.delete(cache.entries.keys().next().value!);
    }
    cache.key = key;
    cache.grid = ng;
  }
  const tg = tilesGrid(cm, ng);
  const smooth = grid.step === 1
    ? smoothByChunk(
      grid,
      tg.genLvl2,
      conf.world.chunkSize,
      conf.world.chunkBorder,
      conf.world.smoothPasses,
    )
    : tg.genLvl2;

  // Crop the grid to the request.
  const size = req.size;
  const n = size * size;
  const offX = grid.step === 1 ? req.x - grid.x0 : 0,
    offY = grid.step === 1 ? req.y - grid.y0 : 0;
  const src = (row: number, col: number) => (row + offY) * grid.w + col + offX;
  const f32 = (a: Float64Array) => {
    const o = new Float32Array(n);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) o[r * size + c] = a[src(r, c)];
    }
    return o;
  };
  const crop = <T extends Uint8Array | Int16Array>(
    a: T,
    make: (n: number) => T,
    per = 1,
  ): T => {
    const o = make(n * per);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        for (let p = 0; p < per; p++) {
          o[(r * size + c) * per + p] = a[src(r, c) * per + p];
        }
      }
    }
    return o;
  };
  const fields = {
    ...Object.fromEntries(Object.entries(ng.raw).map(([k, a]) => [k, f32(a)])),
    fLvl: f32(ng.fLvl),
    fTemp: f32(ng.fTemp),
    fHydro: f32(ng.fHydro),
    fDensity: f32(ng.fDensity),
    peakLocal: f32(tg.peakLocal),
    peakValue: f32(tg.peakValue),
    genLvl: f32(tg.genLvl),
    genLvlWater: f32(tg.genLvlWater),
    genLvl2: f32(tg.genLvl2),
    lvl: f32(smooth),
  } as Record<FieldKey, Float32Array>;
  const u8 = (k: number) => new Uint8Array(k);
  return {
    x: req.x,
    y: req.y,
    size,
    step: grid.step,
    fields,
    peakType: crop(tg.peakType, u8),
    climate: crop(tg.climate, u8),
    biome: crop(tg.biome, u8),
    biomeRgb: crop(tg.biomeRgb, u8, 3),
    rgb: crop(tg.rgb, u8, 3),
    item: crop(tg.item, (k) => new Int16Array(k)),
    ms: performance.now() - t0,
  };
}

/** Every typed array of a region, to transfer it from a worker without a copy. */
export function regionBuffers(r: MapRegion): ArrayBuffer[] {
  return [
    ...Object.values(r.fields).map((a) => a.buffer as ArrayBuffer),
    r.peakType.buffer as ArrayBuffer,
    r.climate.buffer as ArrayBuffer,
    r.biome.buffer as ArrayBuffer,
    r.biomeRgb.buffer as ArrayBuffer,
    r.rgb.buffer as ArrayBuffer,
    r.item.buffer as ArrayBuffer,
  ];
}
