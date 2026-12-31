/** Quarters on the real rules: none is needed to play, and gardens never beat the best rank of the city. */
import { assert } from "@std/assert";
import { CITY_ORDERS, RANKS } from "@iso-engine/game/towns/cityRules.ts";
import { GARDEN_MOST, QUARTERS } from "@iso-engine/game/quarters/quarters.ts";

Deno.test("quarters: a gain, never a must", () => {
  assert(GARDEN_MOST <= RANKS.at(-1)!.know);
  // no rank and no order of the city asks for a quarter
  const asked = JSON.stringify([RANKS.map((r) => r.asks), CITY_ORDERS]);
  for (const q of Object.keys(QUARTERS)) assert(!asked.includes(`"${q}"`), q);
});
