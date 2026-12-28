/**
 * The drawings of age 5 redone, by quarter (documents/refonte-ages/kits-age5.html says how). `ATTACHED5`: they
 * stood apart and end a wing of a house now, so their line in crafts5Kinds.ts or quarters6Kinds.ts changes too. Pure.
 */
import { HOMES5_NEW } from "./homes5New.ts";
import { RESEARCH_STYLE } from "./labs6New.ts";
import { RESEARCH5_REDRAWN, STORES5_NEW } from "./quarters5New.ts";
import type { Model } from "./researchTools.ts";
import { WORKS5_NEW } from "./works5New.ts";

/** What joins a house now: its quarter, the house, its rows. */
export const ATTACHED5: Readonly<Record<string, { of: string; roof: string; rows: number; side?: true }>> = {
  pulley5: { of: "craft5", roof: "hall5", rows: 3 }, pot5: { of: "craft5", roof: "hall5", rows: 3 }, compass5: { of: "craft5", roof: "hall5", rows: 3 }, crate5: { of: "craft5", roof: "hall5", rows: 3 },
  relay5: { of: "store5", roof: "dock5", rows: 3, side: true }, load5: { of: "store5", roof: "dock5", rows: 4 },
};
const { study5, calc5, press5, basin5 } = RESEARCH_STYLE;
export const KITS5_NEW: Readonly<Record<string, Readonly<Record<string, Model>>>> = {
  craft5: WORKS5_NEW, home5: HOMES5_NEW, research5: { study5, calc5, press5, basin5, ...RESEARCH5_REDRAWN }, store5: STORES5_NEW,
};
