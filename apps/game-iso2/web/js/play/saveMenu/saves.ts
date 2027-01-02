/**
 * The games of Iso game 2 in the browser: the same key names and file format as the 3D game,
 * behind the prefix "iso2.", so neither sees nor erases the games of the other. An exported game
 * of one opens in the other (same land, same world id).
 *
 * Import this module before anything that reads a save or a setting: it gives the shared store
 * (GameSession, games(), settings, help, end screen, mini map) its prefix.
 */
import { packAside } from "../../../../../../libs/web/gameUi/games/packWorker.ts";
import { gameStore, useGamePrefix, usePacker } from "../../../../../../libs/web/gameUi/games/packedStore.ts";
import { SETTINGS_KEY, type SettingsStore, useFirstFps } from "../../../../../../libs/web/gameUi/games/settings.ts";

export const SAVE_PREFIX = "iso2.";

useGamePrefix(SAVE_PREFIX);
// the page is bundled into one file, so a worker's address is given whole, not beside the module that asks
usePacker(packAside(() => new Worker(new URL("/game-iso2/js/play/saveMenu/packWorker.ts", import.meta.url), { type: "module" })));

/**
 * Most pictures a second at first (the people alone never ask for more than 30, pacer.ts). The settings kept had 30, which
 * was not held while walking: kept now, it would halve them. It is raised once, then the choice stays.
 */
const FPS = 60, FPS_KEY = "zeoiso-fps-max";
useFirstFps(FPS);

export function firstFps(store: SettingsStore): void {
  try {
    if (store.getItem(FPS_KEY)) return;
    const text = store.getItem(SETTINGS_KEY), kept = text === null ? null : JSON.parse(text);
    if (kept?.fps === 30) store.setItem(SETTINGS_KEY, JSON.stringify({ ...kept, fps: FPS }));
    store.setItem(FPS_KEY, "1");
  } catch (e) {
    console.warn("Settings: the pictures a second stay as they were", e);
  }
}

/** The store of the game page, asked when needed (a test has no localStorage). */
export const iso2Store = () => {
  const store = gameStore();
  firstFps(store);
  return store;
};
