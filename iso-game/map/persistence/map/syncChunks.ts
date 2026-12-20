/**
 * Startup sync between the local db (IndexedDB) and the server db (SQLite).
 *
 * Both keep, per chunk, when it was last changed (ms). A change gets one time
 * (MapSyncManager.markChunkDirty) that both dbs store, so a chunk that synced
 * normally has the same time on both sides. For each chunk saved locally:
 *  - newer locally, or missing on the server → push (the server's rows of the
 *    chunk become the local ones);
 *  - newer on the server → pull (the local rows become the server's ones);
 *  - same time → nothing to do.
 * Chunks only on the server are left there: MapStore reads the server when
 * the local db has nothing for a chunk.
 */

import { mapDB, type MapWebDatabase } from "../db/mapWebDatabase.ts";
import type { ServerSync } from "@iso-engine/map/sync.ts";
import { gameServer as defaultServer } from "./cachedPersistence.ts";
import { log } from "@iso-engine/core/log.ts";

export interface SyncResult {
  pushed: number;
  pulled: number;
  same: number;
  failed: number;
}

export async function syncChunksAtStart(
  db: MapWebDatabase = mapDB,
  gameServer: ServerSync = defaultServer,
): Promise<SyncResult> {
  const out: SyncResult = { pushed: 0, pulled: 0, same: 0, failed: 0 };
  const [local, server] = await Promise.all([
    db.getAllChunkMeta(),
    gameServer.chunkTimes(),
  ]);
  const serverAt = new Map(server.map((c) => [`${c.cx}_${c.cy}`, c.updated]));

  for (const meta of local) {
    const { cx, cy, timestamp: localAt } = meta;
    const remoteAt = serverAt.get(meta.id);
    try {
      if (remoteAt === undefined || localAt > remoteAt) {
        const deltas = await db.loadDeltas(cx, cy);
        if (!deltas.length) continue;
        await gameServer.saveChunk(cx, cy, deltas, {
          replace: true,
          updatedAt: localAt,
        });
        out.pushed++;
      } else if (remoteAt > localAt) {
        const rows = await gameServer.loadChunk(cx, cy);
        // Server rows are {x, y, data}; locally a delta is Tile.toDeltaJson().
        const deltas = rows
          .filter((r: any) => r.data && typeof r.data === "object")
          .map((r: any) => ({ x: r.x, y: r.y, ...r.data }));
        if (!deltas.length) continue;
        await db.saveDeltas(cx, cy, deltas, remoteAt);
        out.pulled++;
      } else {
        out.same++;
      }
    } catch (error) {
      out.failed++;
      log.error(`[syncChunks] chunk ${meta.id} failed:`, error);
    }
  }

  log.debug(
    `[syncChunks] local ${local.length} / server ${server.length} chunks: ` +
      `${out.pushed} pushed, ${out.pulled} pulled, ${out.same} up to date` +
      (out.failed ? `, ${out.failed} failed` : ""),
  );
  return out;
}
