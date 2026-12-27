/**
 * What the growing manufacture of age 3 may grow: its five trades, the same blocks two tiles by two the works of age 4
 * take (craftsKinds.ts, `OLD_TILES`), a paved square and the decorations, laid out as the yard of age 2 is
 * (crafts2Kinds.ts). Its `smelter` is that of copper: a family of its own. The kinds are named as the units of the rules.
 * Pure.
 */
import { type CraftKind, oldTrade } from "./craftsKinds.ts";
import { type Family, familyWith } from "./researchKinds.ts";

export const CRAFTS3_KINDS: Readonly<Record<string, CraftKind>> = {
  smelter: oldTrade(3, "smelter_copper", "smelter"),
  alchemist: oldTrade(3, "scriptorium", "alchemist"),
  forge: oldTrade(3, "forge", "forge"),
  framer: oldTrade(3, "framer", "framer"),
  bakery: oldTrade(3, "bakery", "bakery"),
  // the middle of the cloister of the research of the age: a garden of game/courts.ts
  patio3: { age: 3, w: 3, d: 3, tall: 1, gives: "seats" },
  worker: { age: 3, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** No order asks for it: it names the family (siteFamilies.ts). */
export const CRAFT3_COURT: Readonly<Record<number, string>> = { 3: "workyard3" };
export const CRAFTS3: Family = familyWith(CRAFTS3_KINDS, CRAFT3_COURT, { trees: 0.62, winding: true, everyDoor: true, apart: 1.2, open: 2.5 });
