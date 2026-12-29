/// <reference lib="webworker" />
/** Makes a map of « Livraison chrono » in this thread, step by step, as fire/quarterWorker.ts does the research quarters. */
import type { Kits } from "../fire/stage.ts";
import { type Packed, packHaul, type Stood, type Wanted } from "../pack.ts";
import type { Book } from "./book.ts";
import { HAUL_STEPS, type HaulId } from "./places.ts";
import { growHaul, haulDrawings, haulStage } from "./stage.ts";

const send = (p: Packed) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(p, [p.position.buffer, p.color.buffer, p.tile.buffer, p.index.buffer, p.grid.level.buffer, p.grid.solid.buffer]);

self.onmessage = async ({ data: { seed, size, relief, from, ...w } }: MessageEvent<Wanted & { from: string }>) => {
  try {
    const id = w.id as HaulId, got = await fetch(from);
    if (!got.ok) throw new Error(`les dessins ou les recettes manquent (${got.status})`);
    const { kits, book } = await got.json() as { kits: Kits; book: Book }, draw = haulDrawings(id, kits), wanted = HAUL_STEPS[size];
    let stood: Stood | undefined, step = 0;
    for (const grown of growHaul(id, seed, size, relief)) {
      const made = packHaul(id, haulStage(id, seed, grown, draw), seed, size, book, stood);
      stood = made.stood;
      send({ ...made.packed, grows: { step: step++, wanted } });
    }
  } catch (e) {
    // (what is thrown in an async handler never reaches `onerror` by itself)
    setTimeout(() => { throw e; });
  }
};
