import { assert, assertEquals } from "@std/assert";
import type { GrowsDef } from "../../game/growTypes.ts";
import type { Rules } from "../../game/types.ts";
import { buildingUses, exampleOrder, savedBuildings } from "../saveBuildings.ts";

const grows: GrowsDef = {
  config: "grow_x", max: 6, reach: 4,
  kinds: [{ id: "room", name: "Room", target: "H", steps: 1, cost: [], seconds: 1 }, { id: "yard", name: "Yard", target: "FP", steps: 1, cost: [], seconds: 1 }],
  tiers: [{ upTo: 2, most: { room: 2, yard: 0 } }, { upTo: 6, most: { room: 4 } }],
};
const rules = {
  builds: [{ id: "house", name: "House", age: 2, grows }, { id: "hut", name: "Hut" }],
  neighbours: [{ id: "v", name: "Vale", age: 2, buildings: [{ config: "village_x", seed: 1, dx: 0, dy: 0, role: "trade" }] }, { id: "far", name: "Far", age: 9, buildings: [{ config: "village_x", seed: 2, dx: 0, dy: 0, role: "house" }] }],
} as unknown as Rules;

Deno.test("the buildings of a save: growing ones with their units and size, villages of the age, the others counted", () => {
  const save = {
    age: 3, neighbours: { v: { choice: "trade" } },
    placed: [
      { id: 1, build: "house", cells: [], built: true, grow: { level: 5, names: ["A", "Prop"], grown: [[0, 0, 0, 0, 0], [1, 0, 0, 0, 0]], closed: [[0, 1, 0, 0, 0], [5, 5, 1, 0, 0]], done: [{ kind: "room", n: 2 }, { kind: "yard", n: 1 }] } },
      { id: 2, build: "hut", cells: [] },
      { id: 3, build: "hut", cells: [] },
      { id: 4, build: "hut", cells: [], part: { of: 1 } },
    ],
  };
  const found = savedBuildings(save, rules);
  const [g] = found.grown;
  assertEquals([g.units, g.tiles, g.w, g.h, g.level], [3, 2, 2, 2, 5]);
  assertEquals(g.kinds.map((k) => [k.id, k.n, k.max]), [["room", 2, 4], ["yard", 1, undefined]]);
  assertEquals(found.villages.map((v) => [v.def.id, v.choice]), [["v", "trade"]]);
  assertEquals(found.others, [{ build: "hut", name: "Hut", n: 2 }]);
  assertEquals([...buildingUses(rules).keys()], ["grow_x", "village_x"]);
});

Deno.test("an example order follows the tiers", () => {
  const some = exampleOrder(grows, 6);
  assertEquals([some.units.length, some.over, some.units.slice(0, 2)], [6, 0, ["room", "room"]]);
  assert(exampleOrder(grows, 0, { room: 6 }).over === 2);
});
