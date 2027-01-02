import { assert, assertEquals } from "@std/assert";
import { Chunk } from "@iso-engine/map/chunk.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { TEST_TERRAIN, TestSource } from "@iso-engine/map/source.ts";
import { applyTileDelta, diffTile } from "@iso-engine/map/tileDelta.ts";

const gen = new TestSource(TEST_TERRAIN);
const fm = new MapStore(gen);

Deno.test("tile deltas round-trip all six mutable fields", () => {
  const source = new Chunk(fm, 0, 0).get(1, 1);
  const target = new Chunk(fm, 0, 0).get(1, 1);

  source.lvl = source.genLvl2 + 7;
  source.color = [12, 34, 56, 255];
  source.isBlock = true;
  source.isFrise = true;
  source.items = [{ t: "test", key: "custom", lvl: 1 }];
  source.itemsBox = {
    id: "box-1",
    title: "Test",
    type: "text",
    content: { text: "hello" },
    createdAt: 1,
    updatedAt: 2,
  };

  const delta = diffTile(source);
  assert(delta);
  applyTileDelta(target, { data: delta });

  assertEquals(target.lvl, source.lvl);
  assertEquals([...target.color], [...source.color]);
  assertEquals(target.isBlock, source.isBlock);
  assertEquals(target.isFrise, source.isFrise);
  assertEquals(target.items, source.items);
  assertEquals(target.itemsBox, source.itemsBox);
});

Deno.test("tile items and itemsBox removals survive delta reload", () => {
  const source = new Chunk(fm, 0, 0).get(2, 2);
  source.items = [{ t: "test", key: "custom", lvl: 1 }];
  source.itemsBox = {
    id: "box-2",
    title: "Remove me",
    type: "text",
    content: {},
    createdAt: 1,
    updatedAt: 2,
  };
  const added = diffTile(source);
  assert(added);

  const target = new Chunk(fm, 0, 0).get(2, 2);
  applyTileDelta(target, added);
  target.clearItem();
  const removed = diffTile(target);
  assert(removed);
  assertEquals(removed.items, []);
  assertEquals(removed.itemsBox, null);

  const reloaded = new Chunk(fm, 0, 0).get(2, 2);
  applyTileDelta(reloaded, removed);
  assertEquals(reloaded.items, []);
  assertEquals(reloaded.itemsBox, null);
  assertEquals(reloaded.itemsBoxRemoved, true);
});
