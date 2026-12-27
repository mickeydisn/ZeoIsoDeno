/**
 * What the growing craft camp of age 1 may grow: its two tables and its school, blocks of two tiles by two,
 * a yard and the decorations, laid out as the yard of
 * age 2 is (crafts2Kinds.ts). The kinds are named as at age 4: one piece each. Pure.
 */
import type { CraftKind } from "./craftsKinds.ts";
import { type Family, familyWith } from "./researchKinds.ts";

const openTrade = (work: string): CraftKind => ({ age: 1, w: 2, d: 2, tall: 2, gives: "work", work });
export const CRAFTS1_KINDS: Readonly<Record<string, CraftKind>> = {
  // their own pictures (crafts1Graph.ts): the later quarters keep the older kits of the first two
  slab1: openTrade("slab"),
  hearth1: openTrade("hearth"),
  school1: openTrade("school"),
  // the middle of the court of the homes of the age, its logs and stumps: a garden of game/courts.ts
  patio1: { age: 1, w: 3, d: 3, tall: 1, gives: "seats" },
  worker: { age: 1, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** No order asks for it: it names the family (siteFamilies.ts). */
export const CRAFT1_COURT: Readonly<Record<number, string>> = { 1: "workyard1" };
export const CRAFTS1: Family = familyWith(CRAFTS1_KINDS, CRAFT1_COURT, { trees: 0.62, winding: true, everyDoor: true, apart: 1.2, open: 2.5 });
