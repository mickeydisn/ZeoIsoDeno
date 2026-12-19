/**
 * The city and building generators draw through the current MapActions
 * (map/action), not the archived action_deprecated: a city road and a building
 * change tiles, and those tiles are marked for saving.
 */
import { assert } from "@std/assert";
import { createMapModel } from "../../runtime/mapModel.ts";
import { generateCity } from "../../generators/city/cityAdapter.ts";
import { PathFactory } from "@iso-engine/generator/city/sim/path.ts";
import {
  actionDrawPathAndPlatform,
  SimCity,
} from "@iso-engine/generator/city/sim/city.ts";
import { DEFAULT_CITY_PARAM } from "@iso-engine/generator/city/conf.ts";
import { ACTION_REGISTRY } from "@iso-engine/map/actions/actions/registry.ts";
import {
  getBuildingConfigList,
  setBuildingConfs,
} from "../../generators/building/buildingConfs.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { Chunk } from "@iso-engine/map/chunk.ts";
import { World } from "../../world/world.ts";
import { BuildingActions } from "../../generators/building/buildingActions.ts";

// The building configs the server would send: the files of iso-config/generator-building.
{
  const dir = new URL(
    "../../../iso-config/generator-building/",
    import.meta.url,
  );
  const list: BuildingConfig[] = [];
  for (const e of Deno.readDirSync(dir)) {
    if (e.isFile && e.name.endsWith(".json")) {
      list.push(JSON.parse(Deno.readTextFileSync(new URL(e.name, dir))));
    }
  }
  // house_a: an old building kept for the tests.
  list.push(JSON.parse(Deno.readTextFileSync(
    new URL("../../../libs/engine/generator/building/tests/fixtures/house_a.json", import.meta.url),
  )));
  setBuildingConfs(list);
}

// No browser database here: only record which chunks were edited.
const saved = new Set<Chunk>();
const model = createMapModel(
  ({ map, actions }) => {
    const world = new World();
    return {
      world,
      buildActions: new BuildingActions({ world, map, actions }),
    };
  },
);
// A tile edit marks its chunk, as the game's services do.
model.map.onChange((tile) => {
  const chunk = model.map.getExistingChunk(tile.cx, tile.cy);
  if (chunk) saved.add(chunk);
});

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
        if (
          t.isBlock || t.isFrise || t.items.length !== t.genItems.length ||
          t.color.some((v, k) => v !== t.genColor[k])
        ) n++;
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
    quiet(() =>
      model.buildActions.doAction({
        func: "createBuilding",
        buildingType: id,
        x: 300 + i * 100,
        y: 300,
        growLoopCount: 20,
        endLoopMax: 50,
      })
    );
    assert(saved.size > 0, `${id}: no chunk marked for saving`);
    assert(edited() > 0, `${id}: no tile changed`);
  }
});

Deno.test("a building marks its tiles, leaves frise tiles alone and turns asset keys by rotation", () => {
  const at = { x: 900, y: 900 };
  const road = model.map.getTile(at.x + 5, at.y);
  quiet(() =>
    model.actions.doAction({
      func: "setFrise",
      x: road.x,
      y: road.y,
      isFrise: true,
    })
  );
  quiet(() =>
    model.buildActions.doAction({
      func: "createBuilding",
      buildingType: "house_a",
      ...at,
      growLoopCount: 20,
      endLoopMax: 100,
    })
  );
  assert(
    model.map.getTile(at.x, at.y).building,
    "no building mark on the start tile",
  );
  assert(
    !road.building ||
      road.building.toJsonInfo().isFaceConfiguredType === "Path_compat",
    "a frise tile was built on",
  );
  let turned = 0;
  for (let i = -12; i <= 12; i++) {
    for (let j = -12; j <= 12; j++) {
      for (const item of model.map.getTile(at.x + i, at.y + j).items) {
        if (/_(NW|NE|SE|SW)/.test(String((item as { key?: string }).key))) {
          turned++;
        }
      }
    }
  }
  assert(turned > 0, "no asset key carries its rotation suffix");
});

/** Makes the chunks around (x, y) and waits until they count as loaded (the path finder only walks on loaded tiles). */
async function warm(x: number, y: number, r: number) {
  const fm = model.map;
  for (
    let cx = Math.floor((x - r) / 32); cx <= Math.floor((x + r) / 32); cx++
  ) {
    for (
      let cy = Math.floor((y - r) / 32); cy <= Math.floor((y + r) / 32); cy++
    ) quiet(() => fm.getChunk(cx, cy));
  }
  await new Promise((done) => setTimeout(done, 20));
}

Deno.test("a city road is drawn by the current actions: colours, levels, frise", async () => {
  await warm(620, 610, 64);
  // A flat patch: the path finder does not climb steep terrain.
  quiet(() =>
    model.actions.doAction({ func: "lvlFlatSquare", x: 620, y: 610, size: 61 })
  );
  const pathFactory = new PathFactory(model.map);
  pathFactory.axeCount = 4;
  const tileList = pathFactory.createPath({ x: 600, y: 600 }, {
    x: 640,
    y: 620,
  });
  assert(tileList && tileList.length > 10, "no path");
  const list = actionDrawPathAndPlatform(tileList, DEFAULT_CITY_PARAM.mainRoad);
  const known = new Set<string>(ACTION_REGISTRY.map((a) => a.key));
  const unknown = [
    ...new Set(list.map((a) => a.func).filter((f) => !known.has(f))),
  ];
  saved.clear();
  quiet(() => model.actions.doActions(list));
  assert(saved.size > 0, "no chunk marked for saving");
  assert(edited() > 10, `only ${edited()} tiles edited`);
  // A path action the registry does not know is skipped (no error): report it.
  assert(
    unknown.every((f) => f === "lvlFAvgSquare"),
    `unknown actions: ${unknown}`,
  );
});

Deno.test("a city grows roads and buildings", async () => {
  await warm(-600, -600, 320);
  saved.clear();
  const run = quiet(() => generateCity(model, -600, -600));
  assert(run.nodes.length > 1, "no road");
  assert(saved.size > 0, "no chunk marked for saving");
  assert(edited() > 50, `only ${edited()} tiles edited`);
});
