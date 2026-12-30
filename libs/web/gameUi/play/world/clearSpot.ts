/** Where a floating mark may stand without covering the cards of the screen: the nearest free place to the one it wants. Pure. */
import type { Point } from "@iso-engine/game/types.ts";

export interface Box extends Point {
  w: number;
  h: number;
}
/** Gives the top left corner a mark takes, from the one it wants. */
export type Clear = (want: Box) => Point;

/** Px left between a mark and a card, and round the screen. */
const GAP = 8;

export const overlap = (a: Box, b: Box, gap = 0): boolean => a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;

/** Inside the screen, and off every card; when there is no room at all, only inside the screen. */
export function clearSpot(want: Box, cards: readonly Box[], width: number, height: number): Point {
  const { w, h } = want, inX = (x: number) => Math.max(GAP, Math.min(width - w - GAP, x)), inY = (y: number) => Math.max(GAP, Math.min(height - h - GAP, y));
  const first = { x: inX(want.x), y: inY(want.y) }, free = (p: Point) => !cards.some((c) => overlap({ ...p, w, h }, c, GAP - 0.5));
  if (free(first)) return first;
  const xs = [first.x, ...cards.flatMap((c) => [inX(c.x - w - GAP), inX(c.x + c.w + GAP)])], ys = [first.y, ...cards.flatMap((c) => [inY(c.y - h - GAP), inY(c.y + c.h + GAP)])];
  let best = first, near = Infinity;
  for (const x of xs) {
    for (const y of ys) {
      const far = Math.hypot(x - want.x, y - want.y);
      if (far < near && free({ x, y })) best = { x, y }, near = far;
    }
  }
  return best;
}
