/**
 * The redrawn drawings of age 6, by quarter (documents/refonte-ages/kits-age6.html). Each group is spread last in
 * its quarter of QUARTER_MODELS (quarters.ts). Names and parts are those of the drawings they replace, but for the
 * `ATTACHED6`: they stood apart and end a wing of a house now, so their line in grow/quarters/*6.json changes too. Pure.
 */
import { ANNEXES6_NEW } from "./annexes6New.ts";
import { HALLS6_NEW } from "./halls6New.ts";
import { HOMES6_NEW } from "./homes6New.ts";
import { RESEARCH_STYLE } from "./labs6New.ts";
import { CANS6_NEW } from "./cans6New.ts";
import type { Model } from "./researchTools.ts";
import { RESEARCH6_NEW } from "./research6New.ts";
import { TOWERS6_NEW } from "./towers6New.ts";
import { VATS6_NEW } from "./vats6New.ts";
import { WORKS6_NEW } from "./works6New.ts";

/** What joins a house now: its quarter, the house, its rows, whether it rather leaves from a side. */
export const ATTACHED6: Readonly<Record<string, { of: string; roof: string; rows: number; side?: true }>> = {
  mill6: { of: "craft6", roof: "hall6", rows: 4 }, cannery6: { of: "craft6", roof: "hall6", rows: 4 }, ink6: { of: "craft6", roof: "hall6", rows: 3, side: true }, crystal6: { of: "craft6", roof: "hall6", rows: 3, side: true },
  tram6: { of: "home6", roof: "ring6", rows: 4 }, sky6: { of: "research5", roof: "lab6", rows: 3 }, volt6: { of: "research5", roof: "lab6", rows: 3, side: true }, wire6: { of: "research5", roof: "lab6", rows: 3, side: true },
};
/** The storage takes its silos, its cooling tower and its signal box from the kits of the works (grow/quarters/store5.json, `borrow`). */
export const KITS6_NEW: Readonly<Record<string, Readonly<Record<string, Model>>>> = {
  craft6: { ...HALLS6_NEW, ...CANS6_NEW, ...WORKS6_NEW, ...VATS6_NEW, ...ANNEXES6_NEW.craft6 }, home6: { ...TOWERS6_NEW, ...ANNEXES6_NEW.home6, ...HOMES6_NEW }, research5: { ...RESEARCH_STYLE, ...RESEARCH6_NEW },
};
