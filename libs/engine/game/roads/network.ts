/** What the questions on the roads share (the grid, the doors, the fields, the networks); no file it imports imports it back. */
import { besidePlaces, cellPlaces, ringPlaces } from "../sites/built.ts";
import { levelsOf } from "../quarters/ground.ts";
import { type Courts, type Field, type Grid, placesOf, tileKey } from "./field.ts";
import type { PathKinds } from "./roads.ts";
import type { GameState, Placed, Point, WorldView } from "../types.ts";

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

/** The path tiles that touch a building, as ids of the grid (the laid ones, belts left out). */
function doorsOf(grid: Grid, p: Placed): number[] {
  return ringPlaces(p.cells).flatMap((at) => {
    const i = grid.place.get(at);
    return i !== undefined && grid.path[i] ? [i] : [];
  });
}

/** The court tiles that touch a building, its own first, as ids of the grid. */
function courtDoors(courts: Courts, grid: Grid, p: Placed): number[] {
  if (!courts.tiles.size) return [];
  const tiles = placesOf(courts.tiles), own: number[] = [], out = new Set<number>();
  for (const at of cellPlaces(p.cells)) if (tiles.has(at)) own.push(at);
  for (const [at, c] of besidePlaces(p.cells)) {
    const court = tiles.get(at);
    if (court === undefined || out.has(at)) continue;
    const level = p.grow ? levelsOf(p).get(tileKey(c.x, c.y)) : courts.level?.(c.x, c.y);
    if (level === undefined || courts.opens(level, court)) out.add(at);
  }
  return [...own, ...out].map((at) => grid.place.get(at)!);
}

/** What the questions share while the paths and the buildings do not change: the grid of the path tiles, the doors and the distance fields already worked out. */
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

/** The path and court tiles a building opens on. The grid of `g` is made already (graph.ts, carry.ts). */
export function doorsAt(g: GraphIndex, p: Placed): number[] {
  let d = g.doors.get(p.id);
  if (!d) {
    // a part of a growing building is reached by the doors of the whole: looked for once for all its parts
    const host = p.part ? g.buildings.get(p.part.of) ?? p : p, whole = host === p ? undefined : g.doors.get(host.id);
    if (whole && !host.part) {
      g.doors.set(p.id, whole);
      return whole;
    }
    const grid = g.grid!;
    g.doors.set(p.id, d = [...doorsOf(grid, host), ...courtDoors(g.courts!, grid, host)]);
    if (host !== p && !host.part) g.doors.set(host.id, d);
  }
  return d;
}

/** The networks of the camp. A way goes both ways: the tiles of a group all reach each other. */
export function netsOf(g: GraphIndex): NonNullable<GraphIndex["nets"]> {
  if (g.nets) return g.nets;
  const grid = g.grid!, of = new Int32Array(grid.x.length).fill(-1), ids: Set<number>[] = [];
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
