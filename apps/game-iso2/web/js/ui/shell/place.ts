/** Where a window goes on the screen: numbers only, so it is tested without a page. */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Under this width or height, a window takes all the room between the bars. */
export const SMALL = { w: 640, h: 360 };
/** A phone, as the sheets define it (theme.css): one window at a time, on the whole screen. */
export const PHONE = "(max-width: 900px), (max-height: 520px)";
export const isSmall = (area: Box & { phone?: boolean }): boolean => !!area.phone || area.w < SMALL.w || area.h < SMALL.h;

export const GAP = 10;
/** A window over another one leaves its head in sight. */
const STEP = 36;

/** Keeps a window whole inside the area (its head first when it is too tall). */
export function inside(box: Box, area: Box): Box {
  const w = Math.min(box.w, area.w), h = Math.min(box.h, area.h);
  return { x: Math.round(Math.max(area.x, Math.min(box.x, area.x + area.w - w))), y: Math.round(Math.max(area.y, Math.min(box.y, area.y + area.h - h))), w, h };
}

/** The room of a new window: right of the left column (`clear`) when it still fits there, so the column stays in sight. */
export const besideColumn = (area: Box & { clear?: number }, w: number): Box =>
  area.clear && area.clear > area.x && area.x + area.w - area.clear >= w ? { x: area.clear, y: area.y, w: area.x + area.w - area.clear, h: area.h } : area;

/**
 * The place of a new window: at the top right of the area, against the column of the day.
 * With another one open: beside it when it fits, else a step down and aside so that its head stays in sight.
 */
export function placeNew(w: number, h: number, area: Box, open: Box[]): Box {
  // one that fills the area (the map) is simply covered
  const last = open.filter((o) => o.w < area.w * 0.9).at(-1);
  if (!last) return inside({ x: area.x + area.w - w, y: area.y, w, h }, area);
  if (last.x - GAP - w >= area.x) return inside({ x: last.x - GAP - w, y: last.y, w, h }, area);
  if (last.x + last.w + GAP + w <= area.x + area.w) return inside({ x: last.x + last.w + GAP, y: last.y, w, h }, area);
  return inside({ x: last.x - STEP, y: last.y + STEP, w, h }, area);
}

/** A second window next to `by`: at its left, else at its right; null: no room there. */
export function beside(w: number, h: number, by: Box, area: Box): Box | null {
  const x = by.x - GAP - w >= area.x ? by.x - GAP - w : by.x + by.w + GAP + w <= area.x + area.w ? by.x + by.w + GAP : null;
  return x === null ? null : inside({ x, y: by.y, w, h }, area);
}
