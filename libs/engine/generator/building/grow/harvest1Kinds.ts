/**
 * What the harvest camp of age 1 may grow (grow_harvest1): its trades as houses two tiles wide (slim.ts), its tree nursery, the
 * grove it plants (a field: several pieces at once), a small court and the decorations, laid out by research.ts. What the
 * trades gather grows by itself on the map: only trees are planted. The kinds are named as the targets of the rules. Pure.
 */
import { type Family, familyWith, type SiteKind } from "./researchKinds.ts";

/** A trade: an end of a slim house (slim.ts), two by two when it stands alone; `roof`, who may share it. */
const trade = (roof: string): SiteKind => ({ age: 1, w: 2, d: 2, tall: 2, how: "slim", roof, gives: "work" });
const HABITS: Readonly<Record<string, "I" | "L" | "U">> = { gatherer: "L", rootpicker: "U", hunter: "I" };
const ROOFS: Readonly<Record<string, string>> = { gatherer: "thatch", rootpicker: "thatch", fibrepicker: "thatch", flaxpicker: "thatch", hunter: "hide", trapper: "hide", stonepicker: "hide", nursery: "nursery" };
export const HARVEST1_TRADES = ["gatherer", "stonepicker", "fibrepicker", "rootpicker", "hunter", "trapper", "flaxpicker", "nursery"];
export const HARVEST1_KINDS: Readonly<Record<string, SiteKind>> = {
  ...Object.fromEntries(HARVEST1_TRADES.map((t) => [t, { ...trade(ROOFS[t]), ...(HABITS[t] ? { habit: HABITS[t] } : {}) }])),
  // the grove of the rules ("grove" names the trees round a quarter)
  woodlot: { age: 1, w: 2, d: 2, tall: 1, how: "field", patch: [3, 4], beside: "nursery", gives: "seats" },
  // of the later ages in the rules, which unlock them: the camp has one graph, of age 1
  fisher: { age: 1, w: 3, d: 3, tall: 2, gives: "work" },
  fishing_quay: { age: 1, w: 2, d: 2, tall: 1, gives: "work" },
  resintap: { age: 1, w: 2, d: 2, tall: 2, gives: "work" },
  grainpicker: { age: 1, w: 2, d: 2, tall: 1, gives: "work" },
  shipyard: { age: 1, w: 3, d: 3, tall: 2, gives: "work" },
  cart4: { age: 1, w: 2, d: 2, tall: 1, gives: "thing" },
  racks: { age: 1, w: 2, d: 2, tall: 1, gives: "thing" },
  school1: { age: 1, w: 2, d: 2, tall: 2, gives: "work" },
  // the sharpener, of age 3 in the rules: built as the workshops of age 3, its roof group its own, so it shares no house
  // with the trades of age 1
  sharp3: trade("iron3"),
  // the cart shed of the transporter, of age 3 in the rules (voxelBuilding/kits/carters.ts)
  carter3: { age: 1, w: 2, d: 2, tall: 2, gives: "work" },
  // the seed house (age 4) and the electric tools (age 6), built as the workshops of their ages, each its own roof group
  seed4: trade("works4"),
  power6: trade("vault6"),
  // bonus blocks (voxelBuilding/kits/bonus.ts), of the later ages in the rules
  pine_nursery: { age: 1, w: 2, d: 2, tall: 1, gives: "work" },
  saw5: { age: 1, w: 2, d: 2, tall: 2, gives: "work" },
  // of age 7 in the rules (voxelBuilding/kits/outdoor7.ts)
  drone7: { age: 1, w: 2, d: 2, tall: 2, gives: "work" },
  patio1: { age: 1, w: 2, d: 2, tall: 1, gives: "seats" },
  worker: { age: 1, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** No order asks for it: it names the family (siteFamilies.ts). */
export const HARVEST1_COURT: Readonly<Record<number, string>> = { 1: "campyard1" };
export const HARVEST1: Family = {
  ...familyWith(HARVEST1_KINDS, HARVEST1_COURT, { trees: 0.4, winding: true, everyDoor: true, around: true }),
  alias: { FP: "patio1", grove: "woodlot" },
};
