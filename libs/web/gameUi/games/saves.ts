/**
 * Rotating autosaves and game files. Pure: no page, no scene, so it is tested without a browser.
 * A slot and an exported file hold the same text as the main save (`serialize`), so any of them
 * loads with the same `parse`, old versions included.
 */
import { parse } from "@iso-engine/game/saves/save.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import type { Store } from "./session.ts";
import { ownSave } from "./packedStore.ts";

/** One autosave every 2 minutes of play, in 3 slots used in turn (the oldest is replaced). */
export const AUTO_EVERY = 120;
export const AUTO_SLOTS = 3;
/** A file bigger than this is not a game save. */
export const FILE_MAX = 10_000_000;

export const autoKey = (worldId: string, slot: number) => `zeoiso-auto-${worldId}-${slot}`;
const dateKey = (worldId: string, slot: number) => `${autoKey(worldId, slot)}-date`;
const SLOTS = Array.from({ length: AUTO_SLOTS }, (_, i) => i + 1);

export interface AutoSave {
  slot: number;
  /** When it was written (ms since 1970). */
  date: number;
  state: GameState;
}

/** The autosaves that load, the newest first. */
export function listAuto(store: Store, worldId: string): AutoSave[] {
  const out: AutoSave[] = [];
  for (const slot of SLOTS) {
    const text = store.getItem(autoKey(worldId, slot));
    const { state } = text ? checkSave(text, worldId) : { state: null };
    if (state) out.push({ slot, date: Number(store.getItem(dateKey(worldId, slot))) || 0, state });
  }
  return out.sort((a, b) => b.date - a.date);
}

/** Writes `text` in an empty slot, else in the oldest one. Returns the slot. */
export function writeAuto(store: Store, worldId: string, text: string, now = Date.now()): number {
  const age = (slot: number) => (store.getItem(autoKey(worldId, slot)) ? Number(store.getItem(dateKey(worldId, slot))) || 0 : -1);
  const slot = SLOTS.reduce((a, b) => (age(b) < age(a) ? b : a));
  store.setItem(autoKey(worldId, slot), text);
  store.setItem(dateKey(worldId, slot), String(now));
  return slot;
}

/** Frees the oldest autosave (the browser is full). False: there was none left. */
export function dropAuto(store: Store, worldId: string): boolean {
  const oldest = listAuto(store, worldId).at(-1)?.slot ?? SLOTS.find((s) => store.getItem(autoKey(worldId, s)));
  if (!oldest) return false;
  store.removeItem(autoKey(worldId, oldest));
  store.removeItem(dateKey(worldId, oldest));
  return true;
}

/** Frees an autosave of another game, the last way to make room. False: there is none. */
export function dropOtherAuto(store: Store): boolean {
  for (let i = 0; i < (store.length ?? 0); i++) {
    const key = store.key?.(i);
    if (!key || !ownSave(key, "auto-") || key.endsWith("-date")) continue;
    store.removeItem(key);
    store.removeItem(`${key}-date`);
    return true;
  }
  return false;
}

/** A save text for this world: its state, or why it is refused (a sentence for the player). */
export function checkSave(text: string, worldId: string): { state: GameState; error: "" } | { state: null; error: string } {
  const no = (error: string) => ({ state: null, error });
  if (text.length > FILE_MAX) return no("Ce fichier est trop gros pour être une partie ZeoIso.");
  const { state, problems } = parse(text);
  if (problems.some((p) => p.startsWith("the save is from a newer game"))) {
    return no("Cette partie vient d'une version plus récente du jeu : elle ne peut pas être chargée ici.");
  }
  if (!state || problems.length) return no("Ce fichier est abîmé ou n'est pas une partie ZeoIso : il n'a pas été chargé.");
  if (state.world.id !== worldId) return no(`Cette partie appartient à un autre monde (« ${state.world.id} ») : elle n'a pas été chargée.`);
  return { state, error: "" };
}

/** The name of an exported game: zeoiso-<world>-2026-12-22-14h05.json */
export function fileName(worldId: string, date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  return `zeoiso-${worldId.replace(/[^\p{L}\p{N}_-]+/gu, "_")}-${day}-${two(date.getHours())}h${two(date.getMinutes())}.json`;
}
