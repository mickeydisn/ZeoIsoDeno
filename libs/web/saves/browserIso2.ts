/**
 * The saves of Iso game 2 in localStorage (apps/game-iso2: prefix "iso2.", packed), read and written with the
 * key names of libs/web/gameUi. One save for each land, and one for the free game of a land.
 */
import type { GameState } from "@iso-engine/game/types.ts";
import { playedTime } from "../../engine/saves/check.ts";
import { LAND_TYPES, typeOf } from "../../engine/generator/map/lands.ts";
import type { Iso2Content, Land } from "../../engine/saves/format.ts";
import { freeStore } from "../gameUi/freePlay.ts";
import { games } from "../gameUi/games.ts";
import { type KeyedStore, packedStore, prefixedStore } from "../gameUi/packedStore.ts";
import { saveKey, type Store } from "../gameUi/session.ts";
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

/** Puts a save back in the browser and makes its land the one "Continuer" takes up. */
export function writeIso2(store: KeyedStore, land: Land, content: Iso2Content): void {
  // the game first: when the browser is full, this throws and nothing has changed
  storeOf(store, land).setItem(saveKey(land.id), JSON.stringify(content.save));
  for (const extra of Object.keys(EXTRAS) as Extra[]) {
    const to = storeOf(store, land, extra), key = EXTRAS[extra] + land.id, kept = content[extra];
    if (kept !== undefined) to.setItem(key, typeof kept === "string" ? kept : JSON.stringify(kept));
  }
  if (land.map && land.code) {
    const lands = games(store, land.map, land.code);
    if (land.free) lands.chooseFree(land.code);
    else lands.choose(land.code);
  }
}
