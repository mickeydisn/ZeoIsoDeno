/**
 * The arenas already grown for a game, kept in this browser (IndexedDB, gzipped): the same one asked again is read, not
 * grown. Its key holds the code of the thread, the drawings and all that is asked, so an old map is never served. Whatever
 * goes wrong, there is nothing kept and it is grown.
 */
import type { Packed } from "../pack.ts";
import type { ArenaBlock } from "./types.ts";

const DB = "demo-dungeon:grown", ARENAS = "arenas", USED = "used";
/** Arenas kept at most, about 7 MB each: the one used longest ago goes. */
export const GROWN_KEPT = 6;
/** Ms after which the storage is given up. */
const PATIENCE = 1500;

export interface Grown {
  packed: Packed;
  blocks: ArenaBlock[];
}
type Numbers = Float32Array | Uint32Array | Uint8Array | Int16Array;
const KINDS = { Float32Array, Uint32Array, Uint8Array, Int16Array };
/** The lists of numbers of a packed arena, by where they are: they are most of its size. */
interface Part { grid: boolean; name: string; kind: keyof typeof KINDS; bytes: number }
export interface Record_ { packed: Record<string, unknown> & { grid: Record<string, unknown> }; blocks: ArenaBlock[]; parts: Part[]; gzip: ArrayBuffer }

/** It without what goes from the step before, which nobody saw when it is read: copied, as its own lists are given to the page. */
export function lasting({ lasts, ...p }: Packed): Packed {
  const { corners = p.position.length / 3, index = p.index.length } = lasts ?? {};
  return { ...p, position: p.position.slice(0, corners * 3), color: p.color.slice(0, corners * 4), tile: p.tile.slice(0, corners * 4), index: p.index.slice(0, index), grid: { ...p.grid, level: p.grid.level.slice(), solid: p.grid.solid.slice() } };
}
/** The same as below, of a file: four bytes at a time. */
export function signOfFile(file: ArrayBuffer): string {
  const words = new Uint32Array(file, 0, file.byteLength >> 2), rest = new Uint8Array(file, words.byteLength);
  let a = 0x811c9dc5, b = 0x01000193;
  const mix = (v: number) => (a = Math.imul(a ^ v, 0x01000193), a ^= a >>> 15, b = Math.imul(b + v | 0, 0x5bd1e995) ^ (b >>> 15));
  for (let i = 0; i < words.length; i++) mix(words[i]);
  rest.forEach(mix);
  return `${file.byteLength.toString(36)}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}
/** Two lanes of FNV: tells one text from another. */
export function signOfText(text: string): string {
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193), b = Math.imul(b + c, 0x5bd1e995) ^ (b >>> 15);
  }
  return `${text.length.toString(36)}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}

export async function shrink({ packed, blocks }: Grown): Promise<Record_> {
  const parts: Part[] = [], data: Numbers[] = [];
  const bare = (from: object, grid: boolean) => Object.fromEntries(Object.entries(from).filter(([name, v]) => {
    if (!ArrayBuffer.isView(v)) return true;
    parts.push({ grid, name, kind: v.constructor.name as Part["kind"], bytes: v.byteLength }), data.push(v as Numbers);
    return false;
  }));
  const meta = { ...bare(packed, false), grid: bare(packed.grid, true) };
  const gzip = await new Response(new Blob(data as BlobPart[]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
  return { packed: meta, blocks, parts, gzip };
}
export async function swell({ packed, blocks, parts, gzip }: Record_): Promise<Grown> {
  const all = await new Response(new Blob([gzip]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  if (all.byteLength !== parts.reduce((s, p) => s + p.bytes, 0) || !Array.isArray(blocks)) throw new Error("a kept arena that is not whole");
  const out = { ...packed, grid: { ...packed.grid } } as Record<string, unknown> & { grid: Record<string, unknown> };
  let at = 0;
  for (const { grid, name, kind, bytes } of parts) (grid ? out.grid : out)[name] = new KINDS[kind](all.slice(at, at += bytes));
  return { packed: out as unknown as Packed, blocks };
}

const soon = <T>(what: Promise<T>): Promise<T> => {
  let late: ReturnType<typeof setTimeout>;
  return Promise.race([what, new Promise<T>((_, fail) => late = setTimeout(() => fail(new Error("the storage does not answer")), PATIENCE))]).finally(() => clearTimeout(late));
};
const ask = <T>(r: IDBRequest<T>) => new Promise<T>((done, fail) => (r.onsuccess = () => done(r.result), r.onerror = () => fail(r.error)));
const ended = (t: IDBTransaction) => new Promise<void>((done, fail) => (t.oncomplete = () => done(), t.onerror = t.onabort = () => fail(t.error)));
function database(): Promise<IDBDatabase> {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => [ARENAS, USED].forEach((s) => r.result.createObjectStore(s));
  return soon(ask(r));
}
/** What says when an arena was last used; `same`: this key asks for the arena kept under that one. */
interface Used { at: number; same?: string }

/** The arena kept under this key; null: none, or it cannot be read. */
export async function readGrown(key: string): Promise<Grown | null> {
  try {
    const db = await database();
    try {
      const t = db.transaction([ARENAS, USED], "readwrite"), used = t.objectStore(USED);
      const own = await soon(ask<Used | undefined>(used.get(key)));
      if (!own) return null;
      const at = own.same ?? key, had = await soon(ask<Record_ | undefined>(t.objectStore(ARENAS).get(at)));
      if (!had) return null;
      used.put({ at: Date.now() } satisfies Used, at);
      return await swell(had);
    } finally {
      db.close();
    }
  } catch (e) {
    console.warn(e);
    return null;
  }
}

/** Keeps it under the first key, that the others ask for too. Those of another code (`code` begins each key) go. */
export async function keepGrown(code: string, [key, ...also]: string[], grown: Grown): Promise<void> {
  try {
    const record = await shrink(grown), db = await database();
    try {
      const t = db.transaction([ARENAS, USED], "readwrite"), done = ended(t), arenas = t.objectStore(ARENAS), used = t.objectStore(USED);
      arenas.put(record, key), used.put({ at: Date.now() } satisfies Used, key);
      for (const k of also) used.put({ at: 0, same: key } satisfies Used, k);
      const keys = used.getAllKeys(), all = used.getAll();
      all.onsuccess = () => {
        const list = (keys.result as string[]).map((k, i) => ({ k, ...(all.result as Used[])[i] }));
        const own = list.filter((e) => !e.same && e.k.startsWith(code)).sort((a, b) => b.at - a.at || +(b.k === key) - +(a.k === key));
        const stays = new Set(own.slice(0, GROWN_KEPT).map((e) => e.k));
        for (const { k, same } of list) if (!stays.has(same ?? k)) used.delete(k), arenas.delete(k);
      };
      await done;
    } finally {
      db.close();
    }
  } catch (e) {
    console.warn(e);
  }
}
