import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { planetGoals } from "../travel/planetGoals.ts";
import { assertEquals } from "jsr:@std/assert@1";
import { cargoSize, reserves, worldCards } from "../travel/travelData.ts";
import { camp, rules } from "../../../engine/game/tests/helpers.ts";

Deno.test("travel: here is marked, a planet not visited takes no cargo flight", () => {
  const { state } = camp();
  const r = { ...rules, planets: [{ id: "lune", name: "Lune", text: "", map: "x", noRain: true as const }] };
  const cards = worldCards(state, r);
  assertEquals(cards.map((c) => [c.id, c.here, c.visited]), [["home", true, true], ["lune", false, false]]);
  assertEquals(cards[1].notes, ["Jamais de pluie"]);
});

Deno.test("travel: the cargo is taken from the reserves", () => {
  const { state, pile } = camp();
  state.placed.find((p) => p.id === pile)!.store = [{ id: "wood", n: 7 }];
  assertEquals(reserves(state, rules), [{ id: "wood", n: 7 }]);
  assertEquals(cargoSize([{ id: "wood", n: 7 }, { id: "stone", n: 1 }]), 8);
});

// on a planet the tutorial is replaced by the goals of the planet, from the real rules
Deno.test("travel: the goals of each planet are read from the rules", async () => {
  const { rules: real } = checkRules(JSON.parse(await readGameText()));
  assertEquals(planetGoals({ ...camp().state, planet: "lune" }, real).map((g) => g.id), ["m_lune", "l_lune", "p_lune"]);
  assertEquals(planetGoals({ ...camp().state, planet: "oceane" }, real).length, 3);
  assertEquals(planetGoals(camp().state, real), []);
});
