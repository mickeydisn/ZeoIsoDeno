/**
 * Where the terrain of a `MapStore` comes from. `GeneratorSource` runs
 * @iso-engine/generator/map (one generator, also used by the Map Generator and
 * World apps) for one tile or one chunk and gives back `GenCell`s, which `Tile`
 * and `Chunk` read. `FlatSource` is a flat map (Building editor, tests). No noise code here.
 *
 * The map config (iso-config/generator-map/<name>/) is read once at start
 * with `loadMapConf()`; until then the game's defaults are used (same values).
 */
import {
  defaultMapConf,
  parseMapFiles,
} from "@iso-engine/generator/map/conf.ts";
import {
  type CompiledMap,
  compileMap,
  gridOf,
  noiseGrid,
  smoothByChunk,
  tilesGrid,
} from "@iso-engine/generator/map/generate.ts";
import { MAP_TEMPLATE } from "@iso-engine/generator/map/model.ts";
import {
  MAP_FILES,
  type MapConf,
  type MapFiles,
  PEAK_TYPES,
} from "@iso-engine/generator/map/types.ts";
import { CHUNK_SIZE } from "@iso-engine/core/const.ts";
import { log } from "@iso-engine/core/log.ts";

export type RecordRawItem = {
  t: string; // type of the item
  key: string; // key of the item
  lvl: number; // The lvl is a string
  off?: { x: number; y: number };
};

/** Everything the generator says about one tile. */
export interface GenCell {
  rLvl: number;
  rLvl2: number;
  rPeak: number;
  rErosion: number;
  rFlore: number;
  rBuildTile: number;
  fHydro: number;
  fTemp: number;
  fLvl: number;
  fDensity: number;
  peakType: string;
  peakValue: number;
  biome: { id: string; name: string };
  genLvl: number;
  genLvl2: number;
  genLvlWater: number;
  genColor: Uint8Array;
  genItems: RecordRawItem[];
  /** genLvl2 smoothed with the neighbour tiles (chunks only; else genLvl2). */
  lvl: number;
}

/** A terrain: its 32 × 32 chunks and its single cells. */
export interface ChunkSource {
  /** The `CHUNK_SIZE²` cells of chunk (cx, cy): index `i * CHUNK_SIZE + j`, i along x. */
  chunk(cx: number, cy: number): GenCell[];
  /** The cell at (x, y), not smoothed. */
  cellAt(x: number, y: number): GenCell;
  /** A map with edges: false outside them, and `Tile.isLoaded` is false there. Absent = no edges. */
  contains?(x: number, y: number): boolean;
}

type Noise = ReturnType<typeof noiseGrid>;
type Tiles = ReturnType<typeof tilesGrid>;

export class GeneratorSource implements ChunkSource {
  conf!: MapConf;
  private cm!: CompiledMap;

  constructor() {
    this.setConf(defaultMapConf());
  }

  /** Use another map config. Chunks already made keep their tiles. */
  setConf(conf: MapConf): void {
    const c = structuredClone(conf);
    if (c.world.chunkSize !== CHUNK_SIZE) {
      log.warn(
        `[GeneratorSource] chunkSize ${c.world.chunkSize} ignored: the game uses ${CHUNK_SIZE}`,
      );
      c.world.chunkSize = CHUNK_SIZE;
    }
    this.conf = c;
    this.cm = compileMap(c);
  }

  /** The tile at (x, y), not smoothed (colour and level of a place with no chunk yet). */
  cellAt(x: number, y: number): GenCell {
    const ng = noiseGrid(this.cm, { x0: x, y0: y, w: 1, h: 1, step: 1 });
    const tg = tilesGrid(this.cm, ng);
    return this.cell(ng, tg, 0, tg.genLvl2[0]);
  }

  /** The 32 × 32 tiles of chunk (cx, cy), smoothed like the game: index `i * CHUNK_SIZE + j`, i along x. */
  chunk(cx: number, cy: number): GenCell[] {
    const { chunkBorder: border, smoothPasses } = this.conf.world;
    const grid = gridOf(this.conf, {
      x: cx * CHUNK_SIZE,
      y: cy * CHUNK_SIZE,
      size: CHUNK_SIZE,
      step: 1,
    });
    const ng = noiseGrid(this.cm, grid);
    const tg = tilesGrid(this.cm, ng);
    const smooth = smoothByChunk(
      grid,
      tg.genLvl2,
      CHUNK_SIZE,
      border,
      smoothPasses,
    );
    const cells: GenCell[] = new Array(CHUNK_SIZE * CHUNK_SIZE);
    for (let i = 0; i < CHUNK_SIZE; i++) {
      for (let j = 0; j < CHUNK_SIZE; j++) {
        const k = (border + j) * grid.w + border + i;
        cells[i * CHUNK_SIZE + j] = this.cell(ng, tg, k, smooth[k]);
      }
    }
    return cells;
  }

  private cell(ng: Noise, tg: Tiles, k: number, lvl: number): GenCell {
    const biome = this.conf.biomes.biomes[tg.biome[k]];
    const item = tg.item[k];
    return {
      rLvl: ng.raw.rLvl[k],
      rLvl2: ng.raw.rLvl2[k],
      rPeak: ng.raw.rPeak[k],
      rErosion: ng.raw.rErosion[k],
      rFlore: ng.raw.rFlore[k],
      rBuildTile: ng.raw.rBuildTile[k],
      fHydro: ng.fHydro[k],
      fTemp: ng.fTemp[k],
      fLvl: ng.fLvl[k],
      fDensity: ng.fDensity[k],
      peakType: PEAK_TYPES[tg.peakType[k]],
      peakValue: tg.peakValue[k],
      biome: { id: biome.id, name: biome.name },
      genLvl: tg.genLvl[k],
      genLvl2: tg.genLvl2[k],
      genLvlWater: tg.genLvlWater[k],
      genColor: new Uint8Array([
        tg.rgb[k * 3],
        tg.rgb[k * 3 + 1],
        tg.rgb[k * 3 + 2],
        255,
      ]),
      genItems: item < 0
        ? []
        : [{ t: "Svg", key: this.conf.items.items[item].key, lvl: 0 }],
      lvl,
    };
  }
}

/**
 * The map config the game runs on: iso-config/generator-map/default, from the
 * server (the page and the worker have no disk). The game's defaults when the
 * server cannot answer or the files are bad.
 */
export async function loadMapConf(
  baseUrl: string,
  name = MAP_TEMPLATE,
): Promise<MapConf> {
  try {
    const response = await fetch(`${baseUrl}/generator-map/api/state`);
    if (!response.ok) throw new Error(`status ${response.status}`);
    const { configs } = await response.json() as {
      configs: Record<string, Partial<MapFiles>>;
    };
    const files = configs[name];
    if (!files || MAP_FILES.some((k) => typeof files[k] !== "string")) {
      throw new Error(`no complete config "${name}"`);
    }
    const { conf, problems } = parseMapFiles(files);
    if (problems.length) {
      log.warn(
        `[GeneratorSource] map config "${name}": ${problems.join("; ")}`,
      );
    }
    return conf;
  } catch (e) {
    log.warn("[GeneratorSource] map config not loaded, using the defaults:", e);
    return defaultMapConf();
  }
}

/**
 * The map config of a saved world: the map files kept with the world
 * (`GET /game-world/api/worlds/:name`, the same as the World app reads).
 * The game's defaults when the world cannot be read.
 */
export async function loadWorldMapConf(
  baseUrl: string,
  world: string,
): Promise<MapConf> {
  try {
    const response = await fetch(
      `${baseUrl}/game-world/api/worlds/${encodeURIComponent(world)}`,
    );
    if (!response.ok) throw new Error(`status ${response.status}`);
    const { files } = await response.json() as { files: Partial<MapFiles> };
    const { conf, problems } = parseMapFiles(files ?? {});
    if (problems.length) {
      log.warn(`[GeneratorSource] world "${world}": ${problems.join("; ")}`);
    }
    return conf;
  } catch (e) {
    log.warn(`[GeneratorSource] world "${world}" config not loaded, using the defaults:`, e);
    return defaultMapConf();
  }
}

/** A square of another source: tiles outside it are not loaded (the city's pathfinder refuses them). */
export class BoundedSource implements ChunkSource {
  constructor(
    private readonly inner: ChunkSource,
    private readonly x: number,
    private readonly y: number,
    private readonly size: number,
  ) {}

  contains(x: number, y: number): boolean {
    return x >= this.x && y >= this.y && x < this.x + this.size &&
      y < this.y + this.size;
  }
  cellAt(x: number, y: number): GenCell {
    return this.inner.cellAt(x, y);
  }
  chunk(cx: number, cy: number): GenCell[] {
    return this.inner.chunk(cx, cy);
  }
}

/** A flat map: every cell has one level, one colour, no items. */
export class FlatSource implements ChunkSource {
  constructor(
    private readonly level = 0,
    private readonly color: readonly [number, number, number] = [120, 160, 90],
  ) {}

  cellAt(_x: number, _y: number): GenCell {
    return {
      rLvl: 0,
      rLvl2: 0,
      rPeak: 0,
      rErosion: 0,
      rFlore: 0,
      rBuildTile: 0,
      fHydro: 0,
      fTemp: 0,
      fLvl: 0,
      fDensity: 0,
      peakType: PEAK_TYPES[0],
      peakValue: 0,
      biome: { id: "flat", name: "flat" },
      genLvl: this.level,
      genLvl2: this.level,
      genLvlWater: this.level,
      genColor: new Uint8Array([
        this.color[0],
        this.color[1],
        this.color[2],
        255,
      ]),
      genItems: [],
      lvl: this.level,
    };
  }

  chunk(_cx: number, _cy: number): GenCell[] {
    return Array.from(
      { length: CHUNK_SIZE * CHUNK_SIZE },
      () => this.cellAt(0, 0),
    );
  }
}

// ---------- test terrain ----------

/** Integer hash of (x, y, seed) to 0..1. */
export function hash01(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^
    Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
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

export interface TestTerrainParams {
  seed: number;
  size: number;
  /** Highest level. The pathfinder refuses steps of more than 2 levels. */
  relief: number;
  /** Size of the hills, in tiles. */
  scale: number;
  /** Part of the land under water (blocked), 0..0.6. */
  water: number;
  /** Chance of a rock (blocked tile) on each tile, 0..0.2. */
  rocks: number;
}

export const TEST_TERRAIN: TestTerrainParams = {
  seed: 1,
  size: 120,
  relief: 24,
  scale: 48,
  water: 0.12,
  rocks: 0.01,
};

/** `fLvl` of a water cell of a `TestSource` (land is 1): the water line of this map is 0.5. */
export const TEST_WATER_LVL = 0.5;

/**
 * A seeded value-noise map of `size × size` tiles at (0, 0), with lakes and
 * rocks, grey-green by level: for the tests. It has edges (`contains`).
 * Water and rocks are blocked tiles: call `blockTiles(store)` once on the store.
 */
export class TestSource implements ChunkSource {
  readonly size: number;
  readonly lvl: Float32Array;
  /** 1 = blocked (water or rock). */
  readonly block: Uint8Array;
  readonly water: Uint8Array;
  private readonly rFlore: Float32Array;
  private readonly rgb: Uint8Array;
  private readonly flat = new FlatSource(0);

  constructor(p: TestTerrainParams) {
    this.size = p.size;
    const n = p.size * p.size;
    const height = new Float32Array(n);
    for (let y = 0; y < p.size; y++) {
      for (let x = 0; x < p.size; x++) {
        height[y * p.size + x] = fbm(x / p.scale, y / p.scale, p.seed);
      }
    }
    // Water line: the `water` quantile of the heights.
    const sorted = Float32Array.from(height).sort();
    const waterLine = p.water > 0
      ? sorted[Math.min(n - 1, Math.floor(n * p.water))]
      : -1;
    const lo = sorted[0], hi = sorted[n - 1];
    const span = Math.max(1e-6, hi - Math.max(lo, waterLine));

    this.lvl = new Float32Array(n);
    this.block = new Uint8Array(n);
    this.water = new Uint8Array(n);
    this.rFlore = new Float32Array(n);
    this.rgb = new Uint8Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = i % p.size, y = (i / p.size) | 0;
      const hgt = height[i];
      if (hgt < waterLine) {
        this.water[i] = 1;
        this.block[i] = 1;
        this.lvl[i] = 0;
      } else {
        this.lvl[i] = Math.round(
          ((hgt - Math.max(lo, waterLine)) / span) * p.relief,
        );
        if (hash01(x, y, p.seed ^ 0x5bd1e995) < p.rocks) this.block[i] = 1;
      }
      this.rFlore[i] = hash01(x, y, p.seed ^ 0x27d4eb2d);
      const g = this.water[i]
        ? 0
        : 0.4 + 0.6 * (this.lvl[i] / Math.max(1, p.relief));
      this.rgb.set(
        this.water[i]
          ? [40, 70, 96]
          : this.block[i]
          ? [70, 70, 64]
          : [90 * g, 120 * g, 70 * g],
        i * 3,
      );
    }
  }

  contains(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.size && y < this.size;
  }

  cellAt(x: number, y: number): GenCell {
    const cell = this.flat.cellAt(x, y);
    if (!this.contains(x, y)) return cell;
    const i = y * this.size + x;
    const lvl = this.lvl[i];
    return {
      ...cell,
      rFlore: this.rFlore[i],
      fLvl: this.water[i] ? 0 : 1,
      genLvl: lvl,
      genLvl2: lvl,
      genLvlWater: lvl,
      genColor: new Uint8Array([
        this.rgb[i * 3],
        this.rgb[i * 3 + 1],
        this.rgb[i * 3 + 2],
        255,
      ]),
      lvl,
    };
  }

  chunk(cx: number, cy: number): GenCell[] {
    return Array.from({ length: CHUNK_SIZE * CHUNK_SIZE }, (_, k) => {
      const i = Math.floor(k / CHUNK_SIZE), j = k % CHUNK_SIZE;
      return this.cellAt(cx * CHUNK_SIZE + i, cy * CHUNK_SIZE + j);
    });
  }

  /** Marks the blocked tiles (water, rocks) on a map made from this source. */
  blockTiles(
    store: { getTile(x: number, y: number): { isBlock: boolean } },
  ): void {
    for (let i = 0; i < this.block.length; i++) {
      if (this.block[i]) {
        store.getTile(i % this.size, (i / this.size) | 0).isBlock = true;
      }
    }
  }
}
