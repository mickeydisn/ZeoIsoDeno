/** The way of a guard from one place to another: along the squares, at right angles, with as few turns as can be. Pure. */
import type { Spot } from "../beasts/arena.ts";
import { middle, tileAt } from "../beasts/field.ts";
import { type Grid, walk } from "../walk.ts";

const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
/** What a tile costs, a turn more, a tile where a line already goes more. */
const TILE = 10, TURN = 30, USED = 12, RING = 64;

/** The tiles from a to b, both in it; none: no way. */
export function route(g: Grid, a: Spot, b: Spot, half: number, used: ReadonlySet<number>): number[] {
  const n = g.w * g.h * 4, cost = new Int32Array(n).fill(1e9), from = new Int32Array(n).fill(-1), start = tileAt(g, a.x, a.y), goal = tileAt(g, b.x, b.y);
  const ring: number[][] = Array.from({ length: RING }, () => []);
  for (let d = 0; d < 4; d++) cost[start * 4 + d] = 0, ring[0].push(start * 4 + d);
  for (let c = 0, left = 4; left; c++) {
    const list = ring[c % RING];
    for (const s of list) {
      left--;
      if (cost[s] !== c) continue;
      const i = s >> 2;
      if (i === goal) {
        const way = [];
        for (let at = s; at >= 0; at = from[at]) way.push(at >> 2);
        return way.reverse();
      }
      const at = middle(g, i);
      SIDES.forEach(([dx, dy], d) => {
        const to = i + dx + dy * g.w, k = to * 4 + d;
        if (to < 0 || to >= g.w * g.h || g.solid[to]) return;
        const next = c + TILE + (d === (s & 3) ? 0 : TURN) + (used.has(to) ? USED : 0);
        if (next >= cost[k]) return;
        const there = walk(g, at, dx, dy, half);
        if (Math.hypot(there.x - at.x - dx, there.y - at.y - dy) > 1e-6) return;
        cost[k] = next, from[k] = s, ring[next % RING].push(k), left++;
      });
    }
    list.length = 0;
  }
  return [];
}
