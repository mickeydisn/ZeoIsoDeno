import { assertEquals } from "jsr:@std/assert";
import { MapStore } from "../store.ts";
import { FlatSource } from "../source.ts";
import { noSync, serverSync } from "../sync.ts";
import type { MapSync } from "../sync.ts";

Deno.test("noSync reads nothing and keeps nothing", async () => {
  assertEquals(await noSync.loadChunk(0, 0), []);
  await noSync.saveChunk(0, 0, [{ x: 1, y: 1, lvl: 3 }]);
});

Deno.test("a store restores the saved tiles of the sync when it makes a chunk", async () => {
  const asked: string[] = [];
  const sync: MapSync = {
    loadChunk: (cx, cy) => {
      asked.push(`${cx}_${cy}`);
      return Promise.resolve([{ x: 2, y: 3, data: { lvl: 7 } }]);
    },
    saveChunk: () => Promise.resolve(),
  };
  const store = new MapStore(new FlatSource(), { sync });
  const chunk = store.getChunk(0, 0);
  await new Promise((r) => setTimeout(r, 10));
  assertEquals(asked, ["0_0"]);
  assertEquals(chunk.isLoaded, true);
  assertEquals(store.getTile(2, 3).lvl, 7);
});

Deno.test("serverSync sends the world and the contract bodies", async () => {
  const calls: { url: string; body?: unknown }[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body ? JSON.parse(init.body as string) : undefined });
    const json = url.includes("/chunks") ? { success: true, chunks: [{ cx: 1, cy: 2, updated: 5 }] } : { success: true, deltas: [{ x: 1, y: 1, data: null }] };
    return Promise.resolve(new Response(JSON.stringify(json)));
  }) as typeof fetch;
  try {
    const sync = serverSync("http://h", "w1");
    assertEquals(await sync.loadChunk(1, 2), [{ x: 1, y: 1, data: null }]);
    await sync.saveChunk(1, 2, [{ x: 1, y: 1, lvl: 2 }], { replace: true, updatedAt: 9 });
    assertEquals(await sync.chunkTimes(), [{ cx: 1, cy: 2, updated: 5 }]);
    assertEquals(calls[0].url, "http://h/api/map/deltas?cx=1&cy=2&world=w1");
    assertEquals(calls[1].body, { world: "w1", cx: 1, cy: 2, deltas: [{ x: 1, y: 1, lvl: 2 }], replace: true, updatedAt: 9 });
    assertEquals(calls[2].url, "http://h/api/map/chunks?world=w1");
  } finally {
    globalThis.fetch = real;
  }
});

Deno.test("serverSync: an empty list is sent only with replace (a clear)", async () => {
  const calls: unknown[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = ((_url: string, init?: RequestInit) => {
    calls.push(JSON.parse(init!.body as string));
    return Promise.resolve(new Response(JSON.stringify({ success: true })));
  }) as typeof fetch;
  try {
    const sync = serverSync("http://h", "w1");
    await sync.saveChunk(1, 1, []);
    assertEquals(calls.length, 0);
    await sync.saveChunk(1, 1, [], { replace: true, updatedAt: 3 });
    assertEquals(calls, [{ world: "w1", cx: 1, cy: 1, deltas: [], replace: true, updatedAt: 3 }]);
  } finally {
    globalThis.fetch = real;
  }
});
