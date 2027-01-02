/**
 * The saves of Iso game 2 in localStorage (apps/game-iso2: prefix "iso2.", packed), read and written with the
 * key names of libs/web/gameUi. One save for each land, and one for the free game of a land.
 */
import type { GameState } from "@iso-engine/game/types.ts";
import { playedTime } from "../../engine/saves/check.ts";
import { LAND_TYPES, typeOf } from "../../engine/generator/map/lands/lands.ts";
import type { Iso2Content, Land } from "../../engine/saves/format.ts";
import { freeStore } from "../gameUi/games/freePlay.ts";
import { games } from "../gameUi/games/games.ts";
import { type KeyedStore, packedStore, prefixedStore } from "../gameUi/games/packedStore.ts";
import { saveIdKey, saveKey, type Store } from "../gameUi/games/session.ts";
import type { BrowserSave } from "./flow.ts";

/** The same values as apps/game-iso2/web/js/play (a test compares them). */
export const ISO2_MAP = "bois-vallee";
export const ISO2_PREFIX = "iso2.";

export const iso2BrowserStore = (raw: KeyedStore = localStorage): KeyedStore => packedStore(prefixedStore(raw, ISO2_PREFIX));

const EXTRAS = { heros: "zeoiso-heros-", livre: "zeoiso-livre-", barre: "zeoiso-barre-" } as const;
type Extra = keyof typeof EXTRAS;

const MAIN = /^(libre-)?zeoiso-partie-(.+)-1$/;

export function landOfId(id: string, free = false): Land {
  const code = id.startsWith(`${ISO2_MAP}-`) ? id.slice(ISO2_MAP.length + 1) : undefined;
  return { id, ...code ? { map: ISO2_MAP, code } : {}, ...free ? { free: true } : {} };
}

/** The land as the menus of the game call it; the first land has the map's own seed as its code. */
export function landName(land: Land): string {
  const sort = LAND_TYPES.find((t) => t.id === typeOf(land.code ?? ""));
  return sort ? `${sort.name} ${land.code}` : "Première vallée";
}

export const iso2Key = (land: Land) => `iso2:${land.free ? "libre:" : ""}${land.id}`;

/** The lands that have a save. */
export function iso2Lands(store: KeyedStore): Land[] {
  const keys = Array.from({ length: store.length }, (_, i) => store.key(i) ?? "");
  return keys.flatMap((k) => {
    const found = MAIN.exec(k);
    return found ? [landOfId(found[2], !!found[1])] : [];
  });
}

/** The character is kept in the store of the game, even for the free game. */
const storeOf = (store: KeyedStore, land: Land, extra?: Extra): Store => (land.free && extra !== "heros" ? freeStore(store) : store);

function value(text: string | null): unknown {
  if (text === null) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Is there anything saved for this land, readable or not? */
export const hasIso2 = (store: KeyedStore, land: Land): boolean => storeOf(store, land).getItem(saveKey(land.id)) !== null;

/** The save of this land, or null (none, or unreadable: it stays where it is). */
export function readIso2(store: KeyedStore, land: Land): BrowserSave | null {
  const save = value(storeOf(store, land).getItem(saveKey(land.id))) as GameState | undefined;
  if (!save || typeof save !== "object") return null;
  const content: Iso2Content = { save: save as unknown as Record<string, unknown> };
  for (const extra of Object.keys(EXTRAS) as Extra[]) {
    const found = value(storeOf(store, land, extra).getItem(EXTRAS[extra] + land.id));
    if (found !== undefined) content[extra] = found;
  }
  const name = `${landName(land)}${land.free ? " (free game)" : ""}`;
  return { key: iso2Key(land), game: "iso2", land, content, name, time: playedTime(save) };
}

/** The id of the named save this game was loaded from or last saved as. */
export const iso2SaveId = (store: KeyedStore, land: Land): string | null => storeOf(store, land).getItem(saveIdKey(land.id));

export function noteIso2SaveId(store: KeyedStore, land: Land, id: string): void {
  try {
    storeOf(store, land).setItem(saveIdKey(land.id), id);
  } catch (e) {
    console.warn("Saves: the name of the game could not be noted", e); // full: the game itself is there
  }
}

/** Writes these values, or none: when one cannot be written (browser full), the old ones are put back and this throws. */
function writeAll(values: { to: Store; key: string; text: string | null }[]): void {
  const put = (to: Store, key: string, text: string | null) => (text === null ? to.removeItem(key) : to.setItem(key, text));
  const old = values.map(({ to, key }) => ({ to, key, text: to.getItem(key) }));
  try {
    for (const { to, key, text } of values) put(to, key, text);
  } catch (e) {
    for (const { to, key } of old) to.removeItem(key); // room first, so that the old values fit again
    for (const { to, key, text } of old) put(to, key, text);
    throw e;
  }
}

/** Puts a save back in the browser, whole or not at all, and makes its land the one "Continuer" takes up. */
export function writeIso2(store: KeyedStore, land: Land, content: Iso2Content): void {
  const extras = (Object.keys(EXTRAS) as Extra[]).map((extra) => {
    const kept = content[extra]; // absent: the one of the game replaced must not stay with this game
    return { to: storeOf(store, land, extra), key: EXTRAS[extra] + land.id, text: kept === undefined ? null : typeof kept === "string" ? kept : JSON.stringify(kept) };
  });
  // another game takes the place: its name is noted again by whoever knows it
  const name = { to: storeOf(store, land), key: saveIdKey(land.id), text: null };
  writeAll([{ to: storeOf(store, land), key: saveKey(land.id), text: JSON.stringify(content.save) }, name, ...extras]);
  if (land.map && land.code) {
    const lands = games(store, land.map, land.code);
    if (land.free) lands.chooseFree(land.code);
    else lands.choose(land.code);
  }
}
