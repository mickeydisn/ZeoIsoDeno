/**
 * The ways inside a growing building: people walk by its courts and paths, not through its walls. The page tells which
 * of its cells are free (`WorldView.walkable`, from the layout); without it, or with no way, they go straight, as
 * into any building. Pure.
 */
import { tileKey } from "./field.ts";
import type { GameState, Placed, Point, WorldView } from "./types.ts";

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
export function wayFrom(s: GameState, view: WorldView | undefined, p: Placed, mid: Point, toward: Point, door = false): Point[] | null {
  const of = host(s, p), walk = view?.walkable?.(of);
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
