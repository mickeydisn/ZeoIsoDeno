/** The map's saved tiles on the server (SQLite), through the map API. */
import { log } from "@iso-engine/core/log.ts";
import type { ServerSync } from "@iso-engine/map/sync.ts";
import { MAP_API, type MapChunksReply, type MapDeltasReply, type MapFail, type MapSaveBody } from "@iso-engine/world/api.ts";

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
