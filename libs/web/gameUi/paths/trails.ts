/** What the player draws tile by tile: the tiles between two places of the mouse. */
import type { Point } from "@iso-engine/game/types.ts";

/** The buildings that close a place: drawn in a line while the button is held. The others go one click each. */
export const LINED: ReadonlySet<string> = new Set(["mur", "pen_fence", "deco_haie"]);

/** The tiles from `a` to `b`, both included, one step at a time (a fast mouse skips no tile). */
export function lineTiles(a: Point, b: Point): Point[] {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: Math.round(a.x + ((b.x - a.x) * i) / Math.max(1, n)),
    y: Math.round(a.y + ((b.y - a.y) * i) / Math.max(1, n)),
  }));
}
