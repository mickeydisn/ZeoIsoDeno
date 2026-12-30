/**
 * The graph of the camp: buildings are the nodes, path tiles are the links.
 * Two buildings are linked when one chain of path tiles touches both. No path,
 * no worker, no production.
 *
 * A tile touches a building when it is next to one of its cells (sides or corners).
 * Path tiles are joined by their sides and corners too, so a path drawn with a
 * brush, with a few diagonal steps, stays in one piece. A step through a corner
 * is 1.41 times longer, and never squeezes between two obstacles (buildings, water).
 *
 * The courts of the growing buildings are ways too (courts.ts): what touches one is linked as by a path.
 */
import { besideCells, builtTiles, cellKeys, ringKeys } from "../sites/built.ts";
import { courtTiles, opensOn, pathLevels } from "../people/courts.ts";
import { wayFrom } from "../people/inside.ts";
import { levelsOf } from "../quarters/ground.ts";
import { isBelt } from "./roads.ts";
import { AROUND, type Courts, type Field, type Grid, grow, newField, newGrid, tileKey } from "./field.ts";
import type { PathKinds } from "./roads.ts";
import type { GameState, Placed, Point, Rules, WorldView } from "../types.ts";
import { monoGround, monoWalls } from "../mono/look.ts";

export { tileKey };

/** The middle of a building (the average of its cells), where a citizen stands to use it. */
export function centerOf(p: Placed): Point {
  if (!p.cells.length) return { x: p.x, y: p.y };
  const kept = middles.get(p.cells);
  if (kept) return { x: kept.x, y: kept.y };
  let x = 0, y = 0;
  for (const c of p.cells) {
    x += c.x;
    y += c.y;
  }
  const mid = { x: x / p.cells.length, y: y / p.cells.length };
  middles.set(p.cells, mid);
  return { ...mid };
}
/** The cells of a building are replaced, never changed in place (clone.ts): their middle is worked out once. */
const middles = new WeakMap<Point[], Point>();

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
  return ringKeys(p.cells).filter((k) => paths[k] && !isBelt(paths[k]));
}

/** The court tiles that touch a building, its own first. */
function courtDoors(courts: Courts, p: Placed): string[] {
  if (!courts.tiles.size) return [];
  const own: string[] = [], out = new Set<string>();
  for (const k of new Set(cellKeys(p.cells))) if (courts.tiles.has(k)) own.push(k);
  for (const [k, c] of besideCells(p.cells)) {
    const at = courts.tiles.get(k);
    if (at === undefined || out.has(k)) continue;
    const level = p.grow ? levelsOf(p).get(tileKey(c.x, c.y)) : courts.level?.(c.x, c.y);
    if (level === undefined || courts.opens(level, at)) out.add(k);
  }
  return [...own, ...out];
}

/**
 * What the questions share while the paths and the buildings do not change: the grid of the path
 * tiles, the doors and the distance fields already worked out. It only saves time, a way found with
 * it is the same as without. It is rebuilt by itself when `paths` is replaced.
 */
export interface GraphIndex {
  paths?: GameState["paths"];
  count?: number;
  kinds?: PathKinds;
  water?: WorldView["water"];
  buildings: Map<number, Placed>;
  courts?: Courts;
  /** The monorail the grid was made with: its stations and pylons are not walked through. */
  mono?: object;
  walls?: ReadonlySet<string>;
  grid?: Grid;
  doors: Map<number, number[]>;
  fields: Map<number, Field>;
  /** The networks: the group of tiles that join, for each tile, and the buildings that open on each group. */
  nets?: { of: Int32Array; ids: Set<number>[] };
  /** The buildings each one is linked to, itself included (one set for all those of a network). */
  linked: Map<number, Set<number>>;
  /** For such a set, all those they are linked to in turn (a building may join two networks). */
  around: Map<Set<number>, Set<number>>;
}

export const newGraphIndex = (): GraphIndex => ({ buildings: new Map(), doors: new Map(), fields: new Map(), linked: new Map(), around: new Map() });

function courtsOf(s: GameState, view: WorldView | undefined): Courts {
  const tiles = courtTiles(s, () => pathLevels(s, view));
  // the land is read only when there is a court to join
  return { tiles, ...(tiles.size ? { level: pathLevels(s, view) } : {}), opens: opensOn };
}

/** Without the rules every way is walked alike: who asks so only wants to know what is linked. */
const NO_KINDS = {} as PathKinds;

function refresh(g: GraphIndex, s: GameState, kinds: PathKinds, view: WorldView | undefined) {
  const water = view?.water;
  if (g.paths === s.paths && g.count === s.placed.length && g.kinds === kinds && g.water === water && g.mono === s.mono?.track) return;
  Object.assign(g, newGraphIndex(), { paths: s.paths, count: s.placed.length, kinds, water, grid: undefined, nets: undefined, courts: courtsOf(s, view), mono: s.mono?.track, walls: s.mono ? monoWalls(s, monoGround(s, view)) : undefined });
  for (const p of s.placed) g.buildings.set(p.id, p);
}

function gridOf(g: GraphIndex): Grid {
  if (g.grid) return g.grid;
  const built = builtTiles([...g.buildings.values()]), walls = g.walls;
  return g.grid = newGrid(g.paths!, walls ? { has: (k: string) => built.has(k) || walls.has(k) } : built, g.kinds!, g.water, g.courts);
}

function doorsAt(g: GraphIndex, p: Placed): number[] {
  let d = g.doors.get(p.id);
  if (!d) {
    // a part of a growing building is reached by the doors of the whole: looked for once for all its parts
    const host = p.part ? g.buildings.get(p.part.of) ?? p : p, whole = host === p ? undefined : g.doors.get(host.id);
    if (whole && !host.part) {
      g.doors.set(p.id, whole);
      return whole;
    }
    const grid = gridOf(g);
    g.doors.set(p.id, d = [...doorsOf(g.paths!, host), ...courtDoors(g.courts!, host)].map((k) => grid.id.get(k)!));
    if (host !== p && !host.part) g.doors.set(host.id, d);
  }
  return d;
}

/** The field of the building `a` (kept), with the grid; null when no path nor court tile touches it. */
function fieldOf(s: GameState, a: number, rules: Rules | undefined, view: WorldView | undefined, index: GraphIndex) {
  refresh(index, s, rules?.settings.pathKinds ?? NO_KINDS, view);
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
  const out = wayFrom(s, way.pa, centerOf(way.pa), tiles[0], true), into = wayFrom(s, way.pb, centerOf(way.pb), tiles[tiles.length - 1], true);
  return [...out ?? [centerOf(way.pa)], ...tiles, ...into?.reverse() ?? [centerOf(way.pb)]];
}

/**
 * From the tile `from` (or a way beside it) to the last way among the points `to`, then on by the points after it.
 * Null: it stands on no way, or none leads there. For a route that was cut (detour.ts).
 */
export function detour(s: GameState, from: Point, to: readonly Point[], rules?: Rules, view?: WorldView, index: GraphIndex = newGraphIndex()): Point[] | null {
  refresh(index, s, rules?.settings.pathKinds ?? NO_KINDS, view);
  const grid = gridOf(index), at = (p: Point) => grid.id.get(tileKey(p.x, p.y)), end = to.findLastIndex((p) => at(p) !== undefined);
  const start = [{ x: 0, y: 0 }, ...AROUND].map((d) => at({ x: from.x + d.x, y: from.y + d.y })).find((i) => i !== undefined);
  if (end < 0 || start === undefined) return null;
  const field = newField(grid, from, [start]), goal = at(to[end])!;
  while (field.rank[goal] < 0) if (!grow(grid, field)) return null;
  const tiles: Point[] = [];
  for (let i = goal; i >= 0; i = field.from[i]) tiles.push({ x: grid.x[i], y: grid.y[i] });
  return [...tiles.reverse(), ...to.slice(end + 1)];
}

/** The networks of the camp. A way goes both ways: the tiles of a group all reach each other. */
function netsOf(g: GraphIndex): NonNullable<GraphIndex["nets"]> {
  if (g.nets) return g.nets;
  const grid = gridOf(g), of = new Int32Array(grid.x.length).fill(-1), ids: Set<number>[] = [];
  for (let first = 0; first < of.length; first++) {
    if (of[first] >= 0) continue;
    const net = ids.push(new Set()) - 1, todo = [first];
    of[first] = net;
    for (let i = todo.pop(); i !== undefined; i = todo.pop()) {
      for (let k = i * 8; k < i * 8 + 8; k++) {
        const j = grid.next[k];
        if (j >= 0 && of[j] < 0) of[j] = net, todo.push(j);
      }
    }
  }
  for (const p of g.buildings.values()) for (const i of doorsAt(g, p)) ids[of[i]].add(p.id);
  return g.nets = { of, ids };
}

/** The ids of the buildings linked to `a`, itself included (kept in `index`): those `route` finds a way to. */
export function linkedTo(s: GameState, a: number, rules?: Rules, view?: WorldView, index: GraphIndex = newGraphIndex()): ReadonlySet<number> {
  refresh(index, s, rules?.settings.pathKinds ?? NO_KINDS, view);
  let out = index.linked.get(a);
  if (!out) {
    const p = index.buildings.get(a), nets = netsOf(index), mine = [...new Set((p ? doorsAt(index, p) : []).map((i) => nets.of[i]))];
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

/** True when a chain of path tiles touches both buildings. */
export const linked = (s: GameState, a: number, b: number, rules?: Rules, view?: WorldView): boolean => route(s, a, b, rules, view) !== null;

/** Length of a route, in tiles. */
export function routeLength(points: readonly Point[]): number {
  let n = 0;
  for (let i = 1; i < points.length; i++) n += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return n;
}
