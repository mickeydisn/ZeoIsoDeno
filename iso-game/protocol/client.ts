/**
 * The engine code the web app runs on the main thread. Nothing else of the
 * engine is imported by the page.
 *
 * - the message bus (generic, no game state);
 * - the action catalog (its `meta` builds the craft-potion form);
 * - a read of the local potion db, used by the potion list before the
 *   worker has synced (to replace by a worker query later).
 */
export { MessageHandler } from "../core/bus/messageHandler.ts";
export { buildHandlerIndexes } from "../core/bus/handlerCmd.ts";
export type {
  IncomingMessages,
  IndexedHandlers,
} from "../core/bus/handlerCmd.ts";
export type {
  ExtractAction,
  TBaseMessage,
  THandlerAction,
  THandlerContext,
} from "../core/bus/type.ts";

import { ACTION_REGISTRY as MAP_ACTIONS } from "@iso-engine/map/actions/actions/registry.ts";
import { GAME_ACTIONS } from "../map/gameActions.ts";

/** Every action a potion can run (the shared map ones and the game's). */
export const ACTION_REGISTRY = [...MAP_ACTIONS, ...GAME_ACTIONS];

import type { Potion } from "./types.ts";

/** Potions saved in the browser db for `username`. */
export async function loadLocalPotions(username: string): Promise<Potion[]> {
  const { mapDB } = await import("../map/persistence/db/mapWebDatabase.ts");
  return await mapDB.getAllPotions(username);
}

/** The "wood x 5" lines of a text box, read and written (the box editor). */
export { formatStacks, parseStacks } from "../map/object/bag.ts";
