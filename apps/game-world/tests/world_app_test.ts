/**
 * World app server: the game's db as the default world, and a world made,
 * read and deleted through iso-game/map/persistence.
 *
 *   deno test -A apps/game-world/tests   (from the repository root: data/map_data.db)
 */
import { assert, assertEquals } from "@std/assert";
import {
  createWorld,
  deleteWorld,
  listWorlds,
  readDeltas,
  readWorld,
} from "../../../libs/server/world/worldFiles.ts";
import {
  closeWorld,
  WORLD_DIR,
  worldDb,
} from "../../../libs/server/world/serverDatabase.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { MAP_TEMPLATE } from "@iso-engine/generator/map/model.ts";
import { WORLD_DEFAULT } from "@iso-engine/world/model.ts";

const TEST_WORLD = "_test_world_app";

Deno.test("the game's db is the default world, drawn with the default map config", async () => {
  const worlds = await listWorlds();
  assertEquals(worlds[0].name, WORLD_DEFAULT);
  assert(worlds[0].isDefault);
  const w = await readWorld(WORLD_DEFAULT);
  assert(w);
  assertEquals(w.info.mapConfig, MAP_TEMPLATE);
  assertEquals(parseMapFiles(w.files).problems, []);
  assertEquals(w.info.chunks, w.chunks.length);
  assertEquals(w.info.tiles, w.chunks.reduce((t, c) => t + c.tiles, 0));
});

Deno.test("a new world: its own db, a copy of the map config, saved tiles read back", async () => {
  await deleteWorld(TEST_WORLD); // left by a failed run
  try {
    const made = await createWorld(
      TEST_WORLD,
      MAP_TEMPLATE,
      "made by the tests",
    );
    assert("world" in made, JSON.stringify(made));
    const w = made.world;
    assertEquals(w.info.file, `data/world_data/${TEST_WORLD}.db`);
    assertEquals(w.info.description, "made by the tests");
    assert(w.info.mapFiles, "the map config is copied");
    assertEquals(parseMapFiles(w.files).problems, []);
    assertEquals(w.chunks, []);
    // Same name again: refused.
    const again = await createWorld(TEST_WORLD, MAP_TEMPLATE, "");
    assert("error" in again && again.status === 409);
    assert("error" in (await createWorld("other", "no-such-config", "")));

    // Saved through the game's persistence, both delta shapes.
    const db = (await worldDb(TEST_WORLD))!;
    // {x, y, data} (older) and Tile.toDeltaJson() {x, y, ...} (the game's).
    await db.saveDeltas(-1, 0, [{
      x: -5,
      y: 3,
      data: { lvl: 7, color: [1, 2, 3, 255] },
    }, { x: -6, y: 3, isBlock: true }]);
    assertEquals(readDeltas(db, -32, 0, 0, 32, 32).sort((a, b) => a.x - b.x), [
      { x: -6, y: 3, data: { isBlock: true } },
      { x: -5, y: 3, data: { lvl: 7, color: [1, 2, 3, 255] } },
    ]);
    assertEquals(readDeltas(db, 0, 0, 32, 32, 32), []);
    const back = await readWorld(TEST_WORLD);
    assertEquals(back?.chunks, [{ cx: -1, cy: 0, tiles: 2, withData: 2 }]);
    // replace (the game's startup sync): the chunk holds exactly these.
    await db.saveDeltas(-1, 0, [{ x: -7, y: 4, lvl: 2 }], true);
    assertEquals(readDeltas(db, -32, 0, 0, 32, 32), [{
      x: -7,
      y: 4,
      data: { lvl: 2 },
    }]);
    assert((await listWorlds()).some((x) => x.name === TEST_WORLD));
  } finally {
    closeWorld(TEST_WORLD);
    assertEquals(await deleteWorld(TEST_WORLD), null);
  }
  assertEquals(await readWorld(TEST_WORLD), null);
  assert(WORLD_DIR.endsWith("world_data"));
  const err = await deleteWorld(WORLD_DEFAULT);
  assert(err && err.status === 400, "the game's db cannot be deleted");
});
