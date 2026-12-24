/**
 * The worlds of the map engine kept in this browser (IndexedDB, iso-game/map/persistence), read only.
 * `indexedDB.open` creates a missing db and a higher version upgrades it: only listed dbs are opened,
 * without a version, in "readonly" transactions.
 */
import { WEB_DB_NAME } from "@iso-engine/world/const.ts";
import { deltaData } from "@iso-engine/world/model.ts";
import type { TileDelta } from "@iso-engine/world/types.ts";

/** The part of `indexedDB` used (tests give their own). */
export type Idb = Pick<IDBFactory, "databases" | "open">;

export interface BrowserWorld {
  db: string;
  /** "default", "iso2"... */
  world: string;
  date: number | null;
  tiles: number;
  chunks: number;
}

const done = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

/** Opens a db that exists. Should it be gone meanwhile, the creation is aborted. */
function openExisting(idb: Idb, name: string): Promise<IDBDatabase> {
  const request = idb.open(name);
  request.onupgradeneeded = () => request.transaction?.abort();
  return done(request);
}

async function inDb<T>(idb: Idb, name: string, read: (db: IDBDatabase) => Promise<T>): Promise<T | null> {
  const db = await openExisting(idb, name);
  try {
    if (!db.objectStoreNames.contains("MapDeltas") || !db.objectStoreNames.contains("MapChunks")) return null;
    return await read(db);
  } finally {
    db.close();
  }
}

const store = (db: IDBDatabase, name: string) => db.transaction(name, "readonly").objectStore(name);

export async function listBrowserWorlds(idb: Idb): Promise<BrowserWorld[]> {
  const out: BrowserWorld[] = [];
  for (const { name } of await idb.databases()) {
    if (!name || (name !== WEB_DB_NAME && !name.startsWith(`${WEB_DB_NAME}__`))) continue;
    const found = await inDb(idb, name, async (db) => {
      const tiles = await done(store(db, "MapDeltas").count());
      const chunks = await done(store(db, "MapChunks").getAll()) as { timestamp?: number }[];
      const date = chunks.reduce((d, c) => Math.max(d, c.timestamp ?? 0), 0) || null;
      return { db: name, world: name === WEB_DB_NAME ? "default" : name.slice(WEB_DB_NAME.length + 2), date, tiles, chunks: chunks.length };
    });
    if (found) out.push(found);
  }
  return out.sort((a, b) => a.world.localeCompare(b.world));
}

export async function readBrowserTiles(idb: Idb, name: string): Promise<TileDelta[]> {
  if (!(await idb.databases()).some((d) => d.name === name)) throw new Error(`The database ${name} no longer exists`);
  return await inDb(idb, name, async (db) => {
    const rows = await done(store(db, "MapDeltas").getAll()) as { x: number; y: number; data: unknown }[];
    return rows.map((r) => ({ x: r.x, y: r.y, data: deltaData(r.data) }));
  }) ?? [];
}
