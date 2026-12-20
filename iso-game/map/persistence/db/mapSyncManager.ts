/**
 * MapSyncManager handles the synchronization of map deltas.
 * Flow: Memory -> WebPersistence (IndexedDB) -> RemotePersistence (SQLite)
 *
 * `autoSync` true (the game): a 5 s timer pushes changed chunks and the game
 * levels both dbs at start. `autoSync` false (world editor): nothing goes to
 * the server on its own; `pendingCount()` says how many chunks wait and
 * `forceSync()` pushes them (the "Sync to server" button).
 */

import type { MapWebPersistence } from "@iso-game/map/persistence/map/mapWebPersistence.ts";
import { serverFor } from "@iso-game/map/persistence/map/cachedPersistence.ts";
import { syncChunksAtStart } from "@iso-game/map/persistence/map/syncChunks.ts";
import type { ServerSync } from "@iso-engine/map/sync.ts";
import type { Chunk } from "@iso-engine/map/chunk.ts";
import { log } from "@iso-engine/core/log.ts";

export interface SyncManagerOptions {
  /** Push on a timer and level the dbs at start. Default true. */
  autoSync?: boolean;
  /** The world's server client (default: the "default" world's). */
  server?: ServerSync;
}

/** What a push did: chunks sent, chunks that failed (kept for the next push). */
export interface PushResult {
  pushed: number;
  failed: number;
}

export class MapSyncManager {
  /** Chunk → when it was last changed (ms): the same time goes to both dbs. */
  private dirtyChunks: Map<Chunk, number> = new Map();
  /** Chunks where saved tiles were removed: the server copy must be replaced, even by nothing. */
  private resetChunks: Set<Chunk> = new Set();
  /** Chunks marked dirty in this batch: their local save is made once, after it. */
  private toSave: Map<Chunk, number> = new Map();
  private syncInterval: number | null = null;
  private readonly SYNC_PERIOD_MS = 5000; // Sync to remote every 5 seconds
  readonly autoSync: boolean;
  private readonly server: ServerSync;

  constructor(
    private persistence: MapWebPersistence,
    opts: SyncManagerOptions = {},
  ) {
    this.autoSync = opts.autoSync ?? true;
    this.server = opts.server ?? serverFor("default");
    if (this.autoSync) this.startSyncLoop();
  }

  /** Chunks changed and not yet on the server. */
  pendingCount(): number {
    return this.dirtyChunks.size;
  }

  /**
   * Marks a chunk as dirty, triggering a local save and scheduling remote sync.
   */
  markChunkDirty(chunk: Chunk): void {
    const at = Date.now();
    this.dirtyChunks.set(chunk, at);

    // Save to local storage (debounced in WebPersistence). A tool changes many
    // tiles of a chunk in one go (a building: thousands): read the chunk's
    // deltas once, after the batch, not once per tile.
    const waiting = this.toSave.size > 0;
    this.toSave.set(chunk, at);
    if (!waiting) queueMicrotask(() => this.saveWaiting());
  }

  /** Writes the deltas of the chunks marked since the last time (one read per chunk). */
  private saveWaiting(): void {
    const list = [...this.toSave];
    this.toSave.clear();
    for (const [chunk, at] of list) {
      const deltas = chunk.getDeltas();
      if (deltas.length > 0) {
        this.persistence.saveChunkDeltas(chunk.cx, chunk.cy, deltas, at);
      }
    }
  }

  /**
   * Like `markChunkDirty`, for a chunk where tiles went back to the original:
   * the saved rows are replaced (locally now, on the server at the next
   * push), so the removed deltas do not come back. Works when no delta is left.
   */
  markChunkReset(chunk: Chunk): void {
    const at = Date.now();
    this.dirtyChunks.set(chunk, at);
    this.resetChunks.add(chunk);
    this.persistence.saveChunkDeltas(chunk.cx, chunk.cy, chunk.getDeltas(), at);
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
  async syncToRemote(): Promise<PushResult> {
    const out: PushResult = { pushed: 0, failed: 0 };
    if (this.dirtyChunks.size === 0) return out;

    const chunksToSync = Array.from(this.dirtyChunks);
    this.dirtyChunks.clear();
    log.debug(
      `[MapSyncManager] Syncing ${chunksToSync.length} chunks to remote...`,
    );

    for (const [chunk, at] of chunksToSync) {
      const deltas = chunk.getDeltas();
      const isReset = this.resetChunks.has(chunk);
      if (deltas.length === 0 && !isReset) continue;
      try {
        await this.server.saveChunk(chunk.cx, chunk.cy, deltas, {
          replace: isReset,
          updatedAt: at,
        });
        if (!this.dirtyChunks.has(chunk)) this.resetChunks.delete(chunk);
        out.pushed++;
      } catch (error) {
        out.failed++;
        log.error(
          `[MapSyncManager] Remote sync failed for chunk ${chunk.cx}_${chunk.cy}:`,
          error,
        );
        // Keep it for the next attempt, unless it changed again meanwhile.
        if (!this.dirtyChunks.has(chunk)) this.dirtyChunks.set(chunk, at);
      }
    }
    return out;
  }

  /**
   * Brings the local (IndexedDB) and server dbs level, chunk by chunk, by
   * their last change time. Run when the game starts, before chunks load.
   */
  async syncAtStart(): Promise<void> {
    await this.persistence.flushSaveQueue();
    // A manual world never pushes on its own: it reads local, then server.
    if (!this.autoSync) return;
    try {
      await syncChunksAtStart(this.persistence.db, this.server);
    } catch (error) {
      log.error("[MapSyncManager] Startup sync failed:", error);
    }
  }

  /**
   * Pushes the waiting chunks now (works with autoSync off: the button).
   */
  async forceSync(): Promise<PushResult> {
    await this.persistence.flushSaveQueue();
    return await this.syncToRemote();
  }
}
