/**
 * The records of the browser's named saves: database "zeoiso-saves". The line of the list and the content are
 * apart (a world is some MB), written in one transaction. "notes" holds what the saves page notes about a row.
 */
import type { SaveContent, SaveMeta } from "../../engine/saves/format.ts";

export const SAVES_DB = "zeoiso-saves";

/** What the saves page keeps about a row: a label, and the server copy it was last the same as. */
export interface Note {
  label?: string;
  /** The server copy of a game in progress (a named save has its own id). */
  id?: string;
  /** Fingerprint both sides had at the last synchronisation. */
  sent?: string;
  /** Game time (s) then: a game gone back far is another one. */
  time?: number;
}

export interface Records {
  notes(): Promise<Record<string, Note>>;
  setNote(key: string, note: Note | undefined): Promise<void>;
  metas(): Promise<SaveMeta[]>;
  content(id: string): Promise<SaveContent | undefined>;
  /** Without content: only the line changes. All or nothing. */
  put(meta: SaveMeta, content?: SaveContent): Promise<void>;
  remove(id: string): Promise<void>;
}

const answer = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

// deno-lint-ignore no-explicit-any
async function within(idb: IDBFactory, stores: string[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => IDBRequest<any>[]): Promise<any[]> {
  const opening = idb.open(SAVES_DB, 1);
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore("saves", { keyPath: "id" });
    opening.result.createObjectStore("contents");
    opening.result.createObjectStore("notes");
  };
  const db = await answer(opening);
  try {
    const tx = db.transaction(stores, mode);
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
    const requests = work(tx);
    await done;
    return requests.map((r) => r.result);
  } finally {
    db.close();
  }
}

export const idbRecords = (idb: IDBFactory = indexedDB): Records => ({
  async notes() {
    const [keys, values] = await within(idb, ["notes"], "readonly", (tx) => [tx.objectStore("notes").getAllKeys(), tx.objectStore("notes").getAll()]) as [string[], Note[]];
    return Object.fromEntries(keys.map((k, i) => [k, values[i]]));
  },
  async setNote(key, note) {
    await within(idb, ["notes"], "readwrite", (tx) => [note ? tx.objectStore("notes").put(note, key) : tx.objectStore("notes").delete(key)]);
  },
  metas: async () => (await within(idb, ["saves"], "readonly", (tx) => [tx.objectStore("saves").getAll()]))[0] as SaveMeta[],
  content: async (id) => (await within(idb, ["contents"], "readonly", (tx) => [tx.objectStore("contents").get(id)]))[0],
  async put(meta, content) {
    await within(idb, ["saves", "contents"], "readwrite", (tx) => [
      tx.objectStore("saves").put(meta),
      ...content ? [tx.objectStore("contents").put(content, meta.id)] : [],
    ]);
  },
  async remove(id) {
    await within(idb, ["saves", "contents"], "readwrite", (tx) => [tx.objectStore("saves").delete(id), tx.objectStore("contents").delete(id)]);
  },
});
