/**
 * The games of Iso game 2 in the browser: the same key names and file format as the 3D game,
 * behind the prefix "iso2.", so neither sees nor erases the games of the other. An exported game
 * of one opens in the other (same land, same world id).
 *
 * Import this module before anything that reads a save or a setting: it gives the shared store
 * (GameSession, games(), settings, help, end screen, mini map) its prefix.
 */
import { gameStore, useGamePrefix } from "../../../../../libs/web/gameUi/packedStore.ts";

export const SAVE_PREFIX = "iso2.";

useGamePrefix(SAVE_PREFIX);

/** The store of the game page, asked when needed (a test has no localStorage). */
export const iso2Store = () => gameStore();
