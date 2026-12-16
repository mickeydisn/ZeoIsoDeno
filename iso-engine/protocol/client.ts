/**
 * The engine code the web app runs on the main thread. Nothing else of the
 * engine is imported by the page.
 *
 * - the message bus (generic, no game state);
 * - the action catalog (its `meta` builds the craft-potion form);
 * - a read of the local potion db, used by the potion list before the
 *   worker has synced (to replace by a worker query later).
 */
export { MessageHandler } from "../etc/handlers/messageHandler.ts";
export { buildHandlerIndexes } from "../etc/handlers/handlerCmd.ts";
export type {
  IncomingMessages,
  IndexedHandlers,
} from "../etc/handlers/handlerCmd.ts";
export type {
  ExtractAction,
  TBaseMessage,
  THandlerAction,
  THandlerContext,
} from "../etc/handlers/type.ts";

export { ACTION_REGISTRY } from "../map/action/actions/registry.ts";

import type { Potion } from "./types.ts";

/** Potions saved in the browser db for `username`. */
export async function loadLocalPotions(username: string): Promise<Potion[]> {
  const { mapDB } = await import("../map/persistence/db/mapWebDatabase.ts");
  return await mapDB.getAllPotions(username);
}
