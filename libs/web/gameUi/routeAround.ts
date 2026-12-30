/**
 * The way of a trail round what is in the way (buildings, water, rocks): the shortest one, straight pieces preferred
 * (each turn costs a little). A-star on the tiles round the two ends. Pure: the caller says what a tile costs.
 */
import { Heap } from "@iso-engine/core/heap.ts";
import type { Point } from "@iso-engine/game/types.ts";

/** How far outside the two ends a way may go, and how wide the searched square may be. */
const MARGIN = 12, MAX_SIDE = 90;
const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** Small beside one tile: it only chooses the straighter of two ways as long. */
const TURN = 0.2;

/** The tiles from `a` to `b`, both included, or null. `cost`: what a tile costs, or null when a trail cannot go there. */
export function findAround(a: Point, b: Point, cost: (t: Point) => number | null): Point[] | null {
  const x0 = Math.min(a.x, b.x) - MARGIN, y0 = Math.min(a.y, b.y) - MARGIN;
  const w = Math.abs(a.x - b.x) + 2 * MARGIN + 1, h = Math.abs(a.y - b.y) + 2 * MARGIN + 1;
  if (w > MAX_SIDE || h > MAX_SIDE || cost(a) === null || cost(b) === null) return null;
  // a state is a tile and the way it was entered (4 directions)
  const best = new Float64Array(w * h * 4).fill(Infinity), back = new Int32Array(w * h * 4).fill(-1);
  const known = new Map<number, number | null>(), heap = new Heap<[number, number]>((a, b) => a[0] < b[0]);
  const tileCost = (i: number) => {
    if (!known.has(i)) known.set(i, cost({ x: x0 + i % w, y: y0 + Math.floor(i / w) }));
    return known.get(i)!;
  };
  const left = (i: number) => Math.abs(x0 + i % w - b.x) + Math.abs(y0 + Math.floor(i / w) - b.y);
  const start = (a.y - y0) * w + a.x - x0, goal = (b.y - y0) * w + b.x - x0;
  for (let d = 0; d < 4; d++) best[start * 4 + d] = 0, heap.push([left(start), start * 4 + d]);
  while (heap.size) {
    const [, s] = heap.pop()!;
    const i = s >> 2, from = s & 3;
    if (i === goal) {
      const way: Point[] = [];
      for (let k = s; k >= 0; k = back[k]) way.push({ x: x0 + (k >> 2) % w, y: y0 + Math.floor((k >> 2) / w) });
      return way.reverse();
    }
    for (let d = 0; d < 4; d++) {
      const x = i % w + STEPS[d][0], y = Math.floor(i / w) + STEPS[d][1];
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const j = y * w + x, c = tileCost(j);
      if (c === null) continue;
      const total = best[s] + c + (d === from || i === start ? 0 : TURN), k = j * 4 + d;
      if (total < best[k]) best[k] = total, back[k] = s, heap.push([total + left(j), k]);
    }
  }
  return null;
}
