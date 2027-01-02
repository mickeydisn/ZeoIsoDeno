import { assertEquals } from "jsr:@std/assert";
import { MapStore } from "../store.ts";
import { FlatSource } from "../source.ts";
import { noSync } from "../sync.ts";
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
