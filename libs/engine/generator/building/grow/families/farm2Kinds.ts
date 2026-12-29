/**
 * What the farm of age 2 may grow (grow_farm2): its trades as houses two tiles wide (slim.ts), the field it sows (a field: several
 * pieces at once, and the sower's house against one of them), flower gardens beside the ways, a small court and the
 * decorations, laid out by research.ts. The kinds are named as the targets of the rules. Pure.
 */
import { type Family, familyWith, type SiteKind } from "./researchKinds.ts";

/** A trade: an end of a slim house (slim.ts), two by two when it stands alone; `roof`, who may share it. */
const trade = (roof: string): SiteKind => ({ age: 2, w: 2, d: 2, tall: 2, how: "slim", roof, gives: "work" });
const HABITS: Readonly<Record<string, "I" | "L" | "U">> = { kitchen: "U", henhouse: "L", smokehouse: "I" };
const ROOFS: Readonly<Record<string, string>> = { kitchen: "hearth", smokehouse: "hearth", henhouse: "barn", stable: "barn", goat: "barn", sheep: "barn", reaper: "crop" };
export const FARM2_TRADES = ["kitchen", "smokehouse", "henhouse", "stable", "goat", "sheep", "reaper"];
export const FARM2_KINDS: Readonly<Record<string, SiteKind>> = {
  ...Object.fromEntries(FARM2_TRADES.map((t) => [t, { ...trade(ROOFS[t]), ...(HABITS[t] ? { habit: HABITS[t] } : {}) }])),
  field: { age: 2, w: 2, d: 2, tall: 1, how: "field", patch: [3, 4], beside: "reaper", with: "sower", gives: "work" },
  // no order asks for it: it comes with each order of the field
  sower: trade("crop"),
  // one order: a piece of two tiles and a small one (`posy`), which no order asks for
  garden: { age: 2, w: 2, d: 1, tall: 1, how: "thing", with: "posy", gives: "seats" },
  posy: { age: 2, w: 1, d: 1, tall: 1, how: "thing", gives: "seats" },
  fish_smoker: { ...trade("hearth"), habit: "I" },
  pen_fence: { age: 2, w: 1, d: 1, tall: 1, gives: "thing" },
  hives: { age: 2, w: 2, d: 2, tall: 1, gives: "work" },
  // of the later ages in the rules, which unlock them
  well3: { age: 2, w: 1, d: 1, tall: 1, gives: "thing" },
  barn4: { age: 2, w: 4, d: 4, tall: 3, gives: "work" },
  dairy: { age: 2, w: 3, d: 3, tall: 2, gives: "work" },
  orchard: { age: 2, w: 3, d: 3, tall: 2, gives: "work" },
  // bonus blocks (voxelBuilding/kits/bonus.ts)
  thresher5: { age: 2, w: 2, d: 2, tall: 2, gives: "work" },
  // the heated glasshouse and the electric milking, built as the workshops of age 6: they may share a house
  glass6: trade("vault6"),
  milk6: trade("vault6"),
  // of age 7 in the rules (voxelBuilding/kits/outdoor7.ts)
  robot7: { age: 2, w: 2, d: 2, tall: 2, gives: "work" },
  patio2: { age: 2, w: 2, d: 2, tall: 1, gives: "seats" },
  worker: { age: 2, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};
/** No order asks for it: it names the family (siteFamilies.ts). */
export const FARM2_COURT: Readonly<Record<number, string>> = { 2: "farmyard2" };
export const FARM2: Family = {
  ...familyWith(FARM2_KINDS, FARM2_COURT, { trees: 0.4, winding: true, everyDoor: true, around: true }),
  alias: { FP: "patio2" },
};
