/// <reference lib="webworker" />
/** Makes a quarter of « La grande fête » in this thread, step by step, as haul/haulWorker.ts does the deliveries. */
import type { Kits } from "../fire/stage.ts";
import { type Packed, packFeast, type Stood, type Wanted } from "../pack.ts";
import { STEPS } from "../growths.ts";
import type { FeastId } from "./places.ts";
import { feastDrawings, feastStage, growFeast } from "./stage.ts";

const send = (p: Packed) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(p, [p.position.buffer, p.color.buffer, p.tile.buffer, p.index.buffer, p.grid.level.buffer, p.grid.solid.buffer]);

self.onmessage = async ({ data: { seed, size, relief, from, ...w } }: MessageEvent<Wanted & { from: string }>) => {
  try {
    const id = w.id as FeastId, got = await fetch(from);
    if (!got.ok) throw new Error(`les dessins manquent (${got.status})`);
    const draw = feastDrawings(id, (await got.json() as { kits: Kits }).kits), wanted = STEPS.feast[size];
    let stood: Stood | undefined, step = 0;
    for (const grown of growFeast(id, seed, size, relief)) {
      const made = packFeast(id, feastStage(id, seed, grown, draw), seed, size, stood);
      stood = made.stood;
      send({ ...made.packed, grows: { step: step++, wanted } });
    }
  } catch (e) {
    // (what is thrown in an async handler never reaches `onerror` by itself)
    setTimeout(() => { throw e; });
  }
};
