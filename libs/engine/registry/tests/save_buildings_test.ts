import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { growRoom } from "../../game/growing.ts";
import type { GrowsDef } from "../../game/growTypes.ts";
import { checkRules } from "../../game/rules.ts";
import type { Rules } from "../../game/types.ts";
import { buildingUses, exampleOrder, orderSizes, randomOrder, savedBuildings } from "../saveBuildings.ts";
import { isCourtTarget } from "../../game/growTypes.ts";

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

Deno.test("random orders of every growing building: allowed, of the size asked, few main kinds, not all alike", async () => {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  for (const use of [...buildingUses(rules!).values()].flat()) {
    if (use.by !== "build") continue;
    const g = use.grows, unlocks = g.kinds.flatMap((k) => k.unlock ? [k.unlock] : []);
    const main = g.kinds.filter((k) => k.gives && !isCourtTarget(k.target) && k.target !== "worker" && !k.gives?.work?.porters && !use.decor.includes(k.id)).map((k) => k.id);
    for (const size of [...orderSizes(g), undefined]) {
      const seen = new Set<string>();
      let top = 0, all = 0;
      for (let seed = 0; seed < 200; seed++) {
        const units = randomOrder(g, seed, size, use.decor), at = `${g.config} size ${size} seed ${seed}`;
        const room = growRoom(g, [], units.map((kind) => ({ kind, n: 1 })), unlocks);
        assertEquals(room.refused, undefined, at);
        if (size) assertEquals(units.length, size, at);
        else assert(units.length >= 3 && units.length <= g.max, at);
        const counts = main.map((id) => units.filter((u) => u === id).length).sort((a, b) => b - a);
        top += counts.slice(0, 3).reduce((a, n) => a + n, 0), all += counts.reduce((a, n) => a + n, 0);
        seen.add(units.join());
      }
      // where the limits are low (workshops: 3 of a kind at 24) a fourth kind has to come in
      // the sites round a court (research, homes, the storage of ages 5 and 6) allow few of each kind: three kinds hold what their limits let them
      // the works of ages 4 to 6 have many kinds, one or two of each in a small size: often a fourth one comes in
      const many = /^grow_craft[456]/.test(g.config), site = /^grow_(research|home|store5)/.test(g.config), most = g.tiers?.find((t) => t.upTo >= (size ?? g.max))?.most ?? {};
      const three = Math.min(1, main.map((id) => most[id] ?? g.max).sort((a, b) => b - a).slice(0, 3).reduce((a, n) => a + n, 0) / (size ?? g.max));
      assert(top >= all * (site ? 0.7 * three : many ? 0.5 * three : 0.8), `${g.config} size ${size}: ${top}/${all} in three main kinds`);
      assert(seen.size > 1, `${g.config} size ${size}: always the same`);
    }
  }
});
