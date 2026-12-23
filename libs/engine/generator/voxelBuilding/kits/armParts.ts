/**
 * The arm that moves a piece from one place to another: a turning base, two limbs, a claw. Kit frame;
 * each limb is drawn one tile long along y from the origin, the page turns and stretches it.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { rod } from "./camp.ts";
import { box, cyl } from "./hameauOutils.ts";

/** The height of the shoulder over the ground. */
export const SHOULDER = 0.46;

export const armBase = (): Primitive[] => [
  box("wStoneB", 0.3, 0.3, 0.05, 0, 0, 0), cyl("wIron", 0.13, 0.07, 0, 0, 0.05, 10), cyl("wBrass", 0.1, 0.03, 0, 0, 0.12, 12), cyl("wRust", 0.065, SHOULDER - 0.18, 0, 0, 0.15, 8),
  box("wPlateB", 0.14, 0.12, 0.09, 0, 0, SHOULDER - 0.06), cyl("wCopper", 0.05, 0.14, -0.11, -0.04, 0.12, 8), ...[0, 1, 2, 3].map((i) => box("wIronHi", 0.03, 0.03, 0.02, (i % 2 ? 1 : -1) * 0.11, (i < 2 ? 1 : -1) * 0.11, 0.05)),
];
export const armUpper = (): Primitive[] => [-1, 1].flatMap((s) => [rod([s * 0.04, 0, 0], [s * 0.035, 1, 0], 0.028, 0.022, "wOchre", 6)]).concat(
  rod([-0.075, 0, 0], [0.075, 0, 0], 0.04, 0.04, "wIron", 8), rod([-0.06, 1, 0], [0.06, 1, 0], 0.035, 0.035, "wIronHi", 8), rod([0, 0.12, 0.045], [0, 0.7, 0.045], 0.02, 0.012, "wCopper", 6));
export const armFore = (): Primitive[] => [rod([0, 0, 0], [0, 1, 0], 0.03, 0.02, "wRed", 7), rod([0, 0.05, -0.03], [0, 0.8, -0.028], 0.009, 0.009, "wIronHi", 5), rod([-0.05, 1, 0], [0.05, 1, 0], 0.026, 0.026, "wBrass", 8)];
/** The claw, hanging under its wrist at z = 0. */
export const armClaw = (): Primitive[] => [cyl("wIron", 0.035, 0.035, 0, 0, -0.035, 8), box("wIronHi", 0.19, 0.04, 0.025, 0, 0, -0.06),
  ...[-1, 1].flatMap((s) => [rod([s * 0.085, 0, -0.05], [s * 0.1, 0, -0.12], 0.016, 0.014, "wIron", 5), rod([s * 0.1, 0, -0.12], [s * 0.05, 0, -0.17], 0.014, 0.006, "wRustB", 5)])];
