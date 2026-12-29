/// <reference lib="webworker" />
/** Makes a research quarter in this thread, step by step, as packWorker.ts does the other places. */
import type { Packed, Stood, Wanted } from "../pack.ts";
import { packQuarter } from "../pack.ts";
import { STEPS } from "../growths.ts";
import type { QuarterId } from "./quarters.ts";
import { drawings, growQuarter, type Kits, quarterStage } from "./stage.ts";

const send = (p: Packed) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(p, [p.position.buffer, p.color.buffer, p.tile.buffer, p.index.buffer, p.grid.level.buffer, p.grid.solid.buffer]);

self.onmessage = async ({ data: { seed, size, relief, kits, ...w } }: MessageEvent<Wanted & { kits: string }>) => {
  try {
    const id = w.id as QuarterId, got = await fetch(kits);
    if (!got.ok) throw new Error(`les dessins du quartier manquent (${got.status})`);
    const draw = drawings(id, await got.json() as Kits), wanted = STEPS.fire[size];
    let stood: Stood | undefined, step = 0;
    for (const grown of growQuarter(id, seed, size, relief)) {
      const made = packQuarter(id, quarterStage(id, seed, grown, draw), seed, size, stood);
      stood = made.stood;
      send({ ...made.packed, grows: { step: step++, wanted } });
    }
  } catch (e) {
    // (what is thrown in an async handler never reaches `onerror` by itself)
    setTimeout(() => { throw e; });
  }
};
