/**
 * MapSyncManager handles the synchronization of map deltas.
 * Flow: Memory -> WebPersistence (IndexedDB) -> RemotePersistence (SQLite)
 */

import { MapWebPersistence } from "@iso-game/map/persistence/map/mapWebPersistence.ts";
import { gameServer } from "@iso-game/map/persistence/map/cachedPersistence.ts";
import { syncChunksAtStart } from "@iso-game/map/persistence/map/syncChunks.ts";
import { Chunk } from "@iso-engine/map/chunk.ts";
import { log } from "@iso-engine/core/log.ts";

export class MapSyncManager {
  /** Chunk → when it was last changed (ms): the same time goes to both dbs. */
  private dirtyChunks: Map<Chunk, number> = new Map();
  private syncInterval: number | null = null;
  private readonly SYNC_PERIOD_MS = 5000; // Sync to remote every 5 seconds

  constructor(private persistence: MapWebPersistence) {
    this.startSyncLoop();
  }

  /**
   * Marks a chunk as dirty, triggering a local save and scheduling remote sync.
   */
  markChunkDirty(chunk: Chunk): void {
    const at = Date.now();
    this.dirtyChunks.set(chunk, at);

    // Save to local storage immediately (debounced in WebPersistence)
    const deltas = chunk.getDeltas();
    if (deltas.length > 0) {
      this.persistence.saveChunkDeltas(chunk.cx, chunk.cy, deltas, at);
    }
  }

  /**
   * Starts the background synchronization loop.
   */
  private startSyncLoop(): void {
    if (this.syncInterval !== null) return;

    this.syncInterval = setInterval(async () => {
      await this.syncToRemote();
    }, this.SYNC_PERIOD_MS) as unknown as number;
  }

  /**
   * Pushes all local deltas to the remote server.
   */
  async syncToRemote(): Promise<void> {
    const hadChunks = this.dirtyChunks.size > 0;

    if (!hadChunks) return;

    // --- Sync chunks ---
    if (hadChunks) {
      const chunksToSync = Array.from(this.dirtyChunks);
      this.dirtyChunks.clear();

      log.debug(
        `[MapSyncManager] Syncing ${chunksToSync.length} chunks to remote...`,
      );

      for (const [chunk, at] of chunksToSync) {
        const deltas = chunk.getDeltas();
        if (deltas.length > 0) {
          try {
            await gameServer.saveChunk(chunk.cx, chunk.cy, deltas, {
              replace: false,
              updatedAt: at,
            });
            log.debug(
              `[MapSyncManager] Remote sync successful for chunk ${chunk.cx}_${chunk.cy}`,
            );
          } catch (error) {
            log.error(
              `[MapSyncManager] Remote sync failed for chunk ${chunk.cx}_${chunk.cy}:`,
              error,
            );
            // If remote sync fails, add it back to dirty chunks for next attempt
            if (!this.dirtyChunks.has(chunk)) this.dirtyChunks.set(chunk, at);
          }
        }
      }
    }
  }

  /**
   * Brings the local (IndexedDB) and server dbs level, chunk by chunk, by
   * their last change time. Run when the game starts, before chunks load.
   */
  async syncAtStart(): Promise<void> {
    await this.persistence.flushSaveQueue();
    try {
      await syncChunksAtStart();
    } catch (error) {
      log.error("[MapSyncManager] Startup sync failed:", error);
    }
  }

  /**
   * Forces immediate synchronization of chunks.
   */
  async forceSync(): Promise<void> {
    await this.persistence.flushSaveQueue();
    await this.syncToRemote();
  }
}
