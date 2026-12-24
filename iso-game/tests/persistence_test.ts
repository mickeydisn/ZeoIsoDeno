/**
 * A saved game (STORY_001 5.5 without the browser): edited tiles come back from the local database, the only
 * place the game keeps them. The database is a fake in memory.
 */
import { assert, assertEquals } from "@std/assert";
import { cmd } from "@iso-engine/map/actions/builder/cmd.ts";
import { createMapModel } from "../runtime/mapModel.ts";
import { webSync } from "../map/persistence/map/webSync.ts";
import { MapSaveQueue } from "../map/persistence/db/mapSaveQueue.ts";
import type { MapWebPersistence } from "../map/persistence/map/mapWebPersistence.ts";
import { setItemsBoxAt } from "../features/itemsBox/itemsBox.tiles.ts";
import { createItemsBox } from "../map/object/itemsBox.ts";
import { World } from "../world/world.ts";
import { BuildingActions } from "../generators/building/buildingActions.ts";

type Store = Map<string, unknown[]>;
const key = (cx: number, cy: number) => `${cx}_${cy}`;
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

function fakeWeb(store: Store): MapWebPersistence {
  return {
    loadChunkDeltas: (cx: number, cy: number) => Promise.resolve(copy(store.get(key(cx, cy)) ?? [])),
    saveChunkDeltas: (cx: number, cy: number, deltas: unknown[]) => (store.set(key(cx, cy), copy(deltas)), Promise.resolve()),
    flushSaveQueue: () => Promise.resolve(),
    db: {},
  } as unknown as MapWebPersistence;
}

/** A game session over the store, as runtime/services.ts wires it. */
function session(web: Store) {
  const persistence = fakeWeb(web);
  const saver = new MapSaveQueue(persistence);
  const model = createMapModel(({ map, actions }) => {
    const world = new World();
    return { world, buildActions: new BuildingActions({ world, map, actions }) };
  }, webSync(persistence));
  model.map.onChange((tile) => {
    const chunk = model.map.getExistingChunk(tile.cx, tile.cy);
    if (chunk) saver.markChunkDirty(chunk);
  });
  /** The chunk of (0, 0), once its saved tiles are read. */
  const tile = async () => {
    const chunk = model.map.getChunk(0, 0);
    for (let i = 0; i < 100 && !chunk.isLoaded; i++) await new Promise((r) => setTimeout(r, 5));
    assert(chunk.isLoaded, "chunk not loaded");
    return model.map.getTile(1, 1);
  };
  return { model, saver, tile };
}

const settled = () => new Promise((r) => setTimeout(r, 50));

Deno.test("edited tiles come back from the local database", async () => {
  const web: Store = new Map();
  const first = session(web);
  const t = await first.tile();
  const lvl = t.lvl;
  const box = createItemsBox("Note", "hello");
  box.content.items = [{ id: "wood", n: 3 }];
  first.model.actions.doAction(cmd.lvlUpSquare({ x: 1, y: 1, lvl: 2, size: 1 }));
  setItemsBoxAt({ map: first.model.map, saver: first.saver }, 1, 1, box);
  await settled();
  assert(web.size > 0);

  // reload
  const second = await session(web).tile();
  assertEquals([second.lvl, second.itemsBox?.title, second.itemsBox?.content.items], [lvl + 2, "Note", [{ id: "wood", n: 3 }]]);

  // site data cleared: the generated land again
  assertEquals((await session(new Map()).tile()).lvl, lvl);
});

Deno.test("a box taken away stays away after a reload", async () => {
  const web: Store = new Map();
  const first = session(web);
  await first.tile();
  setItemsBoxAt({ map: first.model.map, saver: first.saver }, 1, 1, createItemsBox("a", "b"));
  await settled();
  setItemsBoxAt({ map: first.model.map, saver: first.saver }, 1, 1, null);
  await settled();
  assertEquals((await session(web).tile()).itemsBox, null);
});
