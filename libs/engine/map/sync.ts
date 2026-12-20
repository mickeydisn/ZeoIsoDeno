import { MAP_API } from "@iso-engine/world/api.ts";
import type {
  MapChunksReply,
  MapChunkTime,
  MapDeltasReply,
  MapFail,
  MapSaveBody,
  SentDelta,
} from "@iso-engine/world/api.ts";
import type { TileDelta } from "@iso-engine/world/types.ts";
import { log } from "@iso-engine/core/log.ts";

export interface SaveOptions {
  /** The saved rows of the chunk become exactly these deltas. */
  replace?: boolean;
  /** When the chunk was changed (ms). */
  updatedAt?: number;
}

/**
 * Where a map keeps its saved tiles. A MapStore asks `loadChunk` when it makes a chunk.
 * `noSync` = memory only; `serverSync` = the SQLite world; the game adds IndexedDB in front.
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

export interface ServerSync extends MapSync {
  /** When each chunk saved on the server was last changed. */
  chunkTimes(): Promise<MapChunkTime[]>;
}

async function failure(response: Response, fallback: string): Promise<Error> {
  try {
    const body = await response.json() as Partial<MapFail>;
    return new Error(body.error ?? fallback);
  } catch {
    return new Error(`${fallback} (${response.status})`);
  }
}

/** The map API of the server (`baseUrl` "" = the page's own server) for one world. */
export function serverSync(baseUrl = "", world = "default"): ServerSync {
  const w = encodeURIComponent(world);
  return {
    async loadChunk(cx, cy) {
      const response = await fetch(
        `${baseUrl}${MAP_API.deltas}?cx=${cx}&cy=${cy}&world=${w}`,
      );
      if (!response.ok) {
        throw await failure(response, "Failed to load deltas from server");
      }
      return ((await response.json()) as MapDeltasReply).deltas ?? [];
    },

    async saveChunk(cx, cy, deltas, opts = {}) {
      // An empty list is a clear of the chunk, only with `replace`.
      if (deltas.length === 0 && !opts.replace) return;
      const body: MapSaveBody = {
        world,
        cx,
        cy,
        deltas,
        replace: opts.replace ?? false,
        updatedAt: opts.updatedAt ?? Date.now(),
      };
      log.debug(`[serverSync] POST ${MAP_API.deltas}`, {
        cx,
        cy,
        deltas: deltas.length,
      });
      const response = await fetch(`${baseUrl}${MAP_API.deltas}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        throw await failure(response, "Failed to save deltas to server");
      }
    },

    async chunkTimes() {
      const response = await fetch(`${baseUrl}${MAP_API.chunks}?world=${w}`);
      if (!response.ok) throw await failure(response, `GET ${MAP_API.chunks}`);
      return ((await response.json()) as MapChunksReply).chunks ?? [];
    },
  };
}
