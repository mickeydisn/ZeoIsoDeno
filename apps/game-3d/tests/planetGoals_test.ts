import { assertEquals } from "jsr:@std/assert@1";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { planetGoals } from "../../../libs/web/gameUi/travel/planetGoals.ts";
import { camp } from "../../../libs/engine/game/tests/helpers.ts";

// on a planet the tutorial is replaced by the goals of the planet, from the real rules
Deno.test("travel: the goals of each planet are read from the rules", async () => {
  const { rules: real } = checkRules(JSON.parse(await readGameText()));
  assertEquals(planetGoals({ ...camp().state, planet: "lune" }, real).map((g) => g.id), ["m_lune", "l_lune", "p_lune"]);
  assertEquals(planetGoals({ ...camp().state, planet: "oceane" }, real).length, 3);
  assertEquals(planetGoals(camp().state, real), []);
});
