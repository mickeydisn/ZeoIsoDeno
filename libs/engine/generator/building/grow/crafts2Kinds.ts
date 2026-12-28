/**
 * What the growing craft yard of age 2 may grow: the nine trades of the age as houses two tiles wide (slim.ts), those the
 * works of age 4 take (craftsKinds.ts), a paved square and the decorations, laid out by research.ts. The kinds are named
 * as the units of the rules. Pure.
 */
import { CRAFT_KINDS, type CraftKind } from "./craftsKinds.ts";
import { type Family, familyWith } from "./researchKinds.ts";

export const CRAFTS2_TRADES = ["carpenter", "ropewalk", "stonecutter", "engraver", "loom", "kiln", "grinder", "tarpit", "smelter"] as const;
export const CRAFTS2_KINDS: Readonly<Record<string, CraftKind>> = {
  ...Object.fromEntries(CRAFTS2_TRADES.map((t) => [t, CRAFT_KINDS[`${t}2`]])),
  // the middle of the court of the research of the age, its sundial and beds: a garden of game/courts.ts
  patio2: { age: 2, w: 3, d: 3, tall: 1, gives: "seats" },
  worker: { age: 2, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** No order asks for it: it names the family (siteFamilies.ts). */
export const CRAFT2_COURT: Readonly<Record<number, string>> = { 2: "workyard" };
/** Small ways that wander to every door, no street; the workshops stand a little apart, out of line. */
export const CRAFTS2: Family = familyWith(CRAFTS2_KINDS, CRAFT2_COURT, { trees: 0.62, winding: true, everyDoor: true, apart: 1.2, open: 2.5 });
