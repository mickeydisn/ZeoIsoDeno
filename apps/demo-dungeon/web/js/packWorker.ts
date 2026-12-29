/// <reference lib="webworker" />
/** Makes a dungeon in this thread: a few seconds for a large one. */
import { packDungeon, type Wanted } from "./pack.ts";

self.onmessage = (e: MessageEvent<Wanted>) => {
  const p = packDungeon(e.data);
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(p, [p.position.buffer, p.color.buffer, p.tile.buffer, p.index.buffer, p.grid.level.buffer, p.grid.solid.buffer]);
};
