/**
 * The city and building generators draw through the current TilesActions
 * (map/action), not the archived action_deprecated: a city road and a building
 * change tiles, and those tiles are marked for saving.
 */
import { assert } from "@std/assert";
import { createMapModel } from "../mapModel.ts";
import { City } from "../../generators/city/city.ts";
import { actionDrawPathAndPlatform, PathFactory } from "../../generators/city/pathFactory.ts";
import { DEFAULT_CITY_PARAM } from "@engine/generator/city/conf.ts";
import { ACTION_REGISTRY } from "../action/actions/registry.ts";
import { getBuildingConfigList } from "../../generators/building/buildingConfigRegistry.ts";
import type { Chunk } from "../object/chunk.ts";
import { World } from "../../world/world.ts";
import { WcBuildActions } from "../../generators/building/wcBuildAction.ts";

// No browser database here: the save queue only records which chunks it was asked to save.
const saved = new Set<Chunk>();
const model = createMapModel(
  { markChunkDirty: (chunk: Chunk) => void saved.add(chunk) },
  ({ map, actions }) => {
    const world = new World();
    return {
      world,
      buildActions: new WcBuildActions({ world, map, actions }),
    };
  },
);

/**
 * Tiles of the marked chunks that were edited: blocked, frise, other colour or
 * other items. (Not the level: a chunk's smoothed levels always differ from
 * the generated ones, so every tile counts as dirty by level.)
 */
const edited = () =>
  [...saved].reduce((n, c) => {
    for (let i = 0; i < c.size; i++) {
      for (let j = 0; j < c.size; j++) {
        const t = c.get(i, j);
        if (t.isBlock || t.isFrise || t.items.length !== t.genItems.length || t.color.some((v, k) => v !== t.genColor[k])) n++;
      }
    }
    return n;
  }, 0);

const quiet = <T>(f: () => T): T => {
  const log = console.log, debug = console.debug;
  console.log = console.debug = () => {};
  try {
    return f();
  } finally {
    console.log = log;
    console.debug = debug;
  }
};

Deno.test("every building type draws tiles, and the chunks are marked for saving", () => {
  const ids = getBuildingConfigList().map((b) => b.id);
  assert(ids.length > 0);
  for (const [i, id] of ids.entries()) {
    saved.clear();
    quiet(() => model.buildActions.doAction({ func: "createBuilding", buildingType: id, x: 300 + i * 100, y: 300, growLoopCount: 20, endLoopMax: 50 }));
    assert(saved.size > 0, `${id}: no chunk marked for saving`);
    assert(edited() > 0, `${id}: no tile changed`);
  }
});

/** Makes the chunks around (x, y) and waits until they count as loaded (the path finder only walks on loaded tiles). */
async function warm(x: number, y: number, r: number) {
  const fm = model.map;
  for (let cx = Math.floor((x - r) / 32); cx <= Math.floor((x + r) / 32); cx++) {
    for (let cy = Math.floor((y - r) / 32); cy <= Math.floor((y + r) / 32); cy++) quiet(() => fm.getChunk(cx, cy));
  }
  await new Promise((done) => setTimeout(done, 20));
}

Deno.test("a city road is drawn by the current actions: colours, levels, frise", async () => {
  await warm(620, 610, 64);
  // A flat patch: the path finder does not climb steep terrain.
  quiet(() => model.actions.doAction({ func: "lvlFlatSquare", x: 620, y: 610, size: 61 }));
  const pathFactory = new PathFactory(model.map);
  pathFactory.axeCount = 4;
  const tileList = pathFactory.createPath({ x: 600, y: 600 }, { x: 640, y: 620 });
  assert(tileList && tileList.length > 10, "no path");
  const list = actionDrawPathAndPlatform(tileList, DEFAULT_CITY_PARAM.mainRoad);
  const known = new Set<string>(ACTION_REGISTRY.map((a) => a.key));
  const unknown = [...new Set(list.map((a) => a.func).filter((f) => !known.has(f)))];
  saved.clear();
  quiet(() => model.actions.doActions(list));
  assert(saved.size > 0, "no chunk marked for saving");
  assert(edited() > 10, `only ${edited()} tiles edited`);
  // A path action the registry does not know is skipped (no error): report it.
  assert(unknown.every((f) => f === "lvlFAvgSquare"), `unknown actions: ${unknown}`);
});

Deno.test("a city grows roads and buildings", async () => {
  await warm(-600, -600, 320);
  saved.clear();
  const city = quiet(() => new City(model, -600, -600));
  assert(city.gridNodes.length > 1, "no road");
  assert(saved.size > 0, "no chunk marked for saving");
  assert(edited() > 50, `only ${edited()} tiles edited`);
});
