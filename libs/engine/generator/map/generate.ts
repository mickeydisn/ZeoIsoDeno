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
 * The steps: compile.ts (config ready to generate), noise.ts, tiles.ts, and here
 * smoothing and regions.
 *
 * With the default config the result is the game's old tiles (iso-game/map/tests, golden_tiles.json).
 * Pure: runs in the web worker, the server and the tests.
 */
import { type FieldKey, type MapConf, type MapRegion, type MapRegionRequest } from "./types.ts";
import { type CompiledMap, compileMap } from "./terrain/compile.ts";
import { type Grid, type NoiseGrid, noiseGrid } from "./terrain/noise.ts";
import { tilesGrid } from "./terrain/tiles.ts";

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
