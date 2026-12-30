/**
 * The drawings of age 5 redone, by quarter (documents/refonte-ages/kits-age5.html says how). `ATTACHED5`: they
 * stood apart and end a wing of a house now, so their line in quarters/craft5.json or craft6.json changes too. Pure.
 */
import { HOMES5_NEW } from "../homes/age5/homes5New.ts";
import { RESEARCH_STYLE } from "../research/age56/labs6New.ts";
import { RESEARCH5_REDRAWN, STORES5_NEW } from "./quarters5New.ts";
import type { Model } from "../research/researchTools.ts";
import { WORKS5_NEW } from "../crafts/age5/works5New.ts";

const { study5, calc5, press5, basin5 } = RESEARCH_STYLE;
export const KITS5_NEW: Readonly<Record<string, Readonly<Record<string, Model>>>> = {
  craft5: WORKS5_NEW, home5: HOMES5_NEW, research5: { study5, calc5, press5, basin5, ...RESEARCH5_REDRAWN }, store5: STORES5_NEW,
};
