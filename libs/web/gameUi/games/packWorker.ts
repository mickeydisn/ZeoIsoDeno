/**
 * The saves are packed in this thread: a big town's takes a third of a second, which stopped the page every ten seconds.
 * `packAside` is the page's side: one worker, opened at the first save; when it fails, the page packs by itself again.
 */
import { packed, type Packer } from "./packedStore.ts";

export function packAside(open: () => Worker): Packer {
  let worker: Worker | null = null, broken = false, n = 0;
  const waiting = new Map<number, (stored: string | null) => void>();
  const stop = () => {
    broken = true;
    worker?.terminate();
    for (const done of waiting.values()) done(null);
    waiting.clear();
  };
  return (value) => {
    if (broken) return Promise.resolve(null);
    try {
      if (!worker) {
        worker = open();
        worker.onmessage = (e: MessageEvent<{ id: number; stored: string }>) => {
          waiting.get(e.data.id)?.(e.data.stored);
          waiting.delete(e.data.id);
        };
        worker.onerror = stop;
      }
      const id = ++n;
      return new Promise((done) => {
        waiting.set(id, done);
        worker!.postMessage({ id, value });
      });
    } catch (e) {
      console.warn("Game: the saves are packed by the page", e);
      stop();
      return Promise.resolve(null);
    }
  };
}

/** The thread's side. */
export function servePacking(): void {
  self.onmessage = (e: MessageEvent<{ id: number; value: string }>) => self.postMessage({ id: e.data.id, stored: packed(e.data.value) });
}
