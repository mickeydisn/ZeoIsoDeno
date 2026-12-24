/** Changed chunks to the browser database (IndexedDB), each written once per batch of changes. */
import type { Chunk } from "@iso-engine/map/chunk.ts";
import type { MapWebPersistence } from "@iso-game/map/persistence/map/mapWebPersistence.ts";

export class MapSaveQueue {
  /** Chunks marked dirty in this batch, with when they changed (ms). */
  private waiting: Map<Chunk, number> = new Map();

  constructor(private persistence: MapWebPersistence) {}

  /** The chunk has changed tiles to keep. */
  markChunkDirty(chunk: Chunk): void {
    // A tool changes many tiles of a chunk in one go (a building: thousands): read the chunk's
    // deltas once, after the batch, not once per tile.
    const first = this.waiting.size === 0;
    this.waiting.set(chunk, Date.now());
    if (first) queueMicrotask(() => this.saveWaiting());
  }

  private saveWaiting(): void {
    const list = [...this.waiting];
    this.waiting.clear();
    for (const [chunk, at] of list) {
      const deltas = chunk.getDeltas();
      if (deltas.length > 0) this.persistence.saveChunkDeltas(chunk.cx, chunk.cy, deltas, at);
    }
  }

  /**
   * Like `markChunkDirty`, for a chunk where tiles went back to the original: the saved rows are replaced,
   * so the removed deltas do not come back. Works when no delta is left.
   */
  markChunkReset(chunk: Chunk): void {
    this.persistence.saveChunkDeltas(chunk.cx, chunk.cy, chunk.getDeltas(), Date.now());
  }
}
