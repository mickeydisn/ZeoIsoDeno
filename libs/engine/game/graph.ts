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
function doorsOf(paths: GameState["paths"], p: Placed): string[] {
  const out = new Set<string>();
  for (const c of p.cells) {
    for (const d of AROUND) {
      const k = tileKey(c.x + d.x, c.y + d.y);
      if (paths[k] && paths[k] !== "belt") out.add(k);
    }
  }
  return [...out];
}

/** A search from one building, stopped as soon as the asked one is reached and taken up again for the next. */
interface Search {
  from: Map<string, string | null>;
  best: Map<string, number>;
  /** Tiles already looked at, with their rank: the cheapest (then oldest) has the lowest. */
  done: Map<string, number>;
  open: ReturnType<typeof queue>;
}

/**
 * What the searches share while the paths and the buildings do not change: the built cells, the
 * doors, the groups of joined tiles and the searches already started. It only saves time, a way
 * found with it is the same as without. It is rebuilt by itself when `paths` is replaced.
 */
export interface GraphIndex {
  paths?: GameState["paths"];
  count?: number;
  kinds?: typeof PATH_KINDS;
  water?: WorldView["water"];
  buildings: Map<number, Placed>;
  built: Set<string>;
  doors: Map<number, string[]>;
  group: Map<string, number>;
  searches: Map<number, Search>;
}

export const newGraphIndex = (): GraphIndex => ({ buildings: new Map(), built: new Set(), doors: new Map(), group: new Map(), searches: new Map() });

function refresh(g: GraphIndex, s: GameState, kinds: typeof PATH_KINDS, water: WorldView["water"]) {
  if (g.paths === s.paths && g.count === s.placed.length && g.kinds === kinds && g.water === water) return;
  Object.assign(g, newGraphIndex(), { paths: s.paths, count: s.placed.length, kinds, water });
  for (const p of s.placed) {
    g.buildings.set(p.id, p);
    for (const c of p.cells) g.built.add(tileKey(c.x, c.y));
  }
}

function doorsAt(g: GraphIndex, p: Placed): string[] {
  let d = g.doors.get(p.id);
  if (!d) g.doors.set(p.id, d = doorsOf(g.paths!, p));
  return d;
}

/** The number of the group of joined path tiles that holds `start` (two groups never meet). */
function groupOf(g: GraphIndex, start: string): number {
  const known = g.group.get(start);
  if (known !== undefined) return known;
  const n = g.group.size;
  g.group.set(start, n);
  const todo = [start];
  for (let k = todo.pop(); k !== undefined; k = todo.pop()) {
    const [x, y] = k.split(",").map(Number);
    for (const d of AROUND) {
      const nk = tileKey(x + d.x, y + d.y);
      if (!g.paths![nk] || g.paths![nk] === "belt" || g.group.has(nk)) continue;
      g.group.set(nk, n);
      todo.push(nk);
    }
  }
  return n;
}

function startSearch(starts: string[]): Search {
  const search: Search = { from: new Map(), best: new Map(), done: new Map(), open: queue() };
  for (const k of starts) {
    search.from.set(k, null);
    search.best.set(k, 0);
    search.open.put(k, 0);
  }
  return search;
}

/** Goes on with the search until one of `goals` is reached; returns that tile, or null. */
function reach(g: GraphIndex, q: Search, goals: string[]): string | null {
  // already looked at: the one reached first wins, as a new search would have found it
  let found: string | null = null;
  for (const k of goals) {
    if (q.done.has(k) && (found === null || q.done.get(k)! < q.done.get(found)!)) found = k;
  }
  if (found !== null) return found;
  const paths = g.paths!, kinds = g.kinds!;
  const wanted = new Set(goals);
  const blocked = (x: number, y: number) => {
    const k = tileKey(x, y);
    return g.built.has(k) || (!paths[k] && !!g.water?.([{ x, y }]).length);
  };
  /** Half a straight step on this tile: the time it takes, in whole numbers. */
  const half = (k: string) => Math.round(50 / kinds[kindOf(paths[k])].speed);
  for (let it = q.open.take(); it; it = q.open.take()) {
    const { k, cost } = it;
    if (cost > q.best.get(k)! || q.done.has(k)) continue;
    q.done.set(k, q.done.size);
    const [x, y] = k.split(",").map(Number);
    for (const d of AROUND) {
      const nk = tileKey(x + d.x, y + d.y);
      if (!paths[nk] || paths[nk] === "belt") continue; // nobody walks on a belt
      const corner = d.x !== 0 && d.y !== 0;
      if (corner && blocked(x + d.x, y) && blocked(x, y + d.y)) continue;
      const step = half(k) + half(nk);
      const total = cost + (corner ? Math.round(step * Math.SQRT2) : step);
      if (total < (q.best.get(nk) ?? Infinity)) {
        q.best.set(nk, total);
        q.from.set(nk, k);
        q.open.put(nk, total);
      }
    }
    // the neighbours are put before stopping, so the search can be taken up again
    if (wanted.has(k)) return k;
  }
  return null;
}

/**
 * The way from building `a` to building `b` over the path tiles: the points to walk
 * through (the middle of `a`, the tiles, the middle of `b`), the fastest one. null when
 * they are not linked. Costs are whole numbers and equal costs keep the order they were
 * found in, so the same state always gives the same way. `index`: kept by the caller to
 * answer many questions about the same camp.
 */
export function route(s: GameState, a: number, b: number, rules?: Rules, view?: WorldView, index: GraphIndex = newGraphIndex()): Point[] | null {
  refresh(index, s, rules?.settings.pathKinds ?? PATH_KINDS, view?.water);
  const pa = index.buildings.get(a), pb = index.buildings.get(b);
  if (!pa || !pb) return null;
  const starts = doorsAt(index, pa), goals = doorsAt(index, pb);
  if (!starts.length || !goals.length) return null;
  // connectivity first: a search between two groups of tiles would look at everything for nothing
  const groups = new Set(starts.map((k) => groupOf(index, k)));
  const near = goals.filter((k) => groups.has(groupOf(index, k)));
  if (!near.length) return null;
  let search = index.searches.get(a);
  if (!search) index.searches.set(a, search = startSearch(starts));
  const found = reach(index, search, near);
  if (found === null) return null;
  const tiles: Point[] = [];
  for (let k: string | null = found; k !== null; k = search.from.get(k) ?? null) {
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
