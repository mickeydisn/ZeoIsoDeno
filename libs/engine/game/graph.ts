/**
 * The graph of the camp: buildings are the nodes, path tiles are the links.
 * Two buildings are linked when one chain of path tiles touches both. No path,
 * no worker, no production.
 *
 * A tile touches a building when it is next to one of its cells (sides or corners).
 * Path tiles are joined by their sides and corners too, so a path drawn with a
 * brush, with a few diagonal steps, stays in one piece. A step through a corner
 * is 1.41 times longer, and never squeezes between two obstacles (buildings, water).
 */
import { kindOf, PATH_KINDS } from "./roads.ts";
import type { GameState, Placed, Point, Rules, WorldView } from "./types.ts";

export const tileKey = (x: number, y: number) => `${x},${y}`;

const AROUND: readonly Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 1, y: 1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
];

const placedOf = (s: GameState, id: number) => s.placed.find((p) => p.id === id);

/** The middle of a building (the average of its cells), where a citizen stands to use it. */
export function centerOf(p: Placed): Point {
  if (!p.cells.length) return { x: p.x, y: p.y };
  let x = 0, y = 0;
  for (const c of p.cells) {
    x += c.x;
    y += c.y;
  }
  return { x: x / p.cells.length, y: y / p.cells.length };
}

/** The path tiles that touch a building. */
function doorsOf(s: GameState, p: Placed): string[] {
  const out = new Set<string>();
  for (const c of p.cells) {
    for (const d of AROUND) {
      const k = tileKey(c.x + d.x, c.y + d.y);
      if (s.paths[k] && s.paths[k] !== "belt") out.add(k);
    }
  }
  return [...out];
}

/**
 * The way from building `a` to building `b` over the path tiles: the points to walk
 * through (the middle of `a`, the tiles, the middle of `b`), the fastest one. null when
 * they are not linked. Costs are whole numbers and equal costs keep the order they were
 * found in, so the same state always gives the same way.
 */
export function route(s: GameState, a: number, b: number, rules?: Rules, view?: WorldView): Point[] | null {
  const pa = placedOf(s, a), pb = placedOf(s, b);
  if (!pa || !pb) return null;
  const starts = doorsOf(s, pa);
  const goals = new Set(doorsOf(s, pb));
  if (!starts.length || !goals.size) return null;
  const kinds = rules?.settings.pathKinds ?? PATH_KINDS;
  const built = new Set<string>();
  for (const p of s.placed) for (const c of p.cells) built.add(tileKey(c.x, c.y));
  const blocked = (x: number, y: number) => {
    const k = tileKey(x, y);
    return built.has(k) || (!s.paths[k] && !!view?.water?.([{ x, y }]).length);
  };
  /** Half a straight step on this tile: the time it takes, in whole numbers. */
  const half = (k: string) => Math.round(50 / kinds[kindOf(s.paths[k])].speed);

  const from = new Map<string, string | null>();
  const best = new Map<string, number>();
  const open = queue();
  for (const k of starts) {
    from.set(k, null);
    best.set(k, 0);
    open.put(k, 0);
  }
  let found: string | null = null;
  for (let it = open.take(); it; it = open.take()) {
    const { k, cost } = it;
    if (cost > best.get(k)!) continue;
    if (goals.has(k)) {
      found = k;
      break;
    }
    const [x, y] = k.split(",").map(Number);
    for (const d of AROUND) {
      const nk = tileKey(x + d.x, y + d.y);
      if (!s.paths[nk] || s.paths[nk] === "belt") continue; // nobody walks on a belt
      const corner = d.x !== 0 && d.y !== 0;
      if (corner && blocked(x + d.x, y) && blocked(x, y + d.y)) continue;
      const step = half(k) + half(nk);
      const total = cost + (corner ? Math.round(step * Math.SQRT2) : step);
      if (total < (best.get(nk) ?? Infinity)) {
        best.set(nk, total);
        from.set(nk, k);
        open.put(nk, total);
      }
    }
  }
  if (found === null) return null;
  const tiles: Point[] = [];
  for (let k: string | null = found; k !== null; k = from.get(k) ?? null) {
    const [x, y] = k.split(",").map(Number);
    tiles.push({ x, y });
  }
  tiles.reverse();
  return [centerOf(pa), ...tiles, centerOf(pb)];
}

/** The tiles still to look at, the cheapest first, then the oldest (a binary heap). */
function queue() {
  const heap: { k: string; cost: number; n: number }[] = [];
  let count = 0;
  const before = (i: number, j: number) => (heap[i].cost - heap[j].cost || heap[i].n - heap[j].n) < 0;
  const swap = (i: number, j: number) => [heap[i], heap[j]] = [heap[j], heap[i]];
  return {
    put(k: string, cost: number) {
      heap.push({ k, cost, n: count++ });
      for (let i = heap.length - 1; i > 0 && before(i, (i - 1) >> 1); i = (i - 1) >> 1) swap(i, (i - 1) >> 1);
    },
    take() {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last!;
        for (let i = 0;;) {
          let m = i;
          for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && before(c, m)) m = c;
          if (m === i) break;
          swap(i, m);
          i = m;
        }
      }
      return top;
    },
  };
}

/** True when a chain of path tiles touches both buildings. */
export const linked = (s: GameState, a: number, b: number, rules?: Rules, view?: WorldView): boolean => route(s, a, b, rules, view) !== null;

/** Length of a route, in tiles. */
export function routeLength(points: readonly Point[]): number {
  let n = 0;
  for (let i = 1; i < points.length; i++) n += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return n;
}
