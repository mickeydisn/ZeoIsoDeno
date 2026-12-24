import { assert, assertEquals } from "@std/assert";
import { createMapModel } from "@iso-game/runtime/mapModel.ts";
import { BuildingActions } from "../generators/building/buildingActions.ts";
import { World } from "../world/world.ts";
import { iso2At, iso2Dir, placeIso2, removeIso2 } from "@iso-game/features/iso2Building/iso2Building.ts";

Deno.test("iso2 building: one item on its front tile, found from any of its tiles, removed whole", () => {
  const { map, actions } = createMapModel(({ map, actions }) => {
    const world = new World();
    return { world, buildActions: new BuildingActions({ world, map, actions }) };
  });
  assert(placeIso2(map, actions, { x: 4, y: 4, w: 3, h: 3 }, "bld_forge", 1));
  assertEquals(map.getTile(4, 4).items.map((i) => [i.key, (i as { b?: number[] }).b]), [["bld_forge_NW", [3, 3]]]);
  assertEquals(iso2At(map, 6, 6), { x: 4, y: 4, w: 3, h: 3 });
  assertEquals(iso2At(map, 7, 4), undefined);
  assert(map.getTile(5, 5).isBlock);
  assertEquals(map.getTile(6, 6).lvl, map.getTile(4, 4).lvl);
  assert(!placeIso2(map, actions, { x: 6, y: 6, w: 1, h: 1 }, "bld_poteau", 0));
  assert(removeIso2(map, actions, 6, 5));
  assertEquals(map.getTile(4, 4).items, []);
  assert(!map.getTile(5, 5).isBlock);
  assertEquals([0, 1, 2, 3].map((t) => iso2Dir(t, 2, 3)), ["NE", "NE", "SW", "SW"]);
});
