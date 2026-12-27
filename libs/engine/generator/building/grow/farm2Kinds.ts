/**
 * What the farm of age 2 may grow (grow_farm2): its trades as blocks two tiles by two, the field it sows (a field: several
 * pieces at once, and the sower's house against one of them), flower gardens beside the ways, a small court and the
 * decorations, laid out by research.ts. The kinds are named as the targets of the rules. Pure.
 */
import { type Family, familyWith, type SiteKind } from "./researchKinds.ts";

const trade: SiteKind = { age: 2, w: 2, d: 2, tall: 2, gives: "work" };
export const FARM2_TRADES = ["kitchen", "smokehouse", "henhouse", "stable", "goat", "sheep", "reaper"];
export const FARM2_KINDS: Readonly<Record<string, SiteKind>> = {
  ...Object.fromEntries(FARM2_TRADES.map((t) => [t, trade])),
  field: { age: 2, w: 2, d: 2, tall: 1, how: "field", patch: [3, 4], beside: "reaper", with: "sower", gives: "work" },
  // no order asks for it: it comes with each order of the field
  sower: trade,
  // one order: a piece of two tiles and a small one (`posy`), which no order asks for
  garden: { age: 2, w: 2, d: 1, tall: 1, how: "thing", with: "posy", gives: "seats" },
  posy: { age: 2, w: 1, d: 1, tall: 1, how: "thing", gives: "seats" },
  patio2: { age: 2, w: 2, d: 2, tall: 1, gives: "seats" },
  worker: { age: 2, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** No order asks for it: it names the family (siteFamilies.ts). */
export const FARM2_COURT: Readonly<Record<number, string>> = { 2: "farmyard2" };
export const FARM2: Family = {
  ...familyWith(FARM2_KINDS, FARM2_COURT, { trees: 0.4, winding: true, everyDoor: true, around: true, sticks: true }),
  alias: { FP: "patio2" },
};
