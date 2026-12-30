/**
 * The walls of the village: a straight walk that would go through a growing building is led by its courts or round it.
 */
import { openOf, pathLevels } from "../people/courts.ts";
import { tileKey } from "./field.ts";
import { SIDES, wayBack } from "../people/inside.ts";
import type { Ctx } from "../ctx.ts";
import type { Point } from "../types.ts";

/** The walls of a village: the cells of its growing buildings that are not open, and the legs already led round them. */
interface Walls {
  /** What they were made from: the cells and the open ground of each, replaced when it grows, never changed in place. */
  from: unknown[];
  cells: Set<string>;
  /** `from>to` to its way (roundWalls), or null: straight on. */
  legs: Map<string, Point[] | null>;
}
/** Legs kept at most. */
const LEGS = 5000;
const WALLS = new WeakMap<Ctx, Walls>();
/** The last village walked in: the same walls serve from one tick to the next. */
let last: Walls | null = null;
function wallsOf(c: Ctx): Walls {
  const known = WALLS.get(c);
  if (known) return known;
  const from: unknown[] = [], levels = () => pathLevels(c.s, c.view);
  for (const p of c.s.placed) if (p.grow) from.push(p.cells, openOf(p, c.s, levels));
  if (!last || last.from.length !== from.length || from.some((x, i) => x !== last!.from[i])) {
    last = { from, cells: new Set(), legs: new Map() };
    for (const p of c.s.placed) {
      const open = p.grow && openOf(p, c.s, levels);
      if (open) for (const q of p.cells) if (!open.has(tileKey(q.x, q.y))) last.cells.add(tileKey(q.x, q.y));
    }
  }
  WALLS.set(c, last);
  return last;
}

/** The way of one leg, or null when it goes straight. The carriers walk the same ones all day long. */
function legOf(c: Ctx, walls: Walls, a: Point, b: Point): Point[] | null {
  const key = `${a.x},${a.y}>${b.x},${b.y}`;
  let way = walls.legs.get(key);
  if (way === undefined) {
    way = crosses(walls.cells, a, b) ? roundWalls(walls.cells, a, b) : null;
    if (walls.legs.size >= LEGS) walls.legs.clear();
    walls.legs.set(key, way);
  }
  return way && !c.view?.water?.(way).length ? way : null;
}

/** Does the straight line from `a` to `b` go through a wall? Its corner may be brushed. */
function crosses(walls: ReadonlySet<string>, a: Point, b: Point): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 5);
  for (let i = 0; i <= n; i++) {
    const x = a.x + (b.x - a.x) * i / (n || 1), y = a.y + (b.y - a.y) * i / (n || 1), cx = Math.round(x), cy = Math.round(y);
    if (Math.abs(x - cx) < 0.4 && Math.abs(y - cy) < 0.4 && walls.has(tileKey(cx, cy))) return true;
  }
  return false;
}

/** Cells looked at round a leg, and the most of them. */
const ROUND = 6, MOST = 4000;

/** The cells from `a` to `b` round the walls; when `b` is closed in, to the cell nearest to it. Null: none. */
function roundWalls(walls: ReadonlySet<string>, a: Point, b: Point): Point[] | null {
  const x0 = Math.min(a.x, b.x) - ROUND, x1 = Math.max(a.x, b.x) + ROUND, y0 = Math.min(a.y, b.y) - ROUND, y1 = Math.max(a.y, b.y) + ROUND;
  const first = { x: Math.round(a.x), y: Math.round(a.y) }, goal = tileKey(Math.round(b.x), Math.round(b.y)), start = tileKey(first.x, first.y);
  const back = new Map([[start, ""]]), order = [first];
  let best = start, near = Infinity;
  for (let i = 0; i < order.length && order.length < MOST; i++) {
    const p = order[i], key = tileKey(p.x, p.y), far = Math.hypot(p.x - b.x, p.y - b.y);
    if (!walls.has(key) && far < near) best = key, near = far;
    if (key === goal) break;
    for (const [dx, dy] of SIDES) {
      const q = { x: p.x + dx, y: p.y + dy }, next = tileKey(q.x, q.y);
      // one who stands in a wall may leave it, nobody enters one
      if (back.has(next) || q.x < x0 || q.x > x1 || q.y < y0 || q.y > y1 || (walls.has(next) && !walls.has(key))) continue;
      back.set(next, key);
      order.push(q);
    }
  }
  if (near === Infinity) return null;
  return wayBack(back, best);
}

/**
 * The points of a walk that starts at `from`, with every leg that would go through the walls of a growing building led
 * by its courts or round it. Where there is no such way the leg stays straight.
 */
export function byCourts(c: Ctx, from: Point, points: readonly Point[]): Point[] {
  const walls = wallsOf(c), out: Point[] = [];
  let at: Point = from;
  for (const p of points) {
    const way = walls.cells.size ? legOf(c, walls, at, p) : null;
    if (way) {
      out.push(...way.slice(1));
      // closed in: it stops at the nearest cell
      if (walls.cells.has(tileKey(Math.round(p.x), Math.round(p.y)))) at = way[way.length - 1];
      else out.push(p), at = p;
    } else out.push(p), at = p;
  }
  return out;
}

/** The ways of `ledWay` already led, by the route they come from (kept by links.ts, never changed in place). */
const LED = new WeakMap<readonly Point[], { walls: Walls; way: Point[] }>();

/**
 * `byCourts` for a whole route, whose first point is where it should start. The carriers take the same routes all day
 * long: led once for those who do stand at its start.
 */
export function ledWay(c: Ctx, from: Point, route: readonly Point[]): Point[] {
  if (from.x !== route[0]?.x || from.y !== route[0].y) return byCourts(c, from, route.slice(1));
  const walls = wallsOf(c), known = LED.get(route);
  if (known?.walls === walls) return known.way;
  const way = byCourts(c, from, route.slice(1));
  LED.set(route, { walls, way });
  return way;
}
