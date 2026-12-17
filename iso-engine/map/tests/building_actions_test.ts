/**
 * Golden test: the tile actions generateBuilding() sends for house_a at (5, 5)
 * on a fresh map. Safety net for moving the building placement (STORY_001).
 *
 * If you change the building on purpose, record the file again:
 *   RECORD=1 deno test -A iso-engine/map/tests/building_actions_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { createMapModel } from "../../runtime/mapModel.ts";
import { generateBuilding } from "../../generators/building/buildingAdapter.ts";
import { BuildingActions } from "../../generators/building/buildingActions.ts";
import { setBuildingConfs } from "../../generators/building/buildingConfs.ts";
import type { BuildingConfig } from "@engine/generator/building/types.ts";
import { World } from "../../world/world.ts";

const dir = new URL("../../../iso-config/generator-building/", import.meta.url);
const list: BuildingConfig[] = [];
for (const e of Deno.readDirSync(dir)) {
  if (e.isFile && e.name.endsWith(".json")) list.push(JSON.parse(Deno.readTextFileSync(new URL(e.name, dir))));
}
setBuildingConfs(list);

const FILE = new URL("./building_actions.json", import.meta.url);

Deno.test("building golden: the actions of house_a at (5, 5)", () => {
  const model = createMapModel({ markChunkDirty: () => {} }, ({ map, actions }) => {
    const world = new World();
    return { world, buildActions: new BuildingActions({ world, map, actions }) };
  });
  const sent: unknown[] = [];
  const doAction = model.actions.doAction.bind(model.actions);
  model.actions.doAction = ((conf: unknown) => {
    sent.push(JSON.parse(JSON.stringify(conf)));
    return doAction(conf as never);
  }) as typeof model.actions.doAction;

  const cfg = list.find((c) => c.id === "house_a");
  assert(cfg, "house_a config not found");
  const log = console.log, debug = console.debug;
  console.log = console.debug = () => {};
  try {
    assert(generateBuilding(model, cfg, 5, 5, 20, 100), "house_a was not placed");
  } finally {
    console.log = log;
    console.debug = debug;
  }
  assert(sent.length > 10, `only ${sent.length} actions`);

  if (Deno.env.get("RECORD")) {
    Deno.writeTextFileSync(FILE, JSON.stringify(sent, null, 1));
    return;
  }
  assertEquals(sent, JSON.parse(Deno.readTextFileSync(FILE)));
});
