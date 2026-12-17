import { Chunk } from "./chunk.ts";
import { Tile } from "./tile.ts";
import type { ChunkSource, GenCell } from "./source.ts";
import { CHUNK_SIZE } from "@engine/core/const.ts";
import { log } from "@engine/core/log.ts";

/** What a store needs to restore saved tiles (the game injects one object). */
export interface ChunkLoader {
  loadChunkDeltas(cx: number, cy: number): Promise<any[]>;
}

export type TileFactory = (
  map: MapStore,
  x: number,
  y: number,
  cx: number,
  cy: number,
  cell: GenCell,
) => Tile;

export type MapStoreOptions = { tileFactory?: TileFactory };

/** The map: chunks of tiles made from a source, edited in place. No persistence code. */
export class MapStore {
  chunkIndex: Map<number, Map<number, Chunk>> = new Map();

  private loader: ChunkLoader | null = null;
  private muted = false;
  private listeners: Array<(tile: Tile) => void> = [];
  private readonly tileFactory: TileFactory;

  /** The terrain: chunks and tiles are made from it. */
  readonly source: ChunkSource;

  constructor(source: ChunkSource, options: MapStoreOptions = {}) {
    this.source = source;
    this.tileFactory = options.tileFactory ?? ((map, x, y, cx, cy, cell) => new Tile(map, x, y, cx, cy, cell));
  }

  newTile(x: number, y: number, cx: number, cy: number, cell: GenCell): Tile {
    return this.tileFactory(this, x, y, cx, cy, cell);
  }

  /** Call `listener` each time a tile's level, colour, block, frise or items change. */
  onChange(listener: (tile: Tile) => void): void {
    this.listeners.push(listener);
  }

  /** Called by the tile setters. */
  notify(tile: Tile): void {
    if (this.muted) return;
    for (const listener of this.listeners) listener(tile);
  }

  /** Run `fn` without telling the listeners (restoring saved tiles is not an edit). */
  silently(fn: () => void): void {
    const was = this.muted;
    this.muted = true;
    try {
      fn();
    } finally {
      this.muted = was;
    }
  }

  /**
   * Set the loader of saved tile deltas. Called once by the worker initialization.
   */
  setPersistence(loader: ChunkLoader): void {
    this.loader = loader;
    // force load of initial chunk to apply any saved deltas
    const chuck = this.getChunk(0, 0);
    this.loadChunkDeltas(chuck);
  }

  getExistingChunk(cx: number, cy: number): Chunk | null {
    return this.chunkIndex.get(cx)?.get(cy) ?? null;
  }

  getChunk(cx: number, cy: number): Chunk {
    if (!this.chunkIndex.has(cx)) {
      this.chunkIndex.set(cx, new Map());
    }
    const chunkRow = this.chunkIndex.get(cx)!;
    if (!chunkRow.has(cy)) {
      log.debug(`[MapStore] Requesting chunk (${cx}, ${cy})`);
      const chunk = new Chunk(this, cx, cy);
      chunkRow.set(cy, chunk);
      // Fire-and-forget: load saved deltas after chunk generation
      this.loadChunkDeltas(chunk).then(() => {
        log.debug(`[MapStore] Finished loading deltas for chunk (${cx}, ${cy})`);
        chunk.isLoaded = true; // Mark chunk as fully loaded after applying deltas
      });
    }
    return chunkRow.get(cy)!;
  }

  private async loadChunkDeltas(chunk: Chunk): Promise<void> {
    if (!this.loader) return;
    try {
      const deltas = await this.loader.loadChunkDeltas(chunk.cx, chunk.cy);
      if (deltas && deltas.length > 0) chunk.applyDeltas(deltas);
    } catch (error) {
      log.error(`[MapStore] Failed to load deltas for chunk ${chunk.cx}_${chunk.cy}:`, error);
    }
  }

  chunkPoint(x: number, y: number): [number, number, number, number] {
    const modx = (CHUNK_SIZE + (x % CHUNK_SIZE)) % CHUNK_SIZE;
    const mody = (CHUNK_SIZE + (y % CHUNK_SIZE)) % CHUNK_SIZE;
    const xx = x - modx;
    const yy = y - mody;
    return [
      Math.floor(xx / CHUNK_SIZE),
      Math.floor(yy / CHUNK_SIZE),
      modx,
      mody,
    ];
  }

  getRoundTile(x: number, y: number) {
    return this.getTile(Math.round(x), Math.round(y));
  }

  getTile(x: number, y: number) {
    const [cx, cy, modx, mody] = this.chunkPoint(x, y);
    return this.getChunk(cx, cy).get(modx, mody);
  }

  getTileNoGen(x: number, y: number) {
    const [cx, cy, modx, mody] = this.chunkPoint(x, y);
    const chunk = this.getExistingChunk(cx, cy);
    return chunk ? chunk.get(modx, mody) : this.newTile(x, y, cx, cy, this.source.cellAt(x, y));
  }

  getTileColor(x: number, y: number) {
    const [cx, cy, modx, mody] = this.chunkPoint(x, y);
    const chunk = this.getExistingChunk(cx, cy);
    return chunk ? chunk.get(modx, mody)?.color : this.source.cellAt(x, y).genColor;
  }

  getTileLvl(x: number, y: number) {
    const [cx, cy, modx, mody] = this.chunkPoint(x, y);
    const chunk = this.getExistingChunk(cx, cy);
    return chunk ? chunk.get(modx, mody)?.lvl : this.source.cellAt(x, y).genLvl2;
  }
}
