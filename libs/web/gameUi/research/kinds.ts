/**
 * The mark of a research, two facts told apart: what it brings (a building, or an improvement of what exists) and
 * whether it is part of a quarter (groups.ts). The same words on a tile, the legend and the panel.
 */
import type { Rules, UnlockDef } from "@iso-engine/game/types.ts";

export type Brings = "building" | "better";
/** What the legend shows, and highlights. */
export type Mark = Brings | "quarter";

export const MARKS: readonly [Mark, string][] = [["building", "Bâtiment"], ["better", "Amélioration"], ["quarter", "Fait partie d’un quartier"]];
export const markName = (k: Mark): string => MARKS.find(([id]) => id === k)![1];

/** A research that opens a building; every other one makes better what exists. */
export const kindOf = (_rules: Rules, u: UnlockDef): Brings => u.effects.builds?.length ? "building" : "better";
