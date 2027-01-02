/// <reference lib="dom" />
/**
 * The rendered sounds kept in the browser (IndexedDB) from one launch to the next. The key is made of the recipe itself
 * and of RENDER_VERSION: a recipe changed in the Workshop is rendered again, the others never are. A browser that
 * refuses to keep them only renders them again.
 */
import { type Clip, RENDER_VERSION } from "./render.ts";

export interface ClipStore {
  get(key: string): Promise<Clip | undefined>;
  put(key: string, clip: Clip): Promise<void>;
}

/** Bytes kept: past it the sounds not used for the longest time go. */
const MOST = 150e6;
const DAY = 86_400_000;

/** A short name for a recipe: the same words give the same name. */
export function clipKey(asked: unknown): string {
  const text = JSON.stringify(asked);
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761), b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${RENDER_VERSION}:${text.length}:${(b >>> 0).toString(36)}${(a >>> 0).toString(36)}`;
}

export const clipArrays = (c: Clip): Float32Array[] => [...c.data, ...c.right ?? []];
export const clipBytes = (c: Clip): number => clipArrays(c).reduce((n, d) => n + d.byteLength, 0);

/** Keeps nothing. */
const NOWHERE: ClipStore = { get: () => Promise.resolve(undefined), put: () => Promise.resolve() };

/** `used`: the day each one was last asked for, apart, so a look writes a few bytes and not the sound. */
interface Used {
  at: number;
  bytes: number;
}

class BrowserClips implements ClipStore {
  private db: Promise<IDBDatabase> | null = null;
  private tidied = false;

  private open(): Promise<IDBDatabase> {
    return this.db ??= new Promise((resolve, reject) => {
      const ask = indexedDB.open("zeoiso-sounds", 1);
      ask.onupgradeneeded = () => (ask.result.createObjectStore("clips"), ask.result.createObjectStore("used"));
      ask.onsuccess = () => resolve(ask.result);
      ask.onerror = () => reject(ask.error);
    });
  }

  async get(key: string): Promise<Clip | undefined> {
    const db = await this.open(), t = db.transaction(["clips", "used"]);
    const [clip, used] = await Promise.all([done<Clip | undefined>(t.objectStore("clips").get(key)), done<Used | undefined>(t.objectStore("used").get(key))]);
    if (clip && Date.now() - (used?.at ?? 0) > DAY) db.transaction("used", "readwrite").objectStore("used").put({ at: Date.now(), bytes: clipBytes(clip) }, key);
    return clip;
  }

  async put(key: string, clip: Clip): Promise<void> {
    const db = await this.open(), t = db.transaction(["clips", "used"], "readwrite");
    t.objectStore("clips").put(clip, key), t.objectStore("used").put({ at: Date.now(), bytes: clipBytes(clip) }, key);
    await new Promise<void>((ok, no) => (t.oncomplete = () => ok(), t.onerror = t.onabort = () => no(t.error)));
    if (!this.tidied) this.tidied = true, await this.tidy(db);
  }

  private async tidy(db: IDBDatabase): Promise<void> {
    const t = db.transaction(["clips", "used"], "readwrite"), used = t.objectStore("used");
    const [keys, rows] = await Promise.all([done(used.getAllKeys()), done<Used[]>(used.getAll())]);
    for (const key of tooMany(rows.map((r, i) => ({ ...r, key: keys[i] as string })), MOST)) t.objectStore("clips").delete(key), used.delete(key);
  }
}

/** The oldest ones past `most` bytes. */
export function tooMany(rows: (Used & { key: string })[], most: number): string[] {
  let bytes = 0;
  return rows.toSorted((a, b) => b.at - a.at).filter((r) => (bytes += r.bytes) > most).map((r) => r.key);
}

const done = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => (r.onsuccess = () => ok(r.result), r.onerror = () => no(r.error)));

export const browserClips = (): ClipStore => typeof indexedDB === "undefined" ? NOWHERE : new BrowserClips();
