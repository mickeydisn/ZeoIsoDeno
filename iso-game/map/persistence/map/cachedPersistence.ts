import type { MapSync, SaveOptions } from "@iso-engine/map/sync.ts";
import { type ServerSync, serverSync } from "@iso-engine/map/sync.ts";
import type { SentDelta } from "@iso-engine/world/api.ts";
import type { MapWebPersistence } from "./mapWebPersistence.ts";
import { log } from "@iso-engine/core/log.ts";

/** The server client of the "default" world (used when none is given). */
export const gameServer = serverSync("", "default");

/** The server client of a world. */
export const serverFor = (world = "default"): ServerSync =>
  world === "default" ? gameServer : serverSync("", world);

/**
 * The game's sync: IndexedDB first (the most recent local state, authoritative
 * when it has data), the server (SQLite) only when the local database has nothing.
 *
 * Loads wait for `open()`: the game levels the local and server dbs first
 * (MapSyncManager.syncAtStart), so no chunk reads its saved tiles too early.
 * `saveChunk` writes IndexedDB; the batched push to the server is MapSyncManager's.
 */
export class CachedSync implements MapSync {
  private ready: () => void = () => {};
  private readonly gate = new Promise<void>((resolve) => this.ready = resolve);

  constructor(
    private readonly web: MapWebPersistence,
    private readonly server: ServerSync = gameServer,
  ) {}

  /** Let the chunks read their saved tiles. */
  open(): void {
    this.ready();
  }

  async loadChunk(cx: number, cy: number) {
    await this.gate;
    const webDeltas = await this.web.loadChunkDeltas(cx, cy);
    if (webDeltas && webDeltas.length > 0) return webDeltas;
    const serverDeltas = await this.server.loadChunk(cx, cy);
    if (!serverDeltas.length) {
      log.debug(`[CachedSync] no saved deltas for chunk ${cx}_${cy}`);
    }
    return serverDeltas;
  }

  saveChunk(
    cx: number,
    cy: number,
    deltas: SentDelta[],
    opts: SaveOptions = {},
  ): Promise<void> {
    return this.web.saveChunkDeltas(cx, cy, deltas, opts.updatedAt);
  }
}
