/**
 * The records of the browser's named saves: database "zeoiso-saves". The line of the list and the content are
 * apart (a world is some MB), written in one transaction. "notes" holds what the saves page notes by key.
 */
import type { SaveContent, SaveMeta } from "../../engine/saves/format.ts";

export const SAVES_DB = "zeoiso-saves";

export interface Records {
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

async function within<T>(idb: IDBFactory, stores: string[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => IDBRequest<T>[]): Promise<T[]> {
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
  metas: async () => (await within(idb, ["saves"], "readonly", (tx) => [tx.objectStore("saves").getAll()]))[0] as SaveMeta[],
  content: async (id) => (await within(idb, ["contents"], "readonly", (tx) => [tx.objectStore("contents").get(id)]))[0],
  async put(meta, content) {
    await within<IDBValidKey>(idb, ["saves", "contents"], "readwrite", (tx) => [
      tx.objectStore("saves").put(meta),
      ...content ? [tx.objectStore("contents").put(content, meta.id)] : [],
    ]);
  },
  async remove(id) {
    await within<undefined>(idb, ["saves", "contents"], "readwrite", (tx) => [tx.objectStore("saves").delete(id), tx.objectStore("contents").delete(id)]);
  },
});
