/**
 * A copy of a map to try things on: same terrain, and each chunk starts as the original's tiles are
 * (edits, blocked and road tiles, items, buildings). Changes to the copy never reach the original;
 * nothing is saved.
 */
import { Chunk } from "./chunk.ts";
import { MapStore } from "./store.ts";
import { noSync } from "./sync.ts";

class CopyStore extends MapStore {
  constructor(private readonly original: MapStore) {
    super(original.source, { sync: noSync });
  }

  override getChunk(cx: number, cy: number): Chunk {
    const existing = this.getExistingChunk(cx, cy);
    if (existing) return existing;
    const chunk = super.getChunk(cx, cy);
    const from = this.original.getChunk(cx, cy);
    for (let i = 0; i < chunk.size; i++) {
      for (let j = 0; j < chunk.size; j++) chunk.get(i, j).copyStateFrom(from.get(i, j));
    }
    return chunk;
  }
}

export const copyStore = (original: MapStore): MapStore => new CopyStore(original);
