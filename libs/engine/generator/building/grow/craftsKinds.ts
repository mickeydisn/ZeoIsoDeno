/**
 * What the growing works of age 4 may grow: the models of voxelBuilding/kits/crafts4.ts, of the same size, laid out by
 * research.ts as the homes and the research are. The trades of the ages before stand in it too: the flat stones and the
 * hearth two tiles by two, the workshops of ages 2 and 3 as houses two tiles wide (slim.ts). Pure.
 */
import type { Family, SiteKind } from "./researchKinds.ts";
import { familyWith } from "./researchKinds.ts";

export interface CraftKind extends SiteKind {
  /** The single building whose work, or whose boost, it does (builds of game-rules). */
  work?: string;
  gives: "work" | "boost" | "hall" | "seats" | "thing";
}
/** A workshop of age 2 or 3: an end of a slim house (slim.ts), two by two when it stands alone; `roof`, who may share it. */
const slimTrade = (age: 2 | 3, work: string, roof: string, habit?: "I" | "L" | "U"): CraftKind => ({ age, w: 2, d: 2, tall: age === 3 ? 3 : 2, how: "slim", roof, gives: "work", work, ...(habit ? { habit } : {}) });
/** The flat stones and the hearth of age 1: one picture over two tiles by two (crafts1Graph.ts, `OPEN_TRADES`). */
const openTrade = (work: string): CraftKind => ({ age: 1, w: 2, d: 2, tall: 2, gives: "work", work });

export const CRAFT_KINDS: Readonly<Record<string, CraftKind>> = {
  hall4: { age: 4, w: 3, d: 3, tall: 2, how: "hall", gives: "hall" },
  paper4: { age: 4, w: 3, d: 4, tall: 2.5, how: "hall", roof: "hall4", head: 4, gives: "work", work: "papermill" },
  book4: { age: 4, w: 3, d: 3, tall: 2.5, how: "hall", roof: "hall4", head: 3, gives: "work", work: "bindery" },
  sand4: { age: 4, w: 3, d: 3, tall: 1.5, gives: "work", work: "sandwasher" },
  salt4: { age: 4, w: 3, d: 4, tall: 2, how: "hall", roof: "hall4", head: 4, gives: "work", work: "saltworks" },
  cone4: { age: 4, w: 4, d: 4, tall: 4, gives: "work", work: "glassworks" },
  steel4: { age: 4, w: 4, d: 4, tall: 4, gives: "work", work: "steelworks" },
  mill4: { age: 4, w: 3, d: 3, tall: 5, gives: "boost", work: "windmill" },
  canteen4: { age: 4, w: 2, d: 2, tall: 1, gives: "seats" },
  crane4: { age: 4, w: 2, d: 2, tall: 1.5, gives: "thing" },
  thing4: { age: 4, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  smelter3: slimTrade(3, "smelter_copper", "brick3"), alchemist3: slimTrade(3, "scriptorium", "brick3", "L"), forge3: slimTrade(3, "forge", "iron3", "U"), framer3: slimTrade(3, "framer", "iron3"), bakery3: slimTrade(3, "bakery", "brick3"),
  carpenter2: slimTrade(2, "carpenter", "timber2", "L"), ropewalk2: slimTrade(2, "ropewalk", "timber2", "I"), stonecutter2: slimTrade(2, "stonecutter", "stone2", "U"), engraver2: slimTrade(2, "engraver", "stone2"), loom2: slimTrade(2, "loom", "timber2"), kiln2: slimTrade(2, "kiln", "fire2", "L"), grinder2: slimTrade(2, "grinder", "stone2"), tarpit2: slimTrade(2, "tarpit", "fire2"), smelter2: slimTrade(2, "smelter_iron", "fire2"),
  slab1: openTrade("slab"), hearth1: openTrade("hearth"),
};
/** Each slim trade is drawn by its album of eight tiles, `atelier<age>_<trade>`. */
export const ateliers = (kinds: Readonly<Record<string, CraftKind>>): Record<string, { kit: string }> =>
  Object.fromEntries(Object.entries(kinds).flatMap(([kind, k]) => k.how === "slim" ? [[kind, { kit: `atelier${k.age}_${kind.replace(/\d$/, "")}` }]] : []));
/** The shared ground each one starts with, five tiles by five. */
export const CRAFT_COURT: Readonly<Record<number, string>> = { 4: "works" };
/**
 * In the quarter of age 4 the steelworks and the glass cone lean on the halls too, with the paper mill, the bindery and
 * the saltworks: their backs stand against the wall. The sand washer and the windmill stand apart, for water and wind.
 * The later quarters keep them apart.
 */
const LEANING: Readonly<Record<string, CraftKind>> = { ...CRAFT_KINDS, cone4: { ...CRAFT_KINDS.cone4, how: "lean", joint: -1.35 }, steel4: { ...CRAFT_KINDS.steel4, how: "lean", joint: -0.1 } };
export const CRAFTS: Family = familyWith(LEANING, CRAFT_COURT, { trees: 0.62, winding: true, lean: 14, trails: true, network: 4 });

/** The four tiles of a block of two by two (stores12Graph.ts) in reading order: the piece of its kit and its turn; the signed corner stands behind. */
export const OLD_TILES: readonly { piece: string; turn: number; sign?: true }[] = [{ piece: "corner", turn: 1 }, { piece: "corner-door", turn: 2 }, { piece: "corner", turn: 0 }, { piece: "corner", turn: 3, sign: true }];
