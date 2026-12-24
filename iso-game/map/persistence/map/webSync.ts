/** Where the game's map keeps its saved tiles: the browser database of its world, and nowhere else. */
import type { MapSync } from "@iso-engine/map/sync.ts";
import type { MapWebPersistence } from "./mapWebPersistence.ts";

export const webSync = (web: MapWebPersistence): MapSync => ({
  loadChunk: (cx, cy) => web.loadChunkDeltas(cx, cy),
  saveChunk: (cx, cy, deltas, opts = {}) => web.saveChunkDeltas(cx, cy, deltas, opts.updatedAt),
});
