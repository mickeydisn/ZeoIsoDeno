/** Tiny IndexedDB key/value store (keeps structured-cloneable values, e.g. directory handles). */

export interface KvStore {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
}

export function createKvStore(dbName: string, storeName = "kv"): KvStore {
  const open = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(dbName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(storeName);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

  return {
    async get<T>(key: string): Promise<T | undefined> {
      const db = await open();
      try {
        return await new Promise<T | undefined>((resolve, reject) => {
          const request = db.transaction(storeName, "readonly").objectStore(storeName).get(key);
          request.onsuccess = () => resolve(request.result as T | undefined);
          request.onerror = () => reject(request.error);
        });
      } finally {
        db.close();
      }
    },
    async set(key: string, value: unknown): Promise<void> {
      const db = await open();
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).put(value, key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      } finally {
        db.close();
      }
    },
  };
}
