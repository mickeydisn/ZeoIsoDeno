/**
 * What the harvest camp of age 1 may grow (grow_harvest1): its trades as blocks two tiles by two, its tree nursery, the
 * grove it plants (a field: several pieces at once), a small court and the decorations, laid out by research.ts. What the
 * trades gather grows by itself on the map: only trees are planted. The kinds are named as the targets of the rules. Pure.
 */
import { type Family, familyWith, type SiteKind } from "./researchKinds.ts";

const trade: SiteKind = { age: 1, w: 2, d: 2, tall: 2, gives: "work" };
export const HARVEST1_TRADES = ["gatherer", "stonepicker", "fibrepicker", "rootpicker", "hunter", "trapper", "flaxpicker", "nursery"];
export const HARVEST1_KINDS: Readonly<Record<string, SiteKind>> = {
  ...Object.fromEntries(HARVEST1_TRADES.map((t) => [t, trade])),
  // the grove of the rules ("grove" names the trees round a quarter)
  woodlot: { age: 1, w: 2, d: 2, tall: 1, how: "field", patch: [3, 4], beside: "nursery", gives: "seats" },
  patio1: { age: 1, w: 2, d: 2, tall: 1, gives: "seats" },
  worker: { age: 1, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** No order asks for it: it names the family (siteFamilies.ts). */
export const HARVEST1_COURT: Readonly<Record<number, string>> = { 1: "campyard1" };
export const HARVEST1: Family = {
  ...familyWith(HARVEST1_KINDS, HARVEST1_COURT, { trees: 0.4, winding: true, everyDoor: true, around: true, sticks: true }),
  alias: { FP: "patio1", grove: "woodlot" },
};
