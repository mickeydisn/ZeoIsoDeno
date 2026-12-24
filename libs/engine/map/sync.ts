import type { SentDelta, TileDelta } from "./types.ts";

export interface SaveOptions {
  /** The saved rows of the chunk become exactly these deltas. */
  replace?: boolean;
  /** When the chunk was changed (ms). */
  updatedAt?: number;
}

/**
 * Where a map keeps its saved tiles. A MapStore asks `loadChunk` when it makes a chunk.
 * `noSync` = memory only; the game keeps them in the browser (`webSync`).
 */
export interface MapSync {
  /** Saved tiles of a chunk, as server rows {x, y, data} or flat deltas. */
  loadChunk(cx: number, cy: number): Promise<Array<TileDelta | SentDelta>>;
  saveChunk(
    cx: number,
    cy: number,
    deltas: SentDelta[],
    opts?: SaveOptions,
  ): Promise<void>;
}

/** Sync off: nothing is read, nothing is kept. */
export const noSync: MapSync = {
  loadChunk: () => Promise.resolve([]),
  saveChunk: () => Promise.resolve(),
};
