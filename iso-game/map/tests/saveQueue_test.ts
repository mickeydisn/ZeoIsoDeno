// MapSaveQueue with a fake database.
import { assertEquals } from "jsr:@std/assert";
import { MapSaveQueue } from "@iso-game/map/persistence/db/mapSaveQueue.ts";
import { webDbName } from "@iso-game/map/persistence/db/mapWebDatabase.ts";
import { servicesOptionsFromSearch } from "@iso-game/runtime/services.ts";
import type { MapWebPersistence } from "@iso-game/map/persistence/map/mapWebPersistence.ts";
import type { Chunk } from "@iso-engine/map/chunk.ts";

function fakeWeb() {
  const saved: number[] = [];
  const persistence = {
    saveChunkDeltas: (_cx: number, _cy: number, deltas: unknown[]) => (saved.push(deltas.length), Promise.resolve()),
  } as unknown as MapWebPersistence;
  return { persistence, saved };
}

Deno.test("many changes in one go: the chunk's deltas are read and saved once, after the batch", async () => {
  let reads = 0;
  const { persistence, saved } = fakeWeb();
  const chunk = { cx: 0, cy: 0, getDeltas: () => (reads++, [{ x: 1 }]) } as unknown as Chunk;
  const saver = new MapSaveQueue(persistence);
  for (let i = 0; i < 1000; i++) saver.markChunkDirty(chunk); // one tile each, like a building
  assertEquals(reads, 0);
  await Promise.resolve();
  assertEquals([reads, saved], [1, [1]]);
});

Deno.test("a reset chunk with no delta left is saved empty; a dirty one with nothing is not saved", async () => {
  const { persistence, saved } = fakeWeb();
  const empty = { cx: 2, cy: 2, getDeltas: () => [] } as unknown as Chunk;
  const saver = new MapSaveQueue(persistence);
  saver.markChunkReset(empty);
  saver.markChunkDirty(empty);
  await Promise.resolve();
  assertEquals(saved, [0]);
});

Deno.test("each world has its own browser database", () => {
  assertEquals(webDbName(), webDbName("default"));
  assertEquals(webDbName("default") !== webDbName("w1"), true);
  assertEquals(servicesOptionsFromSearch(""), { world: undefined });
  assertEquals(servicesOptionsFromSearch("?world=w1"), { world: "w1" });
});
