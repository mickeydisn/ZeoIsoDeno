/**
 * Where the terrain of a `MapStore` comes from: the contract (`ChunkSource`, `GenCell`)
 * and the maps that need no generator. `FlatSource` is a flat map (Building editor, tests).
 * The generated map is `GeneratorSource` (@iso-engine/generator/map/source.ts).
 */
import { CHUNK_SIZE } from "@iso-engine/core/const.ts";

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
      peakType: "",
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
