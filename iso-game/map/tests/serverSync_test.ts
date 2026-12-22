import { assertEquals } from "jsr:@std/assert";
import { serverSync } from "../persistence/map/serverSync.ts";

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
