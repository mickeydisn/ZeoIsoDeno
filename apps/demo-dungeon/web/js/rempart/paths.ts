/**
 * Where the monsters of « Le Rempart » walk: to the nearest mine that stands, round what bars them, or through it when the way
 * round is too long. Reckoned anew each time a mine or a wall comes or goes. Pure.
 */
import { inYard } from "../foundry/ground.ts";
import type { Plant } from "../foundry/types.ts";

export const NEAR = [[1, 0, 1, 4], [0, 1, 2, 8], [-1, 0, 4, 1], [0, -1, 8, 2]] as const;
export const FAR = 1e9;
/** What a tile of wall, and a thing of the player, are worth in tiles walked: they go round one while the way round is shorter. */
export const BARRED = 16, BUILT = 60;

/** One step from a cell: nothing there, no fence between, no step too high. -1: it cannot. `own`: the buildings one may force a way through. */
export function stepTo(p: Plant, c: number, [dx, dy, bit, back]: (typeof NEAR)[number], own?: (c: number) => boolean): number {
  const { w, h, level, solid, walls } = p.grid, x = c % w + dx, y = Math.floor(c / w) + dy;
  if (x < 0 || y < 0 || x >= w || y >= h) return -1;
  const to = y * w + x;
  if (solid[to] || level[to] < 0 || p.house.has(to) && !own?.(to)) return -1;
  return (walls && (walls[c] & bit || walls[to] & back)) || Math.abs(level[c] - level[to]) > 2 ? -1 : to;
}
/** From each cell, what it costs to get to the nearest of these; `costs`: what a tile asks besides the step onto it. */
export function flow(p: Plant, goals: readonly number[], costs: (c: number) => number = () => 0, own?: (c: number) => boolean): Int32Array {
  const way = new Int32Array(p.grid.w * p.grid.h).fill(FAR), rows: number[][] = [[...goals]];
  for (const c of goals) way[c] = 0;
  // (one row for each cost: the cells are taken in order)
  for (let n = 0; n < rows.length; n++) for (const c of rows[n] ?? []) {
    if (way[c] !== n) continue;
    const next = n + 1 + costs(c);
    for (const near of NEAR) {
      const to = stepTo(p, c, near, own);
      if (to >= 0 && way[to] > next) way[to] = next, (rows[next] ??= []).push(to);
    }
  }
  return way;
}
/** The way from a cell down to a goal, tile by tile, as straight as may be. */
export function trace(p: Plant, way: Int32Array, from: number, costs: (c: number) => number = () => 0, own?: (c: number) => boolean): number[] {
  const lane = [from];
  let last = -1;
  for (let c = from; way[c] > 0 && way[c] < FAR;) {
    const next = NEAR.map((n, d) => ({ c: stepTo(p, c, n, own), d })).filter((o) => o.c >= 0 && way[o.c] + 1 + costs(o.c) === way[c]).sort((a, b) => Number(b.d === last) - Number(a.d === last))[0];
    if (!next) break;
    lane.push(c = next.c), last = next.d;
  }
  return lane;
}
/** From a door of the fence straight out, tile by tile. */
export function outside(p: Plant, door: readonly number[], away: number): number[] {
  const ways = NEAR.map((n) => {
    const out: number[] = [];
    for (let c = stepTo(p, door[0], n); c >= 0 && !inYard(p, c) && out.length < away; c = stepTo(p, c, n)) out.push(c);
    return out;
  });
  return ways.reduce((a, b) => b.length > a.length ? b : a);
}
