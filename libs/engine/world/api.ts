/**
 * The map API (libs/server/world/mapRouter.ts): the routes, and the bodies the
 * client (iso-game/map/persistence/map/serverSync.ts) and the server share. `world` is a world name
 * of the World app; left out, it is "default" (the game's own db).
 */
import type { MapChunkTime, SentDelta, TileDelta } from "../map/types.ts";

export type { MapChunkTime, SentDelta };

export const MAP_API = {
  /** GET ?cx&cy&world → MapDeltasReply; POST MapSaveBody → MapOk. */
  deltas: "/api/map/deltas",
  /** GET ?world → MapChunksReply. */
  chunks: "/api/map/chunks",
} as const;

export interface MapFail {
  success: false;
  error: string;
}
export interface MapOk {
  success: true;
}
export interface MapDeltasReply {
  success: true;
  deltas: TileDelta[];
}
export interface MapChunksReply {
  success: true;
  chunks: MapChunkTime[];
}

export interface MapSaveBody {
  world?: string;
  cx: number;
  cy: number;
  deltas: SentDelta[];
  /** The saved rows of the chunk become exactly these deltas. */
  replace?: boolean;
  /** When the chunk was changed (ms). */
  updatedAt?: number;
}
