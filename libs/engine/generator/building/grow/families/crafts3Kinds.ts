/**
 * What the growing manufacture of age 3 may grow: its five trades as houses two tiles wide (slim.ts), those the works of
 * age 4 take (craftsKinds.ts), a paved square and the decorations, laid out as the yard of age 2 is
 * (crafts2Kinds.ts). Its `smelter` is that of copper: a family of its own. The kinds are named as the units of the rules.
 * Pure.
 */
import { CRAFT_KINDS, type CraftKind } from "./craftsKinds.ts";
import { type Family, familyWith } from "./researchKinds.ts";

export const CRAFTS3_KINDS: Readonly<Record<string, CraftKind>> = {
  smelter: CRAFT_KINDS.smelter3,
  alchemist: CRAFT_KINDS.alchemist3,
  forge: CRAFT_KINDS.forge3,
  framer: CRAFT_KINDS.framer3,
  bakery: CRAFT_KINDS.bakery3,
  // the middle of the cloister of the research of the age: a garden of game/courts.ts
  waterwheel: { age: 3, w: 2, d: 3, tall: 3, gives: "boost" },
  patio3: { age: 3, w: 3, d: 3, tall: 1, gives: "seats" },
  worker: { age: 3, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** No order asks for it: it names the family (siteFamilies.ts). */
export const CRAFT3_COURT: Readonly<Record<number, string>> = { 3: "workyard3" };
export const CRAFTS3: Family = familyWith(CRAFTS3_KINDS, CRAFT3_COURT, { trees: 0.62, winding: true, everyDoor: true, apart: 1.2, open: 2.5 });
