/**
 * The games kept side by side in the browser, one for each land (its code, lands.ts). The land of the older
 * saves has the seed of the map read as its code: nothing of them is moved or rewritten. Pure, on a `Store`.
 *
 *   zeoiso-carte-<map>    the land of the game in progress ("Continuer"); absent: the first map
 *   zeoiso-carte-libre-<map>  the land of the free game ("Tout débloqué"); absent: the current one
 *   zeoiso-cartes-<map>   the lands played (the save of each is under its world id, `<map>-<code>`)
 */
import { parse } from "@iso-engine/game/saves/save.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { AUTO_SLOTS, autoKey } from "./saves.ts";
import { saveIdKey, saveKey, type Store } from "./session.ts";

export interface SavedGame {
  code: string;
  state: GameState;
}

export function games(store: Store, map: string, first: string) {
  const current = `zeoiso-carte-${map}`, index = `zeoiso-cartes-${map}`;
  const id = (code: string) => `${map}-${code}`;
  const free = `zeoiso-carte-libre-${map}`;
  const codes = (): string[] => {
    let listed: unknown = [];
    try {
      listed = JSON.parse(store.getItem(index) ?? "[]");
    } catch { /* a broken list: the first map and the current one are still found */ }
    const all = [first, store.getItem(current), ...(Array.isArray(listed) ? listed : [])];
    return [...new Set(all.filter((c): c is string => typeof c === "string"))];
  };
  return {
    current: (): string => store.getItem(current) ?? first,
    freeCurrent: (): string => store.getItem(free) ?? store.getItem(current) ?? first,
    /** A free game has its own land: the game in progress keeps its own. */
    chooseFree(code: string): void {
      try {
        store.setItem(free, code);
      } catch (e) {
        console.warn("Game: the land could not be noted", e);
      }
    },
    /** Is there a game on this land already? A new one must not write over it. */
    taken: (code: string): boolean => store.getItem(saveKey(id(code))) !== null,
    /** This land is the one played from now on. */
    choose(code: string): void {
      try {
        store.setItem(index, JSON.stringify([...new Set([...codes(), code])]));
        store.setItem(current, code);
      } catch (e) {
        console.warn("Game: the land could not be noted", e); // full: the save says it to the player
      }
    },
    list(): SavedGame[] {
      return codes().flatMap((code) => {
        const text = store.getItem(saveKey(id(code)));
        const state = text ? parse(text).state : null;
        return state ? [{ code, state }] : [];
      });
    },
    /** Only when the player says so: the game and its autosaves of this land. */
    erase(code: string): void {
      store.removeItem(saveKey(id(code)));
      store.removeItem(saveIdKey(id(code)));
      for (let slot = 1; slot <= AUTO_SLOTS; slot++) {
        store.removeItem(autoKey(id(code), slot));
        store.removeItem(`${autoKey(id(code), slot)}-date`);
      }
    },
  };
}
