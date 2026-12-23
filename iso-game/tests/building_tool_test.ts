/** The building tool of the 2D page: a tap grows the chosen building, and the tap with no tool reads it. */
import { GAME2_OPTIONS } from "@iso-game/protocol/gameOptions.ts";
import { assert, assertEquals } from "@std/assert";
import { building } from "@iso-engine/generator/building/tests/buildings.ts";
import { createMapModel } from "../runtime/mapModel.ts";
import { BuildingActions } from "../generators/building/buildingActions.ts";
import { setBuildingConfs } from "../generators/building/buildingConfs.ts";
import { World } from "../world/world.ts";
import { ToolService } from "../tools/toolService.ts";
import { FEATURES } from "../features/index.ts";
import { clickTile } from "../handlers/game/handler/tileInput.ts";
import type { TGameHandlerContext } from "../handlers/game/contexts.ts";

setBuildingConfs([building("house_a")]);

function game() {
  const model = createMapModel(({ map, actions }) => {
    const world = new World();
    return { world, buildActions: new BuildingActions({ world, map, actions }) };
  });
  const events: { name: string; payload: Record<string, unknown> }[] = [];
  const ctx = {
    services: { ...model, options: GAME2_OPTIONS },
    tools: new ToolService(FEATURES),
    emit: (name: string, payload: Record<string, unknown>) => events.push({ name, payload }),
  } as unknown as TGameHandlerContext;
  const built = () => {
    let n = 0;
    for (let x = -30; x <= 30; x++) for (let y = -30; y <= 30; y++) if (model.map.getTile(x, y).building) n++;
    return n;
  };
  return { model, ctx, events, built };
}

Deno.test("place_building grows a building at the tapped tile", async () => {
  const { ctx, model, built, events } = game();
  ctx.tools.setActive("place_building");
  ctx.tools.state("building").setBuildingConfig("house_a");
  const result = await clickTile({ x: 0, y: 0 }, ctx);
  assertEquals(result?.ok, true);
  assert(built() > 1, `${built()} tiles`);
  assert(model.map.getTile(0, 0).building, "the tapped tile belongs to it");
  assertEquals(events.at(-1)?.name, "toolExecuted");
});

Deno.test("place_building with an unknown config changes nothing", async () => {
  const { ctx, built } = game();
  ctx.tools.setActive("place_building");
  ctx.tools.state("building").setBuildingConfig("nope");
  await clickTile({ x: 0, y: 0 }, ctx);
  assertEquals(built(), 0);
});

Deno.test("with no tool, a tap on a building says which one", async () => {
  const { ctx, events } = game();
  ctx.tools.setActive("place_building");
  ctx.tools.state("building").setBuildingConfig("house_a");
  await clickTile({ x: 0, y: 0 }, ctx);
  ctx.tools.setActive("");
  events.length = 0;
  assertEquals(await clickTile({ x: 0, y: 0 }, ctx), null);
  assertEquals(events[0].name, "inspected");
  const found = events[0].payload.found as { kind: string; config: string; tiles: number };
  assertEquals([found.kind, found.config], ["building", "house_a"]);
  assert(found.tiles > 1);
});
