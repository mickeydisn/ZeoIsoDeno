import type { ChunkLoader } from "@engine/map/store.ts";
import type { MapWebPersistence } from "./mapWebPersistence.ts";
import { mapServerPersistence } from "./mapServerPersistence.ts";
import { log } from "@engine/core/log.ts";

/**
 * The game's way to restore a chunk: IndexedDB first (the most recent local
 * state, authoritative when it has data), the server (SQLite) only when the
 * local database has nothing.
 */
export class CachedPersistence implements ChunkLoader {
  constructor(private readonly web: MapWebPersistence) {}

  async loadChunkDeltas(cx: number, cy: number): Promise<any[]> {
    const webDeltas = await this.web.loadChunkDeltas(cx, cy);
    if (webDeltas && webDeltas.length > 0) return webDeltas;
    const serverDeltas = await mapServerPersistence.loadChunkDeltas(cx, cy);
    if (!serverDeltas?.length) log.debug(`[CachedPersistence] no saved deltas for chunk ${cx}_${cy}`);
    return serverDeltas ?? [];
  }
}
