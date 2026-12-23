/** A street in one gesture: the widths offered and the tiles a wide street takes along the drawn line. Pure. */
import type { Point } from "./types.ts";

export const WIDTHS = [["Sentier", 1], ["Ruelle", 2], ["Rue", 3], ["Boulevard", 6]] as const;
export const STREET_UNLOCK = "ville_pierre";

/** The tiles of a band `width` wide along the drawn line (each tile once, the line's own first). Pure. */
export function widen(line: Point[], width: number): Point[] {
  const seen = new Set<string>(), out: Point[] = [];
  const low = -Math.floor((width - 1) / 2), add = (x: number, y: number) => {
    if (!seen.has(`${x},${y}`)) seen.add(`${x},${y}`), out.push({ x, y });
  };
  for (const t of line) add(t.x, t.y);
  for (const t of line) for (let dy = 0; dy < width; dy++) for (let dx = 0; dx < width; dx++) add(t.x + low + dx, t.y + low + dy);
  return out;
}
