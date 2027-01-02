/**
 * The generated map as a terrain source (@iso-engine/map/source.ts): runs the generator
 * (also used by the Map Generator and World apps) for one tile or one chunk.
 * Starts with the game's default config; the game gives it the saved one (iso-game/map/persistence/mapConf.ts).
 */
import { CHUNK_SIZE } from "../../core/const.ts";
import { log } from "../../core/log.ts";
import type { ChunkSource, GenCell } from "../../map/source.ts";
import { defaultMapConf } from "./conf.ts";
import { type CompiledMap, compileMap } from "./terrain/compile.ts";
import { gridOf, smoothByChunk } from "./generate.ts";
import { noiseGrid } from "./terrain/noise.ts";
import { tilesGrid } from "./terrain/tiles.ts";
import { type MapConf, PEAK_TYPES } from "./types.ts";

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
