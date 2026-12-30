/** Balance of the quarters on the real rules: each one gives something one feels, none is needed to play. */
import { assert } from "@std/assert";
import { CITY_ORDERS, RANKS } from "@iso-engine/game/towns/cityRules.ts";
import { CRAFT_BONUS, GARDEN_KNOW, GARDEN_MOST, QUARTERS, WATER_ARRIVAL } from "@iso-engine/game/quarters/quarters.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

Deno.test("quarters: a gain one feels, never a must", () => {
  const beds = rules.builds.filter((b) => b.houses).map((b) => b.houses!);
  // market: one bed more is at least 5 % of a home (the block), at most half (the hut): more homes do the same
  for (const n of beds) assert(1 / n >= 0.05 && 1 / n <= 0.5, `${n} beds`);
  // water and craftsmen: a small push, the game goes on without it
  for (const bonus of [WATER_ARRIVAL, CRAFT_BONUS]) assert(bonus >= 0.05 && bonus <= 0.2);
  // gardens: ten homes are needed to feel half of it, and they never give more than the Ville rank alone
  assert(10 * GARDEN_KNOW >= 0.5);
  assert(GARDEN_MOST <= RANKS[4].know);
  // no rank and no order of the city asks for a quarter
  const asked = JSON.stringify([RANKS.map((r) => r.asks), CITY_ORDERS]);
  for (const q of Object.keys(QUARTERS)) assert(!asked.includes(`"${q}"`), q);
});
