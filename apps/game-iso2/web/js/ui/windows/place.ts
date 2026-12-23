/** Where a dialog goes on the screen: numbers only, so it is tested without a page. */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Under this width or height, a dialog takes all the room between the two bars. */
export const SMALL = { w: 760, h: 420 };
export const isSmall = (area: Box): boolean => area.w < SMALL.w || area.h < SMALL.h;

const GAP = 8;

/** Keeps a dialog whole inside the area (its head first when it is too tall). */
export function inside(box: Box, area: Box): Box {
  const w = Math.min(box.w, area.w), h = Math.min(box.h, area.h);
  return { x: Math.round(Math.max(area.x, Math.min(box.x, area.x + area.w - w))), y: Math.round(Math.max(area.y, Math.min(box.y, area.y + area.h - h))), w, h };
}

/**
 * The place of a new dialog of `w` x `h`: the middle; with others open, the free side of the last one, else a step
 * down and right of it so that its head stays in sight.
 */
export function placeNew(w: number, h: number, area: Box, open: Box[]): Box {
  const middle = inside({ x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h }, area);
  const last = open.at(-1);
  if (!last) return middle;
  const right = last.x + last.w + GAP, left = last.x - GAP - middle.w;
  if (right + middle.w <= area.x + area.w) return inside({ ...middle, x: right, y: last.y }, area);
  if (left >= area.x) return inside({ ...middle, x: left, y: last.y }, area);
  return inside({ ...middle, x: last.x + 36, y: last.y + 36 }, area);
}

/** The middle of the screen, between the two columns of cards, when a dialog fits there; else all the room. */
export const clearOf = (area: Box, w: number, left: number, right: number): Box =>
  w <= area.w - left - right ? { ...area, x: area.x + left, w: area.w - left - right } : area;

/** Two dialogs that fit side by side go side by side: the first one moves to make room. Null: they do not fit. */
export function sideBySide(first: Box, w: number, area: Box): { first: Box; x: number } | null {
  const both = first.w + GAP + w;
  if (both > area.w) return null;
  const x = area.x + (area.w - both) / 2;
  return { first: { ...first, x: Math.round(x) }, x: Math.round(x + first.w + GAP) };
}
