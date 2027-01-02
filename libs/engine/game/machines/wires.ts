/**
 * What runs between buildings, apart from its drawing: the to-and-fro of the vehicles and porters of
 * the links. Pure.
 */
import type { Placed, Point } from "../types.ts";

/** The middle of a building, in tiles (a tile (x, y) covers [x, x + 1] × [y, y + 1]). */
export const middleOf = (p: Placed): Point => ({
  x: p.cells.reduce((n, c) => n + c.x, 0) / p.cells.length + 0.5,
  y: p.cells.reduce((n, c) => n + c.y, 0) / p.cells.length + 0.5,
});

/** Where on its way a vehicle is at `time`: there and back, 0 to 1. */
export const shuttle = (time: number, trip: number): number => {
  const k = (time / Math.max(1, trip)) % 2;
  return k <= 1 ? k : 2 - k;
};

/** The same, with its heading: `done` is the share of the way of this leg, from where it left. */
export function shuttleLeg(time: number, trip: number): { back: boolean; done: number } {
  const t = shuttle(time, trip), back = (time / trip) % 2 > 1;
  return { back, done: back ? 1 - t : t };
}
