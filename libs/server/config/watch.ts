/**
 * The disk watcher of the config store (store.ts): waits until a config stays still (an editor
 * writes in several steps), then tells the store to read it again.
 */

export interface WatchOptions<T> {
  /** The folders watched (they must exist). */
  dirs: string[];
  /** How long a config must stay still before it is read (ms). */
  delay: number;
  /** Awaited before the first event is handled. */
  ready: Promise<void>;
  /** The config a changed path belongs to, with the key its events are gathered by; null: not a config. */
  at(path: string): { key: string; config: T } | null;
  changed(config: T): Promise<void>;
}

/** Starts watching; returns what stops it. */
export function watchConfigs<T>(o: WatchOptions<T>): () => void {
  const watcher = Deno.watchFs(o.dirs, { recursive: true });
  const pending = new Map<string, ReturnType<typeof setTimeout>>();
  void (async () => {
    await o.ready.catch((e) => console.error("config store: scan failed:", e));
    for await (const event of watcher) {
      for (const path of event.paths) {
        const found = o.at(path);
        if (!found) continue;
        const { key, config } = found;
        clearTimeout(pending.get(key));
        pending.set(
          key,
          setTimeout(() => {
            pending.delete(key);
            o.changed(config).catch((e) => console.error(`config store: ${key}:`, e));
          }, o.delay),
        );
      }
    }
  })();
  return () => {
    watcher.close();
    for (const t of pending.values()) clearTimeout(t);
    pending.clear();
  };
}
