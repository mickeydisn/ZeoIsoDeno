/**
 * The IndexedDB of an Iso game world (iso-game/map/persistence/db/mapWebDatabase.ts). Reading never creates
 * or upgrades a database. Writing (to play a file) makes the same schema as the game; a test compares them.
 */
import { WEB_DB_NAME, WEB_DB_VERSION } from "../../engine/world/const.ts";

export const ISO1_STORES = [
  { name: "MapChunks", options: { keyPath: "id" }, indexes: ["cx", "cy", "timestamp"] },
  { name: "MapDeltas", options: { keyPath: "id", autoIncrement: true }, indexes: ["chunkId", "cx", "cy", "timestamp"] },
  { name: "PotionInventory", options: { keyPath: "id" }, indexes: ["username"] },
] as const;

export const dbName = (world: string) => (world === "default" ? WEB_DB_NAME : `${WEB_DB_NAME}__${world}`);

/** The worlds this browser holds (the world of Iso game 2's map tools is not a world of Iso game). */
export async function iso1Worlds(idb: IDBFactory = indexedDB): Promise<string[]> {
  if (!idb.databases) return [];
  return (await idb.databases()).flatMap(({ name }) => {
    if (name === WEB_DB_NAME) return ["default"];
    const world = name?.startsWith(`${WEB_DB_NAME}__`) ? name.slice(WEB_DB_NAME.length + 2) : "";
    return world && world !== "iso2" ? [world] : [];
  });
}

export interface ChunkRow {
  id: string;
  cx: number;
  cy: number;
  timestamp: number;
}
export interface DeltaRow {
  chunkId: string;
  cx: number;
  cy: number;
  x: number;
  y: number;
  data: Record<string, unknown>;
  timestamp: number;
}
export interface Iso1Rows {
  chunks: ChunkRow[];
  deltas: DeltaRow[];
  potions: Record<string, unknown>[];
}

const answer = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** Everything of a world that exists; empty when it does not. */
export async function readRows(world: string, idb: IDBFactory = indexedDB): Promise<Iso1Rows> {
  const rows: Iso1Rows = { chunks: [], deltas: [], potions: [] };
  if (!(await iso1Worlds(idb)).includes(world)) return rows;
  const request = idb.open(dbName(world)); // no version: what is there is read as it is
  request.onupgradeneeded = () => request.transaction?.abort();
  const db = await answer(request);
  try {
    const all = async (name: string) => db.objectStoreNames.contains(name) ? await answer(db.transaction(name, "readonly").objectStore(name).getAll()) : [];
    rows.chunks = await all("MapChunks");
    rows.deltas = await all("MapDeltas");
    rows.potions = await all("PotionInventory");
  } finally {
    db.close();
  }
  return rows;
}

/** The world becomes exactly these rows, in one transaction: all of it, or nothing. */
export async function writeRows(world: string, rows: Iso1Rows, idb: IDBFactory = indexedDB): Promise<void> {
  const request = idb.open(dbName(world), WEB_DB_VERSION);
  request.onupgradeneeded = () => {
    for (const { name, options, indexes } of ISO1_STORES) {
      if (request.result.objectStoreNames.contains(name)) continue;
      const made = request.result.createObjectStore(name, options);
      for (const index of indexes) made.createIndex(index, index, { unique: false });
    }
  };
  const db = await answer(request);
  try {
    const tx = db.transaction(ISO1_STORES.map((s) => s.name), "readwrite");
    const put = (name: string, list: object[]) => {
      const store = tx.objectStore(name);
      store.clear();
      for (const row of list) store.put(row);
    };
    put("MapChunks", rows.chunks);
    put("MapDeltas", rows.deltas);
    put("PotionInventory", rows.potions);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
