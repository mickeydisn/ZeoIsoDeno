/**
 * The ways inside a growing building: people walk by its courts and paths, not through its walls (courts.ts, from the
 * save). With no way they go straight, as into any building. Pure.
 */
import { openOf } from "./courts.ts";
import { tileKey } from "./field.ts";
import type { Ctx } from "./ctx.ts";
import type { GameState, Placed, Point } from "./types.ts";

const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
/** A door tile is reached from a free cell beside it (a corner counts). */
const BESIDE = 1.5;

const host = (s: GameState, p: Placed): Placed => p.part ? s.placed.find((q) => q.id === p.part!.of) ?? p : p;
const pointOf = (key: string): Point => {
  const [x, y] = key.split(",").map(Number);
  return { x, y };
};

/** The free cell nearest to a place, or null. */
export function nearestFree(walk: ReadonlySet<string>, at: Point): Point | null {
  let best: Point | null = null, far = Infinity;
  for (const key of walk) {
    const p = pointOf(key), d = Math.hypot(p.x - at.x, p.y - at.y);
    if (d < far) best = p, far = d;
  }
  return best;
}

/**
 * From the free cell `from`, by free cells, to the one where the building `own` is left toward `toward`: the free
 * cell of its edge nearest to it, so that the straight way on from there crosses as little as it can. `door`: a cell
 * beside `toward`, the shortest to reach. Null: no such way.
 */
export function wayOut(walk: ReadonlySet<string>, own: ReadonlySet<string>, from: Point, toward: Point, door = false): Point[] | null {
  const start = tileKey(from.x, from.y);
  if (!walk.has(start)) return null;
  const back = new Map<string, string>([[start, ""]]), order = [start], steps = new Map([[start, 0]]);
  let best = "", cost = Infinity;
  for (let i = 0; i < order.length; i++) {
    const key = order[i], p = pointOf(key), far = Math.hypot(p.x - toward.x, p.y - toward.y);
    const edge = SIDES.some(([dx, dy]) => !own.has(tileKey(p.x + dx, p.y + dy)));
    const n = steps.get(key)!, here = door ? n + far : far + n / 1000;
    if ((door ? far <= BESIDE : edge) && here < cost) best = key, cost = here;
    for (const [dx, dy] of SIDES) {
      const next = tileKey(p.x + dx, p.y + dy);
      if (!walk.has(next) || back.has(next)) continue;
      back.set(next, key);
      steps.set(next, steps.get(key)! + 1);
      order.push(next);
    }
  }
  if (!best) return null;
  const way: Point[] = [];
  for (let key = best; key; key = back.get(key)!) way.push(pointOf(key));
  return way.reverse();
}

/**
 * The way from the place of `p` (a growing building or a part of one) toward `toward`: it starts on the free cell
 * nearest its middle (`mid`). Null: another building, or no way.
 */
export function wayFrom(s: GameState, p: Placed, mid: Point, toward: Point, door = false): Point[] | null {
  const of = host(s, p), walk = openOf(of);
  if (!walk) return null;
  const spot = nearestFree(walk, mid);
  return spot && wayOut(walk, new Set(of.cells.map((c) => tileKey(c.x, c.y))), spot, toward, door);
}

/**
 * Where someone at `at` must go when closed in (on a wall, or with no way out of the building): the nearest cell
 * that is not `solid` and leads outside `own`. Null: nothing to do.
 */
export function freeSpot(at: Point, solid: ReadonlySet<string>, own: ReadonlySet<string>): Point | null {
  const open = new Set([...own].filter((k) => !solid.has(k)));
  const leads = (p: Point) => !own.has(tileKey(p.x, p.y)) || wayOut(open, own, p, p) !== null;
  if (!solid.has(tileKey(at.x, at.y)) && leads(at)) return null;
  for (let r = 1; r <= 40; r++) {
    let best: Point | null = null;
    for (let x = at.x - r; x <= at.x + r; x++) {
      for (let y = at.y - r; y <= at.y + r; y++) {
        if (Math.max(Math.abs(x - at.x), Math.abs(y - at.y)) !== r || solid.has(tileKey(x, y)) || !leads({ x, y })) continue;
        if (!best || Math.hypot(x - at.x, y - at.y) < Math.hypot(best.x - at.x, best.y - at.y)) best = { x, y };
      }
    }
    if (best) return best;
  }
  return null;
}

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
  const from: unknown[] = [];
  for (const p of c.s.placed) if (p.grow) from.push(p.cells, openOf(p));
  if (!last || last.from.length !== from.length || from.some((x, i) => x !== last!.from[i])) {
    last = { from, cells: new Set(), legs: new Map() };
    for (const p of c.s.placed) {
      const open = p.grow && openOf(p);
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
  const way: Point[] = [];
  for (let key = best; key; key = back.get(key)!) way.push(pointOf(key));
  return way.reverse();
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
