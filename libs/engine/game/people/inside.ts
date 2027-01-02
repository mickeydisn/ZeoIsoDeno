/**
 * The ways inside a growing building: people walk by its courts and paths, not through its walls (courts.ts, from the
 * save). With no way they go straight, as into any building. Pure.
 */
import { openOf } from "./courts.ts";
import { tileKey } from "../roads/field.ts";
import { placedOf } from "../kinds.ts";
import type { GameState, Placed, Point } from "../types.ts";
import { ESWN } from "../../core/sides.ts";

export const SIDES = ESWN;
/** A door tile is reached from a free cell beside it (a corner counts). */
const BESIDE = 1.5;

const host = (s: GameState, p: Placed): Placed => p.part ? placedOf(s, p.part.of) ?? p : p;
export const pointOf = (key: string): Point => {
  const at = key.indexOf(",");
  return { x: Number(key.slice(0, at)), y: Number(key.slice(at + 1)) };
};

/** The way of a search, from its start to the cell `end`: `back` says from where each cell was reached ("": the start). */
export function wayBack(back: ReadonlyMap<string, string>, end: string): Point[] {
  const way: Point[] = [];
  for (let key = end; key; key = back.get(key)!) way.push(pointOf(key));
  return way.reverse();
}

/** The free cell nearest to a place, or null. */
export function nearestFree(walk: ReadonlySet<string>, at: Point): Point | null {
  let best: Point | null = null, far = Infinity;
  let cells = points.get(walk);
  if (!cells || cells.length !== walk.size) points.set(walk, cells = [...walk].map(pointOf));
  for (const p of cells) {
    const d = Math.hypot(p.x - at.x, p.y - at.y);
    if (d < far) best = p, far = d;
  }
  return best && { ...(best as Point) };
}
/** The free cells already read of an open ground. */
const points = new WeakMap<ReadonlySet<string>, Point[]>();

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
  return wayBack(back, best);
}

/** The tiles of a building, kept with its list of cells (replaced, never changed in place). */
const owned = new WeakMap<Point[], ReadonlySet<string>>();
function ownOf(cells: Point[]): ReadonlySet<string> {
  let own = owned.get(cells);
  if (!own) owned.set(cells, own = new Set(cells.map((c) => tileKey(c.x, c.y))));
  return own;
}

/**
 * The way from the place of `p` (a growing building or a part of one) toward `toward`: it starts on the free cell
 * nearest its middle (`mid`). Null: another building, or no way.
 */
export function wayFrom(s: GameState, p: Placed, mid: Point, toward: Point, door = false): Point[] | null {
  const of = host(s, p), walk = openOf(of, s);
  if (!walk) return null;
  const own = ownOf(of.cells), key = `${mid.x},${mid.y}>${toward.x},${toward.y}${door ? "d" : ""}`;
  let kept = ways.get(walk);
  if (!kept || kept.own !== own || kept.found.size >= WAYS) ways.set(walk, kept = { own, found: new Map() });
  let way = kept.found.get(key);
  if (way === undefined) {
    const spot = nearestFree(walk, mid);
    kept.found.set(key, way = spot && wayOut(walk, own, spot, toward, door));
  }
  return way && [...way]; // (who asks may turn it round)
}
/** The ways already found on an open ground, replaced when the building grows. The same doors are taken all day long. */
const ways = new WeakMap<ReadonlySet<string>, { own: ReadonlySet<string>; found: Map<string, Point[] | null> }>();
/** Ways kept at most for one building. */
const WAYS = 2000;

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
