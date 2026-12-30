/**
 * The small things of a yard, at a person's size (kits/drawing/scaleTable.ts): what fills the footprint round a dwelling.
 * Each stands at (x, y) on the ground, about 0.35 tile wide at most.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { log, rock, rod } from "../camp/camp.ts";
import { cyl, type Rng } from "./hameauOutils.ts";
import { SIZE } from "./scaleTable.ts";

/** The names of the woods in a kit's palette: the first camp's by default. */
export interface Woods { bark: string; cut: string; pole: string }
const CAMP: Woods = { bark: "bark", cut: "cut", pole: "pole" };
/** The hamlet's woods (kits/village/hameau.ts). */
export const HAMLET: Woods = { bark: "log", cut: "logCut", pole: "pole" };

/** A small stack of split logs, their cut ends to the south. */
export function woodStack(x: number, y: number, w = CAMP): Primitive[] {
  return [[-0.11, 0], [0, 0], [0.11, 0], [-0.055, 1], [0.055, 1], [0, 2]].flatMap(([dx, k], i) =>
    log([x + dx, y - 0.14, 0.055 + k * 0.095], [x + dx, y + 0.14, 0.055 + k * 0.095], 0.055, i % 2 ? w.bark : w.pole, w.cut));
}

/** Two forked posts and a bar, hides or fish hung to dry. */
export function dryingRack(x: number, y: number, hung = ["hideC", "hideB"], w = CAMP): Primitive[] {
  const h = SIZE.door * 0.85, out: Primitive[] = [rod([x - 0.24, y, h], [x + 0.24, y, h], 0.016, 0.016, "polePale", 5)];
  for (const s of [-1, 1]) out.push(rod([x + s * 0.21, y, 0], [x + s * 0.21, y, h + 0.03], 0.022, 0.018, w.pole, 6));
  hung.forEach((role, i) => out.push({ shape: "box", role, size: [0.13, 0.025, 0.24 - i * 0.05], pos: [x - 0.09 + i * 0.18, y, h - 0.25 + i * 0.05] }));
  return out;
}

/** A log to sit on: two stubs and a split trunk, the height of a bench. */
export function logBench(x: number, y: number, w = CAMP): Primitive[] {
  return [-0.13, 0.13].map((dx) => cyl(w.bark, 0.05, SIZE.bench * 0.6, x + dx, y, 0, 8)).concat(
    log([x - 0.21, y, SIZE.bench * 0.75], [x + 0.21, y, SIZE.bench * 0.75], 0.06, w.bark, w.cut));
}

/** A patch of earth with its rows of young vegetables. */
export function vegetables(x: number, y: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [{ shape: "box", role: "dirt", size: [0.4, 0.3, 0.025], pos: [x, y, 0] }];
  for (let i = 0; i < 9; i++) {
    const px = x - 0.13 + (i % 3) * 0.13, py = y - 0.09 + Math.floor(i / 3) * 0.09;
    out.push(rock(i % 4 ? "leaf" : "fruit", px, py, 0.055, 0.06, 0.06, 0.055, rng, 0.25, 0));
  }
  return out;
}
