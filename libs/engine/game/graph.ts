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
import { wayFrom } from "./inside.ts";
import { isBelt } from "./roads.ts";
import { AROUND, type Field, type Grid, grow, newField, newGrid, tileKey } from "./field.ts";
import { PATH_KINDS } from "./roads.ts";
import type { GameState, Placed, Point, Rules, WorldView } from "./types.ts";

export { tileKey };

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

/**
 * How far `from` is from a building, for what is done by hand: from its middle; a growing building (or a part of one)
 * may be large, its middle out of reach of who stands beside it: from its nearest tile.
 */
export function reachTo(p: Placed, from: Point): number {
  const at = p.grow || p.part ? p.cells : [centerOf(p)];
  return Math.min(...at.map((c) => Math.hypot(c.x - from.x, c.y - from.y)));
}

/** The path tiles that touch a building. */
function doorsOf(paths: GameState["paths"], p: Placed): string[] {
  const out = new Set<string>();
  for (const c of p.cells) {
    for (const d of AROUND) {
      const k = tileKey(c.x + d.x, c.y + d.y);
      if (paths[k] && !isBelt(paths[k])) out.add(k);
    }
  }
  return [...out];
}

/**
 * What the questions share while the paths and the buildings do not change: the grid of the path
 * tiles, the doors and the distance fields already worked out. It only saves time, a way found with
 * it is the same as without. It is rebuilt by itself when `paths` is replaced.
 */
export interface GraphIndex {
  paths?: GameState["paths"];
  count?: number;
  kinds?: typeof PATH_KINDS;
  water?: WorldView["water"];
  buildings: Map<number, Placed>;
  grid?: Grid;
  doors: Map<number, number[]>;
  fields: Map<number, Field>;
}

export const newGraphIndex = (): GraphIndex => ({ buildings: new Map(), doors: new Map(), fields: new Map() });

function refresh(g: GraphIndex, s: GameState, kinds: typeof PATH_KINDS, water: WorldView["water"]) {
  if (g.paths === s.paths && g.count === s.placed.length && g.kinds === kinds && g.water === water) return;
  Object.assign(g, newGraphIndex(), { paths: s.paths, count: s.placed.length, kinds, water, grid: undefined });
  for (const p of s.placed) g.buildings.set(p.id, p);
}

function gridOf(g: GraphIndex): Grid {
  if (g.grid) return g.grid;
  const built = new Set<string>();
  for (const p of g.buildings.values()) for (const c of p.cells) built.add(tileKey(c.x, c.y));
  return g.grid = newGrid(g.paths!, built, g.kinds!, g.water);
}

function doorsAt(g: GraphIndex, p: Placed): number[] {
  let d = g.doors.get(p.id);
  if (!d) {
    const grid = gridOf(g);
    // a part of a growing building is reached by the doors of the whole
    const host = p.part ? g.buildings.get(p.part.of) ?? p : p;
    g.doors.set(p.id, d = doorsOf(g.paths!, host).map((k) => grid.id.get(k)!));
  }
  return d;
}

/** The field of the building `a` (kept), with the grid; null when no path tile touches it. */
function fieldOf(s: GameState, a: number, rules: Rules | undefined, view: WorldView | undefined, index: GraphIndex) {
  refresh(index, s, rules?.settings.pathKinds ?? PATH_KINDS, view?.water);
  const pa = index.buildings.get(a);
  const starts = pa && doorsAt(index, pa);
  if (!pa || !starts?.length) return null;
  const grid = gridOf(index);
  let field = index.fields.get(a);
  if (!field) index.fields.set(a, field = newField(grid, centerOf(pa), starts));
  return { grid, field, pa };
}

/** The length of the way that ends on the tile `end`, to the middle of the building there. */
function spanTo(grid: Grid, field: Field, end: number, p: Placed): number {
  const mid = centerOf(p);
  return field.len[end] + Math.hypot(mid.x - grid.x[end], mid.y - grid.y[end]);
}

/** The fastest way from `a` to `b`: the field of `a` and the tile of `b` it ends on. */
function find(s: GameState, a: number, b: number, rules: Rules | undefined, view: WorldView | undefined, index: GraphIndex) {
  const from = fieldOf(s, a, rules, view, index);
  const pb = index.buildings.get(b);
  if (!from || !pb) return null;
  const goals = doorsAt(index, pb);
  if (!goals.length) return null;
  const { grid, field } = from;
  for (;;) {
    let end = -1;
    for (const i of goals) if (field.rank[i] >= 0 && (end < 0 || field.rank[i] < field.rank[end])) end = i;
    if (end >= 0) return { ...from, end, pb };
    if (!grow(grid, field)) return null;
  }
}

/**
 * Of the buildings `ids`, the one with the shortest way from `a` (the first of the list on a tie), null
 * when none is linked: one search for all of them, stopped when no farther one can be shorter.
 */
export function nearest(s: GameState, a: number, ids: readonly number[], rules?: Rules, view?: WorldView, index: GraphIndex = newGraphIndex()): number | null {
  const from = fieldOf(s, a, rules, view, index);
  if (!from || !ids.length) return null;
  const { grid, field } = from;
  const goals = new Map<number, number[]>(); // tile -> the places in `ids` that open on it
  ids.forEach((id, n) => {
    const p = index.buildings.get(id);
    for (const i of p ? doorsAt(index, p) : []) {
      const at = goals.get(i);
      if (at) at.push(n);
      else goals.set(i, [n]);
    }
  });
  if (!goals.size) return null;
  const met = new Set<number>();
  let best = -1, bestLen = Infinity;
  for (let r = 0; met.size < ids.length;) {
    for (; r < field.order.length; r++) {
      for (const n of goals.get(field.order[r]) ?? []) {
        if (met.has(n)) continue;
        met.add(n);
        const len = spanTo(grid, field, field.order[r], index.buildings.get(ids[n])!);
        if (len < bestLen || (len === bestLen && n < best)) [best, bestLen] = [n, len];
      }
    }
    // what is not settled yet costs `cost` or more: too far to be shorter
    if (field.cost / grid.perLen > bestLen || !grow(grid, field)) break;
  }
  return best < 0 ? null : ids[best];
}

/**
 * The way from building `a` to building `b` over the path tiles: the points to walk
 * through (the middle of `a`, the tiles, the middle of `b`), the fastest one. null when
 * they are not linked. `index`: kept by the caller to answer many questions about the same camp.
 */
export function route(s: GameState, a: number, b: number, rules?: Rules, view?: WorldView, index: GraphIndex = newGraphIndex()): Point[] | null {
  const way = find(s, a, b, rules, view, index);
  if (!way) return null;
  const tiles: Point[] = [];
  for (let i = way.end; i >= 0; i = way.field.from[i]) tiles.push({ x: way.grid.x[i], y: way.grid.y[i] });
  tiles.reverse();
  // a growing building is left and entered by its courts and paths
  const out = wayFrom(s, view, way.pa, centerOf(way.pa), tiles[0], true), into = wayFrom(s, view, way.pb, centerOf(way.pb), tiles[tiles.length - 1], true);
  return [...out ?? [centerOf(way.pa)], ...tiles, ...into?.reverse() ?? [centerOf(way.pb)]];
}

/** `routeLength(route(...))` without building the points; null when they are not linked. */
export function routeSpan(s: GameState, a: number, b: number, rules?: Rules, view?: WorldView, index: GraphIndex = newGraphIndex()): number | null {
  const way = find(s, a, b, rules, view, index);
  return way ? spanTo(way.grid, way.field, way.end, way.pb) : null;
}

/** True when a chain of path tiles touches both buildings. */
export const linked = (s: GameState, a: number, b: number, rules?: Rules, view?: WorldView): boolean => route(s, a, b, rules, view) !== null;

/** Length of a route, in tiles. */
export function routeLength(points: readonly Point[]): number {
  let n = 0;
  for (let i = 1; i < points.length; i++) n += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return n;
}
