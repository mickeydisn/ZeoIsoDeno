import { assertEquals } from "jsr:@std/assert";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import type { VillageSite } from "../../../libs/engine/generator/map/lands/villageSite.ts";
import { Villages } from "../web/js/play/things/villages.ts";

Deno.test("villages: one is sited over several calls, and again when something was built on its ground meanwhile", () => {
  const site = { id: "a", plot: ["5,5"], tiles: [], size: 1, most: 1 } as unknown as VillageSite, until = { now: 0 };
  let asked = 0, laid = 0;
  const land = { villageSteps: function* () { asked++; while (!until.now) yield; return site; }, setVillages: () => void laid++ };
  const villages = new Villages(() => land as never, (_, made) => made([[]] as never));
  const rules = { neighbours: [{ id: "a", age: 1, at: { x: 5, y: 5 }, outpost: { seed: 1 } }] } as unknown as Rules;
  const s = { age: 1, seed: 1, spots: { a: { x: 5, y: 5 } }, paths: {}, placed: [] } as unknown as GameState, me = { x: 5, y: 5 };
  const later = { ...s, placed: [{ id: 1, cells: [me] }] } as unknown as GameState;
  villages.update(s, rules, me);
  assertEquals([villages.update(s, rules, me), asked, laid], [false, 1, 0]);
  until.now = 1;
  assertEquals([villages.update(later, rules, me), laid], [false, 0], "a building stands there now");
  assertEquals([villages.update(later, rules, me), asked, laid], [true, 2, 1]);
});
