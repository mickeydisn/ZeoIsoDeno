/**
 * The browser's storage with the big values compressed (pack.ts). Reading and writing stay synchronous,
 * and plain values of older versions are read as they are. A value is only replaced by its packed form
 * after that form has been read back and compared; a write that fails leaves the old value.
 */
import { isPacked, pack, unpack } from "./pack.ts";
import type { Store } from "./session.ts";

/** Shorter values are kept as they are (settings, lists, dates). */
export const PACK_FROM = 4000;

export type KeyedStore = Store & { readonly length: number; key(index: number): string | null };

/** Packs a value in another thread; null: it could not. */
export type Packer = (value: string) => Promise<string | null>;

export function packed(value: string): string {
  if (value.length < PACK_FROM && !isPacked(value)) return value;
  const small = pack(value);
  return unpack(small) === value ? small : value;
}

export function packedStore(raw: KeyedStore, packer?: Packer): KeyedStore {
  // the last value of each key and its stored form: an unchanged save is not unpacked or packed again
  const last = new Map<string, { stored: string; value: string }>();
  // the last value packed beside the page, for the keys it is written under
  let ready: { stored: string; value: string } | null = null;
  return {
    ...(packer ? { prepare: async (value: string) => {
      const stored = await packer(value);
      if (stored !== null) ready = { stored, value };
      return stored !== null;
    } } : {}),
    get length() {
      return raw.length;
    },
    key: (i) => raw.key(i),
    getItem(key) {
      const stored = raw.getItem(key);
      if (!stored || !isPacked(stored)) return stored;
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
      const stored = seen?.value === value ? seen.stored : ready?.value === value ? ready.stored : packed(value);
      raw.setItem(key, stored);
      if (stored !== value) last.set(key, { stored, value });
    },
    removeItem(key) {
      last.delete(key);
      raw.removeItem(key);
    },
  };
}

/** A key of a save of this game: never one of another game of the same site, which has its prefix first. */
export const ownSave = (key: string, kind = ""): boolean => key.startsWith(`zeoiso-${kind}`) || key.startsWith(`libre-zeoiso-${kind}`);

/**
 * The part of a storage whose keys start with `prefix`, seen without it: a second game of the
 * same site keeps the same key names, and neither lists nor removes what the other wrote.
 */
export function prefixedStore(raw: KeyedStore, prefix: string): KeyedStore {
  const keys = () => Array.from({ length: raw.length }, (_, i) => raw.key(i)).filter((k): k is string => !!k?.startsWith(prefix));
  return {
    get length() {
      return keys().length;
    },
    key: (i) => keys()[i]?.slice(prefix.length) ?? null,
    getItem: (key) => raw.getItem(prefix + key),
    setItem: (key, value) => raw.setItem(prefix + key, value),
    removeItem: (key) => raw.removeItem(prefix + key),
  };
}

/** Makes room once: the big plain values of this game are rewritten packed. */
export function packOld(raw: KeyedStore): void {
  const keys = Array.from({ length: raw.length }, (_, i) => raw.key(i));
  for (const key of keys) {
    const value = key && ownSave(key) ? raw.getItem(key) : null;
    if (!key || !value || isPacked(value) || value.length < PACK_FROM) continue;
    try {
      raw.setItem(key, packed(value));
    } catch (e) {
      console.warn("Game: could not pack an old save", key, e); // the plain one is still there
    }
  }
}

let shared: KeyedStore | null = null;
let prefix = "";

/** A page with its own games (Iso game 2) says it before anything reads them. The 3D game has no prefix. */
export function useGamePrefix(own: string): void {
  if (shared && own !== prefix) throw new Error("useGamePrefix: the game store is already in use");
  prefix = own;
}

/** A page that has a thread to pack in says it before anything reads the store. */
export function usePacker(own: Packer): void {
  packer = own;
}
let packer: Packer | undefined;

/** The one store of the game page. */
export function gameStore(): KeyedStore {
  if (!shared) {
    const own = prefix ? prefixedStore(localStorage, prefix) : localStorage;
    packOld(own);
    shared = packedStore(own, packer);
  }
  return shared;
}
