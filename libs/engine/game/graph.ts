/**
 * The graph of the camp: buildings are the nodes, path tiles are the links.
 * Two buildings are linked when one chain of path tiles touches both. No path,
 * no worker, no production.
 *
 * A tile touches a building when it is next to one of its cells (sides or corners).
 * Path tiles are joined by their sides and corners too, so a path drawn with a
 * brush, with a few diagonal steps, stays in one piece.
 */
import type { GameState, Placed, Point } from "./types.ts";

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
      if (s.paths[k]) out.add(k);
    }
  }
  return [...out];
}

/**
 * The way from building `a` to building `b` over the path tiles: the points to walk
 * through (the middle of `a`, the tiles, the middle of `b`), the shortest one. null when
 * they are not linked.
 */
export function route(s: GameState, a: number, b: number): Point[] | null {
  const pa = placedOf(s, a), pb = placedOf(s, b);
  if (!pa || !pb) return null;
  const starts = doorsOf(s, pa);
  const goals = new Set(doorsOf(s, pb));
  if (!starts.length || !goals.size) return null;
  // breadth-first search over the path tiles
  const from = new Map<string, string | null>();
  let queue = starts;
  for (const k of starts) from.set(k, null);
  let found: string | null = null;
  while (queue.length && found === null) {
    const next: string[] = [];
    for (const k of queue) {
      if (goals.has(k)) {
        found = k;
        break;
      }
      const [x, y] = k.split(",").map(Number);
      for (const d of AROUND) {
        const nk = tileKey(x + d.x, y + d.y);
        if (s.paths[nk] && !from.has(nk)) {
          from.set(nk, k);
          next.push(nk);
        }
      }
    }
    queue = next;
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

/** True when a chain of path tiles touches both buildings. */
export const linked = (s: GameState, a: number, b: number): boolean => route(s, a, b) !== null;

/** Length of a route, in tiles. */
export function routeLength(points: readonly Point[]): number {
  let n = 0;
  for (let i = 1; i < points.length; i++) n += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return n;
}
