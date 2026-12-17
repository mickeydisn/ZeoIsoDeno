/**
 * Where the terrain of a `MapStore` comes from. `GeneratorSource` runs
 * libs/engine/generator/map (one generator, also used by the Map Generator and
 * World apps) for one tile or one chunk and gives back `GenCell`s, which `Tile`
 * and `Chunk` read. `FlatSource` is a flat map (Building editor, tests). No noise code here.
 *
 * The map config (iso-config/generator-map/<name>/) is read once at start
 * with `loadMapConf()`; until then the game's defaults are used (same values).
 */
import { defaultMapConf, parseMapFiles } from "@engine/generator/map/conf.ts";
import { compileMap, type CompiledMap, gridOf, noiseGrid, smoothByChunk, tilesGrid } from "@engine/generator/map/generate.ts";
import { MAP_TEMPLATE } from "@engine/generator/map/model.ts";
import { type MapConf, MAP_FILES, type MapFiles, PEAK_TYPES } from "@engine/generator/map/types.ts";
import { CHUNK_SIZE } from "@engine/core/const.ts";
import { log } from "@engine/core/log.ts";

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
      log.warn(`[GeneratorSource] chunkSize ${c.world.chunkSize} ignored: the game uses ${CHUNK_SIZE}`);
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
    const grid = gridOf(this.conf, { x: cx * CHUNK_SIZE, y: cy * CHUNK_SIZE, size: CHUNK_SIZE, step: 1 });
    const ng = noiseGrid(this.cm, grid);
    const tg = tilesGrid(this.cm, ng);
    const smooth = smoothByChunk(grid, tg.genLvl2, CHUNK_SIZE, border, smoothPasses);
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
      genColor: new Uint8Array([tg.rgb[k * 3], tg.rgb[k * 3 + 1], tg.rgb[k * 3 + 2], 255]),
      genItems: item < 0 ? [] : [{ t: "Svg", key: this.conf.items.items[item].key, lvl: 0 }],
      lvl,
    };
  }
}

/**
 * The map config the game runs on: iso-config/generator-map/default, from the
 * server (the page and the worker have no disk). The game's defaults when the
 * server cannot answer or the files are bad.
 */
export async function loadMapConf(baseUrl: string, name = MAP_TEMPLATE): Promise<MapConf> {
  try {
    const response = await fetch(`${baseUrl}/generator-map/api/state`);
    if (!response.ok) throw new Error(`status ${response.status}`);
    const { configs } = await response.json() as { configs: Record<string, Partial<MapFiles>> };
    const files = configs[name];
    if (!files || MAP_FILES.some((k) => typeof files[k] !== "string")) throw new Error(`no complete config "${name}"`);
    const { conf, problems } = parseMapFiles(files);
    if (problems.length) log.warn(`[GeneratorSource] map config "${name}": ${problems.join("; ")}`);
    return conf;
  } catch (e) {
    log.warn("[GeneratorSource] map config not loaded, using the defaults:", e);
    return defaultMapConf();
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
      genColor: new Uint8Array([this.color[0], this.color[1], this.color[2], 255]),
      genItems: [],
      lvl: this.level,
    };
  }

  chunk(_cx: number, _cy: number): GenCell[] {
    return Array.from({ length: CHUNK_SIZE * CHUNK_SIZE }, () => this.cellAt(0, 0));
  }
}
