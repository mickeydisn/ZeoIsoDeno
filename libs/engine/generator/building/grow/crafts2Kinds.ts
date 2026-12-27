/**
 * What the growing craft yard of age 2 may grow: the nine trades of the age, the same blocks two tiles by two the works
 * of age 4 take (craftsKinds.ts, `OLD_TILES`), a paved square and the decorations, laid out by research.ts as the
 * village of the age is: no picture more. The kinds are named as the units of the rules. Pure.
 */
import { type CraftKind, oldTrade } from "./craftsKinds.ts";
import { type Family, familyWith } from "./researchKinds.ts";

export const CRAFTS2_TRADES = ["carpenter", "ropewalk", "stonecutter", "engraver", "loom", "kiln", "grinder", "tarpit", "smelter"] as const;
export const CRAFTS2_KINDS: Readonly<Record<string, CraftKind>> = {
  ...Object.fromEntries(CRAFTS2_TRADES.map((t) => [t, oldTrade(2, t, t)])),
  // the middle of the court of the research of the age, its sundial and beds: a garden of game/courts.ts
  patio2: { age: 2, w: 3, d: 3, tall: 1, gives: "seats" },
  worker: { age: 2, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** No order asks for it: it names the family (siteFamilies.ts). */
export const CRAFT2_COURT: Readonly<Record<number, string>> = { 2: "workyard" };
/** Small ways that wander to every door, no street; the workshops stand a little apart, out of line. */
export const CRAFTS2: Family = familyWith(CRAFTS2_KINDS, CRAFT2_COURT, { trees: 0.62, winding: true, everyDoor: true, apart: 1.2, open: 2.5 });
