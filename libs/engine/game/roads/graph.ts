/**
 * Graph of the camp: buildings are linked by one chain of path tiles (sides or corners). No path, no worker,
 * no production.
 */
import { besidePlaces, builtTiles, cellPlaces, ringPlaces } from "../sites/built.ts";
import { courtTiles, opensOn, pathLevels } from "../people/courts.ts";
import { wayFrom } from "../people/inside.ts";
import { levelsOf } from "../quarters/ground.ts";
import { AROUND, type Courts, type Field, type Grid, grow, newField, placeOf, placesOf, tileKey } from "./field.ts";
import { gridFor } from "./carry.ts";
import { centerOf, doorsAt, type GraphIndex, netsOf, newGraphIndex } from "./network.ts";
import type { PathKinds } from "./roads.ts";
import type { GameState, Placed, Point, Rules, WorldView } from "../types.ts";
import { monoGround, monoWalls } from "../mono/look.ts";

export { centerOf, type GraphIndex, newGraphIndex, tileKey };

/**
 * How far `from` is from a building, for what is done by hand: from its middle; a growing building (or a part of one)
 * may be large, its middle out of reach of who stands beside it: from its nearest tile.
 */
export function reachTo(p: Placed, from: Point): number {
  const at = p.grow || p.part ? p.cells : [centerOf(p)];
  return Math.min(...at.map((c) => Math.hypot(c.x - from.x, c.y - from.y)));
}

function courtsOf(s: GameState, view: WorldView | undefined): Courts {
  const tiles = courtTiles(s, () => pathLevels(s, view));
  // the land is read only when there is a court to join
  return { tiles, ...(tiles.size ? { level: pathLevels(s, view) } : {}), opens: opensOn };
}

const NO_KINDS = {} as PathKinds;

function refresh(g: GraphIndex, s: GameState, kinds: PathKinds, view: WorldView | undefined) {
  const water = view?.water;
  if (g.paths === s.paths && g.count === s.placed.length && g.kinds === kinds && g.water === water && g.mono === s.mono?.track) return;
  Object.assign(g, newGraphIndex(), { paths: s.paths, count: s.placed.length, kinds, water, grid: undefined, nets: undefined, courts: courtsOf(s, view), mono: s.mono?.track, walls: s.mono ? monoWalls(s, monoGround(s, view)) : undefined });
  for (const p of s.placed) g.buildings.set(p.id, p);
}

function gridOf(g: GraphIndex): Grid {
  if (g.grid) return g.grid;
  const built = placesOf(builtTiles([...g.buildings.values()])), walls = g.walls && placesOf(g.walls);
  return gridFor(g, walls ? { has: (at: number) => built.has(at) || walls.has(at) } : built);
}

/** The field of the building `a` (kept), with the grid; null when no path nor court tile touches it. */
function fieldOf(s: GameState, a: number, rules: Rules | undefined, view: WorldView | undefined, index: GraphIndex) {
  refresh(index, s, rules?.settings.pathKinds ?? NO_KINDS, view);
  const pa = index.buildings.get(a);
  if (!pa) return null;
  const grid = gridOf(index), starts = doorsAt(index, pa);
  if (!starts.length) return null;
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

/** The way from building `a` to building `b` over the path tiles: the points to walk through (the middle of `a`, the tiles, the middle of `b`), the fastest one. null when they are not linked. */
export function route(s: GameState, a: number, b: number, rules?: Rules, view?: WorldView, index: GraphIndex = newGraphIndex()): Point[] | null {
  const way = find(s, a, b, rules, view, index);
  if (!way) return null;
  const tiles: Point[] = [];
  for (let i = way.end; i >= 0; i = way.field.from[i]) tiles.push({ x: way.grid.x[i], y: way.grid.y[i] });
  tiles.reverse();
  // a growing building is left and entered by its courts and paths
  const out = wayFrom(s, way.pa, centerOf(way.pa), tiles[0], true), into = wayFrom(s, way.pb, centerOf(way.pb), tiles[tiles.length - 1], true);
  return [...out ?? [centerOf(way.pa)], ...tiles, ...into?.reverse() ?? [centerOf(way.pb)]];
}

/** From the tile `from` (or a way beside it) to the last way among the points `to`, then on by the points after it. */
export function detour(s: GameState, from: Point, to: readonly Point[], rules?: Rules, view?: WorldView, index: GraphIndex = newGraphIndex()): Point[] | null {
  refresh(index, s, rules?.settings.pathKinds ?? NO_KINDS, view);
  const grid = gridOf(index), at = (p: Point) => grid.place.get(placeOf(p.x, p.y)), end = to.findLastIndex((p) => at(p) !== undefined);
  const start = [{ x: 0, y: 0 }, ...AROUND].map((d) => at({ x: from.x + d.x, y: from.y + d.y })).find((i) => i !== undefined);
  if (end < 0 || start === undefined) return null;
  const field = newField(grid, from, [start]), goal = at(to[end])!;
  while (field.rank[goal] < 0) if (!grow(grid, field)) return null;
  const tiles: Point[] = [];
  for (let i = goal; i >= 0; i = field.from[i]) tiles.push({ x: grid.x[i], y: grid.y[i] });
  return [...tiles.reverse(), ...to.slice(end + 1)];
}

/** The ids of the buildings linked to `a`, itself included (kept in `index`): those `route` finds a way to. */
export function linkedTo(s: GameState, a: number, rules?: Rules, view?: WorldView, index: GraphIndex = newGraphIndex()): ReadonlySet<number> {
  refresh(index, s, rules?.settings.pathKinds ?? NO_KINDS, view);
  let out = index.linked.get(a);
  if (!out) {
    const p = index.buildings.get(a), nets = (gridOf(index), netsOf(index)), mine = [...new Set((p ? doorsAt(index, p) : []).map((i) => nets.of[i]))];
    out = mine.length === 1 ? nets.ids[mine[0]] : new Set([a, ...mine.flatMap((n) => [...nets.ids[n]])]);
    index.linked.set(a, out);
  }
  return out;
}

/** Those linked to `a` and all those they are linked to: what someone at `a` may have to do with. */
export function linkedAround(s: GameState, a: number, rules?: Rules, view?: WorldView, index: GraphIndex = newGraphIndex()): ReadonlySet<number> {
  linkedTo(s, a, rules, view, index);
  const near = index.linked.get(a)!;
  let out = index.around.get(near);
  if (!out) {
    out = new Set(near);
    for (const set of new Set([...near].map((b) => linkedTo(s, b, rules, view, index)))) for (const d of set) out.add(d);
    index.around.set(near, out);
  }
  return out;
}

/** `routeLength(route(...))` without building the points; null when they are not linked. */
export function routeSpan(s: GameState, a: number, b: number, rules?: Rules, view?: WorldView, index: GraphIndex = newGraphIndex()): number | null {
  const way = find(s, a, b, rules, view, index);
  return way ? spanTo(way.grid, way.field, way.end, way.pb) : null;
}

export const linked = (s: GameState, a: number, b: number, rules?: Rules, view?: WorldView): boolean => route(s, a, b, rules, view) !== null;

export function routeLength(points: readonly Point[]): number {
  let n = 0;
  for (let i = 1; i < points.length; i++) n += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return n;
}
