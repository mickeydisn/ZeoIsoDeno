/**
 * The redrawn drawings of age 6, by quarter (documents/refonte-ages/kits-age6.html). Each group is spread last in
 * its quarter of QUARTER_MODELS (quarters.ts). Names and parts are those of the drawings they replace, but for the
 * `ATTACHED6`: they stood apart and end a wing of a house now, so their line in grow/quarters/*6.json changes too. Pure.
 */
import { ANNEXES6_NEW } from "../homes/age6/annexes6New.ts";
import { HALLS6_NEW } from "../crafts/age6/halls6New.ts";
import { HOMES6_NEW } from "../homes/age6/homes6New.ts";
import { RESEARCH_STYLE } from "../research/age56/labs6New.ts";
import { CANS6_NEW } from "../crafts/age6/cans6New.ts";
import type { Model } from "../research/researchTools.ts";
import { RESEARCH6_NEW } from "../research/age56/research6New.ts";
import { TOWERS6_NEW } from "../homes/age6/towers6New.ts";
import { VATS6_NEW } from "../crafts/age6/vats6New.ts";
import { WORKS6_NEW } from "../crafts/age6/works6New.ts";

/** The storage takes its silos, its cooling tower and its signal box from the kits of the works (grow/quarters/store5.json, `borrow`). */
export const KITS6_NEW: Readonly<Record<string, Readonly<Record<string, Model>>>> = {
  craft6: { ...HALLS6_NEW, ...CANS6_NEW, ...WORKS6_NEW, ...VATS6_NEW, ...ANNEXES6_NEW.craft6 }, home6: { ...TOWERS6_NEW, ...ANNEXES6_NEW.home6, ...HOMES6_NEW }, research5: { ...RESEARCH_STYLE, ...RESEARCH6_NEW },
};
