/**
 * The worlds of this browser that Iso game and the creation mode of Iso game 2 both open (one IndexedDB each,
 * idbIso1.ts): the list, their names (the labels Game World gives), which one a page opens, and the Web Lock
 * that keeps a world to one page at a time.
 */
import { cleanName, sameName } from "../../engine/saves/names.ts";
import { dbName, iso1Worlds, readRows, writeRows } from "./idbIso1.ts";
import { LocalSaves } from "./localSaves.ts";

export type WorldApp = "iso1" | "creation";
export type Lang = "en" | "fr";

/** These two are always in the list, first, even when nothing was ever changed in them. */
export const FIXED_WORLDS = ["default", "iso2"] as const;
export const APP_WORLD: Record<WorldApp, string> = { iso1: "default", creation: "iso2" };

const FIXED_NAMES: Record<Lang, Record<string, string>> = {
  en: { default: "Main world", iso2: "Creation world" },
  fr: { default: "Monde principal", iso2: "Monde de création" },
};

export const validWorld = (id: unknown): id is string => typeof id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(id);

/** The world a page opens: `?world=`, else the last one of this app if it is still there, else the app's own. */
export function pickWorld(app: WorldApp, search: string, last: string | null, existing: string[]): string {
  const asked = new URLSearchParams(search).get("world");
  if (validWorld(asked)) return asked;
  if (validWorld(last) && ((FIXED_WORLDS as readonly string[]).includes(last) || existing.includes(last))) return last;
  return APP_WORLD[app];
}

export interface World {
  id: string;
  name: string;
  /** Changed tiles. */
  tiles: number;
  /** Last change (ms); absent: never changed. */
  changed?: number;
  current: boolean;
}

export interface WorldsContext {
  ids(): Promise<string[]>;
  facts(id: string): Promise<{ tiles: number; changed?: number }>;
  notes: LocalSaves["notes"];
  setNote: LocalSaves["setNote"];
  make(id: string): Promise<void>;
  drop(id: string): Promise<void>;
}

export function worldsContext(saves = new LocalSaves()): WorldsContext {
  return {
    ids: () => iso1Worlds(),
    async facts(id) {
      const { chunks, deltas } = await readRows(id);
      return { tiles: deltas.length, changed: chunks.length ? chunks.reduce((a, c) => Math.max(a, c.timestamp), 0) : undefined };
    },
    notes: () => saves.notes(),
    setNote: (key, note) => saves.setNote(key, note),
    make: (id) => writeRows(id, { chunks: [], deltas: [], potions: [] }),
    drop: (id) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase(dbName(id));
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error("blocked"));
      }),
  };
}

/** The key of a world's label: the one of its row in Game World (entries.ts). */
export const worldKey = (id: string) => `play:iso1:${id}`;

/** The same list and order for every page: the two fixed worlds, then the others by name. */
export async function listWorlds(c: WorldsContext, current: string | undefined, lang: Lang): Promise<World[]> {
  const found = (await c.ids()).filter(validWorld);
  const notes: Awaited<ReturnType<WorldsContext["notes"]>> = await c.notes().catch(() => ({})); // a browser that refuses the named saves keeps its worlds
  const ids = [...new Set([...FIXED_WORLDS, ...found, ...current ? [current] : []])];
  const worlds = await Promise.all(ids.map(async (id): Promise<World> => ({
    id,
    name: notes[worldKey(id)]?.label ?? FIXED_NAMES[lang][id] ?? id,
    ...(found.includes(id) ? await c.facts(id) : { tiles: 0 }),
    current: id === current,
  })));
  const rank = (w: World) => ((FIXED_WORLDS as readonly string[]).indexOf(w.id) + 1) || 9;
  return worlds.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export type NameProblem = "empty" | "taken";

async function freshName(c: WorldsContext, name: string, lang: Lang, but = ""): Promise<string | NameProblem> {
  const clean = cleanName(name);
  if (!clean) return "empty";
  return (await listWorlds(c, undefined, lang)).some((w) => w.id !== but && sameName(w.name, clean)) ? "taken" : clean;
}

export async function createWorld(c: WorldsContext, name: string, lang: Lang): Promise<{ id: string } | { problem: NameProblem }> {
  const clean = await freshName(c, name, lang);
  if (clean === "empty" || clean === "taken") return { problem: clean };
  const id = `w-${Math.random().toString(36).slice(2, 10)}`;
  await c.make(id);
  await c.setNote(worldKey(id), { label: clean });
  return { id };
}

export async function renameWorld(c: WorldsContext, id: string, name: string, lang: Lang): Promise<NameProblem | undefined> {
  const clean = await freshName(c, name, lang, id);
  if (clean === "empty" || clean === "taken") return clean;
  await c.setNote(worldKey(id), { ...(await c.notes())[worldKey(id)], label: clean });
}

/** Not for the two fixed worlds. The caller has checked that no page holds it. */
export async function eraseWorld(c: WorldsContext, id: string): Promise<void> {
  if ((FIXED_WORLDS as readonly string[]).includes(id)) throw new Error("This world cannot be erased.");
  await c.drop(id);
  await c.setNote(worldKey(id), undefined).catch(() => {});
}

const lockName = (id: string) => `zeoiso-world:${id}`;

/** Keeps the world for this page until it is left. False: another page has it. Without Web Locks: true. */
export function holdWorld(id: string, locks: LockManager | undefined = globalThis.navigator?.locks): Promise<boolean> {
  if (!locks) return Promise.resolve(true);
  const tryIt = () =>
    new Promise<boolean>((resolve) => {
      void locks.request(lockName(id), { ifAvailable: true }, (lock) => {
        resolve(!!lock);
        return lock ? new Promise<never>(() => {}) : undefined;
      });
    });
  // a page being reloaded may let go a moment later
  return tryIt().then((held) => held || new Promise((resolve) => setTimeout(() => resolve(tryIt()), 400)));
}

/** A page (this one too) has this world open. */
export async function worldOpen(id: string, locks: LockManager | undefined = globalThis.navigator?.locks): Promise<boolean> {
  if (!locks) return false;
  return !!(await locks.query()).held?.some((l) => l.name === lockName(id));
}

const lastKey = (app: WorldApp) => `zeoiso.world.${app}`;

/** At the start of a page: which world it opens, and whether it may (held) before any worker touches it. */
export async function openPageWorld(app: WorldApp): Promise<{ id: string; held: boolean }> {
  const id = pickWorld(app, location.search, localStorage.getItem(lastKey(app)), await iso1Worlds().catch(() => []));
  const held = await holdWorld(id);
  if (held) localStorage.setItem(lastKey(app), id);
  return { id, held };
}

/** The address of this page on another world (its other parameters stay). */
export function worldUrl(id: string, href = location.href): string {
  const url = new URL(href);
  url.searchParams.set("world", id);
  return url.href;
}
