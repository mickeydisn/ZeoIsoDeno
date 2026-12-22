/**
 * A saved game (STORY_001 5.5 without the browser): edited tiles come back from the local database, and from the
 * server when the local one is empty. The two databases are fakes in memory.
 */
import { assert, assertEquals } from "@std/assert";
import { cmd } from "@iso-engine/map/actions/builder/cmd.ts";
import { createMapModel } from "../runtime/mapModel.ts";
import { CachedSync } from "../map/persistence/map/cachedPersistence.ts";
import { MapSyncManager } from "../map/persistence/db/mapSyncManager.ts";
import type { MapWebPersistence } from "../map/persistence/map/mapWebPersistence.ts";
import { setItemsBoxAt } from "../features/itemsBox/itemsBox.tiles.ts";
import { createItemsBox } from "../map/object/itemsBox.ts";
import { World } from "../world/world.ts";
import { BuildingActions } from "../generators/building/buildingActions.ts";
import type { ServerSync } from "@iso-engine/map/sync.ts";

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

const fakeServer = (store: Store): ServerSync => ({
  loadChunk: (cx, cy) => Promise.resolve(copy(store.get(key(cx, cy)) ?? []) as never),
  saveChunk: (cx, cy, deltas) => (store.set(key(cx, cy), copy(deltas)), Promise.resolve()),
  chunkTimes: () => Promise.resolve([]),
});

/** A game session over the two stores, as runtime/services.ts wires it. */
function session(web: Store, server: Store) {
  const persistence = fakeWeb(web);
  const sync = new MapSyncManager(persistence, { autoSync: false, server: fakeServer(server) });
  const cached = new CachedSync(persistence, fakeServer(server));
  cached.open();
  const model = createMapModel(({ map, actions }) => {
    const world = new World();
    return { world, buildActions: new BuildingActions({ world, map, actions }) };
  }, cached);
  model.map.onChange((tile) => {
    const chunk = model.map.getExistingChunk(tile.cx, tile.cy);
    if (chunk) sync.markChunkDirty(chunk);
  });
  /** The chunk of (0, 0), once its saved tiles are read. */
  const tile = async () => {
    const chunk = model.map.getChunk(0, 0);
    for (let i = 0; i < 100 && !chunk.isLoaded; i++) await new Promise((r) => setTimeout(r, 5));
    assert(chunk.isLoaded, "chunk not loaded");
    return model.map.getTile(1, 1);
  };
  return { model, sync, tile };
}

Deno.test("edited tiles come back from the local database, then from the server", async () => {
  const web: Store = new Map(), server: Store = new Map();
  const first = session(web, server);
  const t = await first.tile();
  const lvl = t.lvl;
  const box = createItemsBox("Note", "hello");
  box.content.items = [{ id: "wood", n: 3 }];
  first.model.actions.doAction(cmd.lvlUpSquare({ x: 1, y: 1, lvl: 2, size: 1 }));
  setItemsBoxAt({ map: first.model.map, sync: first.sync }, 1, 1, box);
  await first.sync.forceSync();
  await new Promise((r) => setTimeout(r, 50));
  assert(web.size > 0 && server.size > 0, `web ${web.size}, server ${server.size}`);

  // reload: the local database has the tiles
  const second = await session(web, new Map()).tile();
  assertEquals([second.lvl, second.itemsBox?.title, second.itemsBox?.content.items], [lvl + 2, "Note", [{ id: "wood", n: 3 }]]);

  // site data cleared: the server has them
  const third = await session(new Map(), server).tile();
  assertEquals([third.lvl, third.itemsBox?.title], [lvl + 2, "Note"]);
});

Deno.test("a box taken away stays away after a reload", async () => {
  const web: Store = new Map(), server: Store = new Map();
  const first = session(web, server);
  await first.tile();
  setItemsBoxAt({ map: first.model.map, sync: first.sync }, 1, 1, createItemsBox("a", "b"));
  await first.sync.forceSync();
  setItemsBoxAt({ map: first.model.map, sync: first.sync }, 1, 1, null);
  await first.sync.forceSync();
  assertEquals((await session(web, server).tile()).itemsBox, null);
});
