/// <reference lib="webworker" />
import type { Packed } from "../pack.ts";

/** Sends a made map from a worker to the page; its arrays are handed over, not copied. */
export const send = (p: Packed) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(p, [p.position.buffer, p.color.buffer, p.tile.buffer, p.index.buffer, p.grid.level.buffer, p.grid.solid.buffer]);
