/**
 * Where a passing message stands when a window is open: in the free room between the left column and the window, else
 * under the column, never over a title or a cross.
 */
export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const LEAST = 200, MOST = 560, GAP = 12;

/** `top`: where it stands with no window. Null: no window, it stays there. */
export function saidPlace(column: Rect | null, windows: Rect[], page: { w: number; h: number }, top: number): { x: number; y: number; w: number } | null {
  if (!windows.length) return null;
  const from = (column?.right ?? 0) + GAP;
  const to = Math.min(page.w, ...windows.filter((w) => w.right > from).map((w) => w.left)) - GAP;
  if (to - from >= LEAST) return { x: from, y: top, w: Math.min(MOST, to - from) };
  return { x: column?.left ?? GAP, y: Math.min((column?.bottom ?? top) + GAP, page.h - 60), w: Math.max(LEAST, (column?.right ?? 0) - (column?.left ?? 0)) };
}
