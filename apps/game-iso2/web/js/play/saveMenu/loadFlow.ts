/**
 * Puts a save file in the browser under the running game, without the game writing over it, and without
 * losing the game when that fails.
 */
import { type GameSession, saveKey, type Store } from "../../../../../../libs/web/gameUi/games/session.ts";
import type { GameSaves, Loaded } from "../../../../../../libs/web/saves/gameSaves.ts";

/** The part of the game (GameIso) that is used. */
export interface Running {
  session: GameSession | null;
}

export class NotWritten extends Error {}

export type Outcome =
  | { status: "loaded"; loaded: Loaded }
  /** The game in progress is as it was, and goes on being saved. */
  | { status: "failed"; error: unknown }
  /** It failed after the browser's save of the running game was replaced: the page must be opened again. */
  | { status: "replaced"; error: unknown };

/** `store`: the store the running game is saved in (the free game has its own). */
export async function loadInto(game: Running, saves: Pick<GameSaves, "load">, id: string, store: Store, keptName?: string): Promise<Outcome> {
  const session = game.session;
  if (session && !session.save()) return { status: "failed", error: new NotWritten() };
  const key = session && saveKey(session.worldId), before = key ? store.getItem(key) : null;
  // put away as `forget()` does, but kept: the world stays drawn, and it comes back if the load fails
  game.session = null;
  try {
    return { status: "loaded", loaded: await saves.load(id, { keptName }) };
  } catch (error) {
    if (key && store.getItem(key) !== before) return { status: "replaced", error };
    game.session = session;
    return { status: "failed", error };
  }
}
