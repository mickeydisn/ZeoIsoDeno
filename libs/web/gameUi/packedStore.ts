/**
 * The browser's storage with the big values compressed (pack.ts). Reading and writing stay synchronous,
 * and plain values of older versions are read as they are. A value is only replaced by its packed form
 * after that form has been read back and compared; a write that fails leaves the old value.
 */
import { MARK, pack, unpack } from "./pack.ts";
import type { Store } from "./session.ts";

/** Shorter values are kept as they are (settings, lists, dates). */
export const PACK_FROM = 4000;

export type KeyedStore = Store & { readonly length: number; key(index: number): string | null };

function packed(value: string): string {
  if (value.length < PACK_FROM && !value.startsWith(MARK)) return value;
  const small = pack(value);
  return unpack(small) === value ? small : value;
}

export function packedStore(raw: KeyedStore): KeyedStore {
  // the last value of each key and its stored form: an unchanged save is not unpacked or packed again
  const last = new Map<string, { stored: string; value: string }>();
  return {
    get length() {
      return raw.length;
    },
    key: (i) => raw.key(i),
    getItem(key) {
      const stored = raw.getItem(key);
      if (!stored?.startsWith(MARK)) return stored;
      const seen = last.get(key);
      if (seen?.stored === stored) return seen.value;
      const value = unpack(stored);
      // a damaged value is given as it is: the game sees a broken save and puts it aside, nothing is lost
      if (value === null) return stored;
      last.set(key, { stored, value });
      return value;
    },
    setItem(key, value) {
      const seen = last.get(key);
      const stored = seen?.value === value ? seen.stored : packed(value);
      raw.setItem(key, stored);
      if (stored !== value) last.set(key, { stored, value });
    },
    removeItem(key) {
      last.delete(key);
      raw.removeItem(key);
    },
  };
}

/** Makes room once: the big plain values of this game are rewritten packed. */
export function packOld(raw: KeyedStore): void {
  const keys = Array.from({ length: raw.length }, (_, i) => raw.key(i));
  for (const key of keys) {
    const value = key?.includes("zeoiso-") ? raw.getItem(key) : null;
    if (!key || !value || value.startsWith(MARK) || value.length < PACK_FROM) continue;
    try {
      raw.setItem(key, packed(value));
    } catch (e) {
      console.warn("Game: could not pack an old save", key, e); // the plain one is still there
    }
  }
}

let shared: KeyedStore | null = null;
/** The one store of the game page. */
export function gameStore(): KeyedStore {
  if (!shared) {
    packOld(localStorage);
    shared = packedStore(localStorage);
  }
  return shared;
}
