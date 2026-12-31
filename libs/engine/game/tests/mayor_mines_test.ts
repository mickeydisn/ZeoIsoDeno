import { assert } from "@std/assert";
import { Player } from "../../../server/play/player.ts";
import { playRules } from "../../../server/play/playRules.ts";
import { realWorld } from "../../../server/play/world.ts";

Deno.test("mayor: a quarter of mines is founded against its deposit, not at the end of its reach", async () => {
  const rules = await playRules(), p = new Player(rules, realWorld(rules)), def = p.def("grow_mine2");
  p.s.age = 2;
  const at = p.land.spot(def, p.land.camp, false, undefined, "stone")!;
  const far = Math.min(...p.world.of("stone").filter((s) => p.world.view.amount?.(s.x, s.y) !== undefined).map((s) => Math.hypot(s.x - at.x, s.y - at.y)));
  assert(far <= 8, `${Math.round(far)} tiles, reach ${def.grows!.reach}`);
});
