// MapSyncManager with fakes: no network, no IndexedDB.
import { assertEquals } from "jsr:@std/assert";
import { MapSyncManager } from "@iso-game/map/persistence/db/mapSyncManager.ts";
import { webDbName } from "@iso-game/map/persistence/db/mapWebDatabase.ts";
import { servicesOptionsFromSearch } from "@iso-game/runtime/services.ts";
import type { ServerSync } from "@iso-engine/map/sync.ts";
import type { MapWebPersistence } from "@iso-game/map/persistence/map/mapWebPersistence.ts";
import type { Chunk } from "@iso-engine/map/chunk.ts";

// A server that counts its calls (and can fail).
function fakeServer(fail = false) {
  const calls = { save: 0, load: 0, times: 0 };
  const server: ServerSync = {
    loadChunk: () => (calls.load++, Promise.resolve([])),
    saveChunk: () => {
      calls.save++;
      return fail ? Promise.reject(new Error("down")) : Promise.resolve();
    },
    chunkTimes: () => (calls.times++, Promise.resolve([])),
  };
  return { server, calls };
}

const fakePersistence = {
  saveChunkDeltas: () => Promise.resolve(),
  flushSaveQueue: () => Promise.resolve(),
  db: {},
} as unknown as MapWebPersistence;

const fakeChunk = (cx: number, cy: number) =>
  ({ cx, cy, getDeltas: () => [{ x: cx, y: cy }] }) as unknown as Chunk;

Deno.test("autoSync false: no timer, no startup push, nothing sent on its own", async () => {
  const { server, calls } = fakeServer();
  const sync = new MapSyncManager(fakePersistence, { autoSync: false, server });
  sync.markChunkDirty(fakeChunk(0, 0));
  await sync.syncAtStart();
  assertEquals(sync.pendingCount(), 1);
  assertEquals(calls, { save: 0, load: 0, times: 0 });
});

Deno.test("forceSync pushes the waiting chunks, then pendingCount is 0", async () => {
  const { server, calls } = fakeServer();
  const sync = new MapSyncManager(fakePersistence, { autoSync: false, server });
  sync.markChunkDirty(fakeChunk(0, 0));
  sync.markChunkDirty(fakeChunk(1, 0));
  assertEquals(sync.pendingCount(), 2);
  assertEquals(await sync.forceSync(), { pushed: 2, failed: 0 });
  assertEquals(sync.pendingCount(), 0);
  assertEquals(calls.save, 2);
});

Deno.test("forceSync keeps failed chunks pending", async () => {
  const { server } = fakeServer(true);
  const sync = new MapSyncManager(fakePersistence, { autoSync: false, server });
  sync.markChunkDirty(fakeChunk(0, 0));
  assertEquals(await sync.forceSync(), { pushed: 0, failed: 1 });
  assertEquals(sync.pendingCount(), 1);
});

Deno.test("default options: autoSync on (timer runs), default world names", async () => {
  const { server } = fakeServer();
  const sync = new MapSyncManager(fakePersistence, { server });
  assertEquals(sync.autoSync, true);
  // Stop the timer started by the constructor so the test can end.
  // deno-lint-ignore no-explicit-any
  clearInterval((sync as any).syncInterval);
  await Promise.resolve();
  assertEquals(webDbName(), webDbName("default"));
  assertEquals(webDbName("default") !== webDbName("w1"), true);
  assertEquals(servicesOptionsFromSearch(""), {
    world: undefined,
    autoSync: undefined,
  });
  assertEquals(servicesOptionsFromSearch("?world=w1&autoSync=0"), {
    world: "w1",
    autoSync: false,
  });
});

Deno.test("a reset chunk with no delta left still reaches the server, with replace", async () => {
  const sent: { n: number; replace?: boolean }[] = [];
  const server: ServerSync = {
    loadChunk: () => Promise.resolve([]),
    saveChunk: (_cx, _cy, deltas, opts) => {
      sent.push({ n: deltas.length, replace: opts?.replace });
      return Promise.resolve();
    },
    chunkTimes: () => Promise.resolve([]),
  };
  const empty = { cx: 2, cy: 2, getDeltas: () => [] } as unknown as Chunk;
  const sync = new MapSyncManager(fakePersistence, { autoSync: false, server });
  sync.markChunkReset(empty);
  assertEquals(sync.pendingCount(), 1);
  assertEquals(await sync.forceSync(), { pushed: 1, failed: 0 });
  assertEquals(sent, [{ n: 0, replace: true }]);
  // A plain dirty chunk with nothing to save is still skipped.
  sync.markChunkDirty(empty);
  await sync.forceSync();
  assertEquals(sent.length, 1);
});

Deno.test("many changes in one go: the chunk's deltas are read and saved once, after the batch", async () => {
  let reads = 0;
  const saved: number[] = [];
  const persistence = {
    saveChunkDeltas: (_cx: number, _cy: number, deltas: unknown[]) => (saved.push(deltas.length), Promise.resolve()),
    flushSaveQueue: () => Promise.resolve(),
    db: {},
  } as unknown as MapWebPersistence;
  const chunk = { cx: 0, cy: 0, getDeltas: () => (reads++, [{ x: 1 }]) } as unknown as Chunk;
  const sync = new MapSyncManager(persistence, { autoSync: false, server: fakeServer().server });
  for (let i = 0; i < 1000; i++) sync.markChunkDirty(chunk); // one tile each, like a building
  assertEquals(reads, 0);
  await Promise.resolve();
  assertEquals([reads, saved], [1, [1]]);
  assertEquals(sync.pendingCount(), 1);
});
