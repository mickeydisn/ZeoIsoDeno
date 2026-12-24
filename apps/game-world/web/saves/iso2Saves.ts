/**
 * The games of Iso game 2 in this browser, listed without writing anything. The game's own store is not used:
 * it takes the shared prefix and repacks old saves. Pure, on any storage.
 */
import { packedStore, prefixedStore, type KeyedStore } from "../../../../libs/web/gameUi/packedStore.ts";
import { parse } from "@iso-engine/game/save.ts";
import { clockOf } from "@iso-engine/game/clock.ts";
import { typeOf, LAND_TYPES } from "@iso-engine/generator/map/lands.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { SaveSource } from "./source.ts";

/** The same as apps/game-iso2/web/js/play/saves.ts (an app never imports another app). */
export const ISO2_PREFIX = "iso2.";
/** The map the games are played on (apps/game-iso2/web/js/play/main.ts). */
export const ISO2_MAP = "bois-vallee";
const KEY = /^(libre-)?zeoiso-(partie|auto)-(.+)-(\d+)$/;

/** A store that refuses every write, whoever asks. */
export function readOnly(store: KeyedStore): KeyedStore {
  const refuse = () => {
    throw new Error("The World viewer never writes a save");
  };
  return {
    get length() {
      return store.length;
    },
    key: (i) => store.key(i),
    getItem: (k) => store.getItem(k),
    setItem: refuse,
    removeItem: refuse,
  };
}

export const iso2Store = (raw: KeyedStore): KeyedStore => readOnly(packedStore(prefixedStore(readOnly(raw), ISO2_PREFIX)));

/** "Vallée V-4K7M2" from the world id of a save. */
export function landName(worldId: string): string {
  const code = worldId.startsWith(`${ISO2_MAP}-`) ? worldId.slice(ISO2_MAP.length + 1) : worldId;
  const type = LAND_TYPES.find((t) => t.id === typeOf(code));
  return type ? `${type.name} ${code}` : code === "vallee495" ? "First valley" : code;
}

export function gameFacts(s: GameState, rules: Rules | null): string[] {
  const out: string[] = [];
  const age = rules?.ages.find((a) => a.id === s.age)?.name;
  // the rules' own name already says the age
  out.push(age ?? `Age ${s.age}`);
  if (rules) out.push(`Day ${clockOf(s.time, rules.settings, s.clockStart).day + 1}`);
  const n = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  out.push(n(s.placed.length, "building"), n(s.citizens.length, "citizen"));
  if (s.planet) out.push(rules?.planets?.find((p) => p.id === s.planet)?.name ?? s.planet);
  return out;
}

export function listIso2(store: KeyedStore, rules: Rules | null): SaveSource[] {
  const out: SaveSource[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i), m = key?.match(KEY);
    if (!key || !m) continue;
    const [, free, kind, world, slot] = m;
    const text = store.getItem(key);
    if (!text) continue;
    const { state } = parse(text), auto = kind === "auto";
    const facts = state ? gameFacts(state, rules) : ["This save cannot be read"];
    if (free) facts.push("Free play");
    out.push({
      id: `iso2:${key}`,
      game: "iso2",
      name: `${landName(state?.worlds?.home?.world.id ?? world)}${auto ? ` · autosave ${slot}` : ""}`,
      date: auto ? Number(store.getItem(`${key}-date`)) || null : null,
      facts,
      auto,
      read: () => Promise.resolve({ kind: "game", text }),
    });
  }
  // main saves first, then the autosaves, newest first
  return out.sort((a, b) => Number(a.auto) - Number(b.auto) || (b.date ?? 0) - (a.date ?? 0) || a.name.localeCompare(b.name));
}
