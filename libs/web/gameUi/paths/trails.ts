/** The player's paths, in numbers only: the tiles between two places of the mouse. */
import type { Point } from "@iso-engine/game/types.ts";

/** The tiles from `a` to `b`, both included, one step at a time (a fast mouse skips no tile). */
export function lineTiles(a: Point, b: Point): Point[] {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: Math.round(a.x + ((b.x - a.x) * i) / Math.max(1, n)),
    y: Math.round(a.y + ((b.y - a.y) * i) / Math.max(1, n)),
  }));
}
