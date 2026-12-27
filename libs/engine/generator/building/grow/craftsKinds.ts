/**
 * What the growing works of age 4 may grow: the models of voxelBuilding/kits/crafts4.ts, of the same size, laid out by
 * research.ts as the homes and the research are. The trades of the ages before stand in it too, two tiles by two, made
 * of the tiles they already have (3d-craft1_* to 3d-craft3_*): no picture more. Pure.
 */
import type { Family, SiteKind } from "./researchKinds.ts";
import { familyWith } from "./researchKinds.ts";

export interface CraftKind extends SiteKind {
  /** The single building whose work, or whose boost, it does (builds of game-rules). */
  work?: string;
  /** An older trade: the 3D kit whose corners draw it, and the one of its signed corner. */
  kit?: string;
  sign?: string;
  gives: "work" | "boost" | "hall" | "seats" | "thing";
}
export const oldTrade = (age: number, work: string, name: string, sign = true): CraftKind => ({ age, w: 2, d: 2, tall: age === 3 ? 3 : 2, gives: "work", work, kit: `craft${age}_${name}`, ...(sign ? { sign: `craft${age}_${name}_sign` } : {}) });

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
  smelter3: oldTrade(3, "smelter_copper", "smelter"), alchemist3: oldTrade(3, "scriptorium", "alchemist"), forge3: oldTrade(3, "forge", "forge"), framer3: oldTrade(3, "framer", "framer"), bakery3: oldTrade(3, "bakery", "bakery"),
  carpenter2: oldTrade(2, "carpenter", "carpenter"), ropewalk2: oldTrade(2, "ropewalk", "ropewalk"), stonecutter2: oldTrade(2, "stonecutter", "stonecutter"), engraver2: oldTrade(2, "engraver", "engraver"), loom2: oldTrade(2, "loom", "loom"), kiln2: oldTrade(2, "kiln", "kiln"), grinder2: oldTrade(2, "grinder", "grinder"), tarpit2: oldTrade(2, "tarpit", "tarpit"), smelter2: oldTrade(2, "smelter_iron", "smelter"),
  slab1: oldTrade(1, "slab", "slab", false), hearth1: oldTrade(1, "hearth", "hearth", false),
};
/** The shared ground each one starts with, five tiles by five. */
export const CRAFT_COURT: Readonly<Record<number, string>> = { 4: "works" };
/**
 * In the quarter of age 4 the steelworks and the glass cone lean on the halls too, with the paper mill, the bindery and
 * the saltworks: their backs stand against the wall. The sand washer and the windmill stand apart, for water and wind.
 * The later quarters keep them apart.
 */
const LEANING: Readonly<Record<string, CraftKind>> = { ...CRAFT_KINDS, cone4: { ...CRAFT_KINDS.cone4, how: "lean", joint: -1.35 }, steel4: { ...CRAFT_KINDS.steel4, how: "lean", joint: -0.1 } };
export const CRAFTS: Family = familyWith(LEANING, CRAFT_COURT, { trees: 0.62, winding: true, lean: 14, trails: true, network: 4 });

/** The four tiles of an older trade in reading order: the piece of its kit and its turn; the signed corner stands behind. */
export const OLD_TILES: readonly { piece: string; turn: number; sign?: true }[] = [{ piece: "corner", turn: 1 }, { piece: "corner-door", turn: 2 }, { piece: "corner", turn: 0 }, { piece: "corner", turn: 3, sign: true }];
