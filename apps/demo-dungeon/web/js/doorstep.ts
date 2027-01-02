/** Where one stands before a house: the free tile beside it that is seen, by a street, away from the others. Pure. */
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { FAR, type Field, middle, tileAt } from "./beasts/field.ts";
import { type Grid, levelAt } from "./walk.ts";

/** Tiles between two of them, at least where it can be. */
const APART = 2.8;
/** How high the houses reach, by tile. */
export function topsOf(g: Grid, houses: readonly { cells: number[]; top: number }[]): Map<number, number> {
  const tops = new Map<number, number>();
  for (const { cells, top } of houses) for (const c of cells) tops.set(c, Math.max(...cells.map((c) => g.level[c])) * LEVEL_Z + top);
  return tops;
}
/** Whether a house stands between that ground and who looks at it: one looks along the tiles' corners, 0.82 down for each. */
export function hiddenAt(g: Grid, tops: ReadonlyMap<number, number>, x: number, y: number): boolean {
  const z = Math.max(0, levelAt(g, x, y)) * LEVEL_Z;
  for (let k = 1; k <= 10; k++) if ((tops.get(tileAt(g, x - k, y - k)) ?? -9) > z + 0.82 * k) return true;
  return false;
}
/** `field`: the ways from where one starts; `taken`: the others; `clear`: ground to keep off. */
export function doorstep(g: Grid, cells: number[], field: Field, tops: ReadonlyMap<number, number>, streets: ReadonlySet<number>, taken: readonly { x: number; y: number }[], clear?: { x: number; y: number; r: number }): { x: number; y: number } | null {
  const own = new Set(cells), mid = cells.map((c) => middle(g, c)), cx = mid.reduce((s, c) => s + c.x, 0) / mid.length, cy = mid.reduce((s, c) => s + c.y, 0) / mid.length;
  let best: { x: number; y: number; cost: number } | null = null;
  for (const c of cells) for (const d of [1, -1, g.w, -g.w, 2, -2, 2 * g.w, -2 * g.w, g.w + 1, g.w - 1, 1 - g.w, -1 - g.w]) {
    const i = c + d;
    if (own.has(i) || g.solid[i] || field[i] >= FAR) continue;
    const { x, y } = middle(g, i), near = Math.min(9, ...taken.map((s) => Math.hypot(s.x - x, s.y - y)));
    const cost = (x - cx + y - cy) * 0.5 + Math.hypot(x - cx, y - cy) * 0.3 + (streets.has(i) ? 0 : 1) + (hiddenAt(g, tops, x, y) ? 40 : 0) + Math.max(0, APART - near) * 4 + (clear ? Math.max(0, clear.r - Math.hypot(clear.x - x, clear.y - y)) * 6 : 0) + field[i] * 0.002;
    if (!best || cost < best.cost) best = { x, y, cost };
  }
  return best;
}
