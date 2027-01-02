/**
 * Which picture is painted first when footprints of any size stand beside each other. Pure.
 *
 * One number per picture cannot sort a 5 x 5 building and the people around it. So a large picture is cut in
 * vertical strips, half a tile wide on the screen: in one strip the footprint has ONE nearest tile, and x + y of
 * that tile is the strip's depth. A thing standing beside the footprint is always, strip by strip, wholly behind or
 * wholly in front, so a plain sort on x + y is exact. Large depth: far away, painted first.
 */

/** The strips of a w x h footprint: numbers -h .. w - 1, strip i going from i to i + 1 half tiles right of the front corner. */
export const firstStrip = (h: number): number => -h;
export const lastStrip = (w: number): number => w - 1;

/** Depth of strip `i` of a footprint whose front corner is (x, y). */
export const stripDepth = (x: number, y: number, i: number): number => x + y + (i >= 0 ? i : -i - 1);

/** The strip over a point `half` half tiles right of the front corner (the ends also hold what sticks out). */
export const stripAt = (w: number, h: number, half: number): number =>
  Math.max(firstStrip(h), Math.min(lastStrip(w), Math.floor(half)));

export interface Footprint {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** True when `a` stands behind `b` (footprints that do not overlap). */
export const isBehind = (a: Footprint, b: Footprint): boolean => a.x >= b.x + b.w || a.y >= b.y + b.h;
