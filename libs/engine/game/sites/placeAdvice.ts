/**
 * Help around placing a building, pure: is a path near (only a warning, placing is never refused for that),
 * and which tiles would link two buildings by a path ("the same one next to it").
 */
import { courtTiles } from "../people/courts.ts";
import { isBelt } from "../roads/roads.ts";
import { AROUND } from "../roads/field.ts";
import { tileKey } from "../roads/graph.ts";
import type { BuildDef, GameState, Point, Rules } from "../types.ts";

/** A path this many tiles from a building (or closer) counts as near. */
export const PATH_NEAR = 2;
/** The longest path `linkTiles` draws by itself. */
export const LINK_MAX = 24;
/** The longest one laid by itself from a new building to the village: a mine or a well stands far away. */
export const JOIN_MAX = 200;
/** The most tiles over the water such a path has (a wider river stops it), and how far two posts away from the village join each other. */
export const BRIDGE_MAX = 12, POST_MAX = 20;

const SIDES: readonly Point[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

/** Should the player be told that no path is near these cells? Never for decoration. */
export function noPathNear(s: GameState, def: BuildDef, cells: readonly Point[], reach = PATH_NEAR): boolean {
  if (def.role === "decor") return false;
  const courts = courtTiles(s);
  for (const c of cells) {
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dy = -reach; dy <= reach; dy++) {
        const kind = s.paths[tileKey(c.x + dx, c.y + dy)];
        if ((kind && !isBelt(kind)) || courts.has(tileKey(c.x + dx, c.y + dy))) return false;
      }
    }
  }
  return true;
}

/**
 * The shortest run of tiles (side by side) from next to `from` to next to `to`, going only where `free` says yes.
 * Tiles already path cost nothing to the player but are part of the way. Null: no way within `max` tiles.
 */
export function linkTiles(from: readonly Point[], to: readonly Point[], free: (p: Point) => boolean, max = LINK_MAX): Point[] | null {
  const built = new Set([...from, ...to].map((c) => tileKey(c.x, c.y)));
  const around = (cells: readonly Point[]) => cells.flatMap((c) => SIDES.map((d) => ({ x: c.x + d.x, y: c.y + d.y })));
  const goal = new Set(around(to).map((p) => tileKey(p.x, p.y)));
  const before = new Map<string, Point | null>();
  let ring: Point[] = [];
  const reach = (p: Point, prev: Point | null) => {
    const k = tileKey(p.x, p.y);
    if (before.has(k) || built.has(k) || !free(p)) return;
    before.set(k, prev);
    ring.push(p);
  };
  for (const p of around(from)) reach(p, null);
  for (let length = 1; length <= max && ring.length; length++) {
    const here = ring;
    ring = [];
    const end = here.find((p) => goal.has(tileKey(p.x, p.y)));
    if (end) {
      const way: Point[] = [];
      for (let p: Point | null = end; p; p = before.get(tileKey(p.x, p.y)) ?? null) way.unshift(p);
      return way;
    }
    for (const p of here) for (const d of SIDES) reach({ x: p.x + d.x, y: p.y + d.y }, p);
  }
  return null;
}

/**
 * The short path a building just placed needs to join the paths of the village: [] when one touches it already
 * (sides or corners, as the graph of the rules says), or a court such a path opens on; null when no path that serves a building is near enough.
 */
export function joinTiles(s: GameState, rules: Rules, id: number, free: (p: Point) => boolean, max = JOIN_MAX): Point[] | null {
  const me = s.placed.find((p) => p.id === id);
  if (!me) return null;
  const road = (k: string) => !!s.paths[k] && !isBelt(s.paths[k]);
  const beside = (cells: readonly Point[], is: (k: string) => boolean) => cells.flatMap((c) => AROUND.map((d) => ({ x: c.x + d.x, y: c.y + d.y }))).filter((p) => is(tileKey(p.x, p.y)));
  const around = (cells: readonly Point[]) => beside(cells, road), courts = courtTiles(s), way = (k: string) => road(k) || courts.has(k);
  const decor = new Set(rules.builds.filter((b) => b.role === "decor").map((b) => b.id));
  // the paths that serve the homes (else any other building): a piece of path left alone, or the one of another far post, joins nothing
  const served = new Map<string, Point>();
  const others = s.placed.filter((p) => p.id !== id && !decor.has(p.build)), homes = new Set(rules.builds.filter((b) => b.houses).map((b) => b.id));
  const lived = others.filter((p) => homes.has(p.build)).flatMap((p) => around(p.cells)), todo = lived.length ? lived : others.flatMap((p) => around(p.cells));
  // most often a way beside it leads there in a few steps: the whole village is walked only when none does
  const seeds = new Set(todo.map((t) => tileKey(t.x, t.y))), near = beside(me.cells, way), met = new Set(near.map((t) => tileKey(t.x, t.y)));
  for (let t = near.pop(); t; t = near.pop()) {
    if (seeds.has(tileKey(t.x, t.y))) return [];
    for (const n of beside([t], (k) => !met.has(k) && way(k))) met.add(tileKey(n.x, n.y)), near.push(n);
  }
  while (todo.length) {
    const t = todo.pop()!, k = tileKey(t.x, t.y);
    if (served.has(k)) continue;
    served.set(k, t);
    todo.push(...beside([t], (n) => !served.has(n) && way(n)));
  }
  return served.size ? linkTiles(me.cells, [...served.values()], free, max) : null;
}

/** Away from the village (nothing joins it there): the path to the nearest building, so that a hut next to a far mine serves it. */
export function postTiles(s: GameState, rules: Rules, id: number, free: (p: Point) => boolean): Point[] | null {
  const me = s.placed.find((p) => p.id === id);
  const decor = new Set(rules.builds.filter((b) => b.role === "decor").map((b) => b.id));
  const near = me ? s.placed.filter((p) => p.id !== id && !decor.has(p.build) && Math.hypot(p.x - me.x, p.y - me.y) <= POST_MAX) : [];
  return near.length ? linkTiles(me!.cells, near.flatMap((p) => p.cells), free, POST_MAX) : null;
}

/** Tiles from the building `p` to the nearest home. */
export const homeAway = (s: GameState, rules: Rules, p: Point): number =>
  Math.min(...s.placed.filter((q) => rules.builds.find((b) => b.id === q.build)?.houses).map((q) => Math.hypot(q.x - p.x, q.y - p.y)), Infinity);
