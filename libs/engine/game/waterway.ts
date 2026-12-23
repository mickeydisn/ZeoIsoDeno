/**
 * The way of a boat: from the water near one place to the water near another, over water tiles only,
 * away from the coast when there is room, never under a low bridge. Pure: the caller says what is water.
 */
import type { GameState, Point } from "./types.ts";

/** How far from a town its quay may be, and how far round the two towns the way may go. */
export const QUAY_REACH = 20;
/** With a lighthouse the boats come in from farther, and find their way at night. */
export const LIT_REACH = 35;
export const quayReach = (placed: { build: string; built: boolean }[]): number => placed.some((p) => p.built && p.build === "lighthouse") ? LIT_REACH : QUAY_REACH;
const MARGIN = 40, MAX_SIDE = 240;
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

/** The tiles among `tiles` that a boat can sail. */
export type Navigable = (tiles: Point[]) => Point[];

/** The bridges no boat passes under: all but the high ones. */
export const lowBridges = (s: Pick<GameState, "bridges" | "decks">): Set<string> => new Set(Object.keys(s.bridges).filter((k) => s.decks?.[k] === undefined));

/** The turning points of a way on water from near `from` to near `to`, or null when there is none. */
export function findWaterway(from: Point, to: Point, navigable: Navigable, bridges: Set<string> = new Set(), reach = QUAY_REACH): Point[] | null {
  const x0 = Math.floor(Math.min(from.x, to.x)) - MARGIN, y0 = Math.floor(Math.min(from.y, to.y)) - MARGIN;
  const w = Math.ceil(Math.abs(to.x - from.x)) + 2 * MARGIN + 1, h = Math.ceil(Math.abs(to.y - from.y)) + 2 * MARGIN + 1;
  if (w > MAX_SIDE || h > MAX_SIDE) return null;
  const all = Array.from({ length: w * h }, (_, i) => ({ x: x0 + i % w, y: y0 + Math.floor(i / w) }));
  const wet = new Uint8Array(w * h);
  for (const t of navigable(all)) if (!bridges.has(`${t.x},${t.y}`)) wet[(t.y - y0) * w + t.x - x0] = 1;

  // how close the land is: 2 next to it, 1 one tile further
  const coast = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!wet[y * w + x]) continue;
      for (let r = 1; r <= 2 && !coast[y * w + x]; r++) {
        for (const [dx, dy] of STEPS) {
          const a = x + dx * r, b = y + dy * r;
          if (a >= 0 && b >= 0 && a < w && b < h && !wet[b * w + a]) coast[y * w + x] = 3 - r;
        }
      }
    }
  }

  const near = (p: Point) => (i: number) => Math.hypot(x0 + i % w - p.x, y0 + Math.floor(i / w) - p.y);
  const fromStart = near(from), fromEnd = near(to);
  // every water tile near the start is a quay to leave from, the nearest one preferred
  const cost = new Float64Array(w * h).fill(Infinity), back = new Int32Array(w * h).fill(-1), heap = new Heap();
  for (let i = 0; i < w * h; i++) {
    if (wet[i] && fromStart(i) <= reach) cost[i] = fromStart(i) * 3, heap.push(cost[i] + fromEnd(i), i);
  }
  let goal = -1, best = Infinity;
  while (heap.size) {
    const [estimate, i] = heap.pop();
    if (estimate >= best) break;
    const d = fromEnd(i);
    // the landing: as close to the town as the water goes
    if (d <= reach && cost[i] + d * 3 < best) best = cost[i] + d * 3, goal = i;
    const x = i % w, y = Math.floor(i / w);
    for (const [dx, dy, len] of STEPS) {
      const a = x + dx, b = y + dy, j = b * w + a;
      if (a < 0 || b < 0 || a >= w || b >= h || !wet[j]) continue;
      // no squeezing between two corners of land
      if (dx && dy && (!wet[y * w + a] || !wet[b * w + x])) continue;
      const c = cost[i] + len * (1 + coast[j]);
      if (c < cost[j]) cost[j] = c, back[j] = i, heap.push(c + fromEnd(j), j);
    }
  }
  if (goal < 0) return null;
  const way: Point[] = [];
  for (let i = goal; i >= 0; i = back[i]) way.push({ x: x0 + i % w, y: y0 + Math.floor(i / w) });
  way.reverse();
  // only the turning points
  return way.filter((p, i) => i === 0 || i === way.length - 1 || p.x - way[i - 1].x !== way[i + 1].x - p.x || p.y - way[i - 1].y !== way[i + 1].y - p.y);
}

/** A small binary heap of (priority, tile). */
export class Heap {
  private items: [number, number][] = [];
  get size() {
    return this.items.length;
  }
  push(priority: number, value: number): void {
    const a = this.items;
    let i = a.push([priority, value]) - 1;
    while (i && a[(i - 1) >> 1][0] > priority) a[i] = a[(i - 1) >> 1], i = (i - 1) >> 1;
    a[i] = [priority, value];
  }
  pop(): [number, number] {
    const a = this.items, top = a[0], last = a.pop()!;
    if (!a.length) return top;
    let i = 0;
    for (;;) {
      let k = i * 2 + 1;
      if (k >= a.length) break;
      if (k + 1 < a.length && a[k + 1][0] < a[k][0]) k++;
      if (a[k][0] >= last[0]) break;
      a[i] = a[k], i = k;
    }
    a[i] = last;
    return top;
  }
}
