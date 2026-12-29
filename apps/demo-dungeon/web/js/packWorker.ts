/// <reference lib="webworker" />
/**
 * Makes a dungeon or an outpost in this thread, a few seconds for a large one: each of its steps is sent as soon as it is
 * made, up to the size asked for.
 */
import type { DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { growDungeon, type GrowingDungeon, growSteps, startDungeon } from "@iso-engine/generator/building/grow/dungeons/dungeonGrowing.ts";
import { OUTPOSTS, type OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { growOutpost, outpostStep } from "./outpost.ts";
import { packDungeon, type Packed, packOutpost, packStep, type Stood, type Wanted } from "./pack.ts";

const send = (p: Packed) =>
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(p, [p.position.buffer, p.color.buffer, p.tile.buffer, p.index.buffer, p.grid.level.buffer, p.grid.solid.buffer]);

self.onmessage = ({ data: { id, seed, size, relief } }: MessageEvent<Wanted>) => {
  let stood: Stood | undefined, step = 0;
  const sent = (made: { packed: Packed; stood: Stood }, wanted: number) => (stood = made.stood, send({ ...made.packed, grows: { step: step++, wanted } }));
  if (id in OUTPOSTS) {
    const people = id as OutpostPeople, wanted = outpostStep(people, size);
    for (const o of growOutpost(people, seed, size, relief)) sent(packOutpost(o, seed, size, stood), wanted);
    return;
  }
  const dungeon = id as DungeonId, wanted = growSteps(dungeon)?.[size];
  if (wanted === undefined) return send(packDungeon({ id: dungeon, seed, size, relief }));
  let now: GrowingDungeon | null = startDungeon(dungeon, seed, relief);
  while (now) sent(packStep(now, stood), wanted), now = step <= wanted ? growDungeon(now) : null;
};
