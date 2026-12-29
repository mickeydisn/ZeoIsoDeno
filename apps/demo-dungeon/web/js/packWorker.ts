/// <reference lib="webworker" />
/**
 * Makes a dungeon or an outpost in this thread, a few seconds for a large one: each of its steps is sent as soon as it is
 * made, up to the size asked for.
 */
import type { DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { OUTPOSTS, type OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { growDungeonTo, STEPS } from "./growths.ts";
import { growOutpost } from "./outpost.ts";
import { type Packed, packOutpost, packStep, type Stood, type Wanted } from "./pack.ts";

const send = (p: Packed) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(p, [p.position.buffer, p.color.buffer, p.tile.buffer, p.index.buffer, p.grid.level.buffer, p.grid.solid.buffer]);

self.onmessage = ({ data: { id, seed, size, relief } }: MessageEvent<Wanted>) => {
  function all<T>(steps: Iterable<T>, wanted: number, pack: (one: T, was?: Stood) => { packed: Packed; stood: Stood }): void {
    let stood: Stood | undefined, step = 0, last: T | undefined;
    for (const one of steps) {
      const made = pack(last = one, stood);
      stood = made.stood, send({ ...made.packed, grows: { step: step++, wanted } });
    }
    // (it found no room to go on: as it stands it is whole)
    if (step <= wanted) send({ ...pack(last!, stood).packed, grows: { step: step - 1, wanted: step - 1 } });
  }
  if (id in OUTPOSTS) all(growOutpost(id as OutpostPeople, seed, size, relief), STEPS.outpost[size], (o, was) => packOutpost(o, seed, size, was));
  else all(growDungeonTo(id as DungeonId, seed, size, relief), STEPS.dungeon[size], packStep);
};
