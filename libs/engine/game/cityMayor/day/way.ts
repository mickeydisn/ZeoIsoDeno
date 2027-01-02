/**
 * The way of the mayor: one weighted search over paths and free ground (a tile off the paths costs `WALK.off` times),
 * so he joins and leaves the paths where the walk outside is least. Buildings and water are shut; trees, rocks dear.
 * The tiles are then pulled into long straight pieces, so a slanting path is no stairs; off the paths these are slightly
 * bowed. Same ground and ends, same way.
 */
import type { Ctx } from "../../ctx.ts";
import { openOf, pathLevels } from "../../people/courts.ts";
import { grow, type Grid, newField, tileKey } from "../../roads/field.ts";
import { isBelt } from "../../roads/roads.ts";
import type { Placed, Point } from "../../types.ts";
import { WALK } from "../tune.ts";

/** Cells nobody walks through, by tile, with the building of each. One object as long as no building changes. */
export type Solids = ReadonlyMap<string, Placed>;

const KNOWN = new WeakMap<Ctx, Solids>();
let last: { from: unknown[]; solids: Solids } | null = null;

export function solidsOf(c: Ctx): Solids {
  let out = KNOWN.get(c);
  if (out) return out;
  const levels = () => pathLevels(c.s, c.view);
  const opens = c.s.placed.map((p) => p.grow ? openOf(p, c.s, levels) : null);
  const from = c.s.placed.flatMap((p, i) => [p.cells, opens[i]]);
  if (!last || last.from.length !== from.length || from.some((x, i) => x !== last!.from[i])) {
    const solids = new Map<string, Placed>();
    c.s.placed.forEach((p, i) => {
      for (const q of p.cells) if (!opens[i]?.has(tileKey(q.x, q.y))) solids.set(tileKey(q.x, q.y), p);
    });
    last = { from, solids };
  }
  KNOWN.set(c, out = last.solids);
  return out;
}

const pathAt = (c: Ctx, k: string): boolean => {
  const v = c.s.paths[k];
  return !!v && !isBelt(v);
};
const tileOf = (p: Point): string => tileKey(Math.round(p.x), Math.round(p.y));

/** The tiles a straight piece goes over, `wide` tiles counted on each side of its line. */
function under(a: Point, b: Point, wide = 0.15): string[] {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d * 5) || 1, out = new Set<string>();
  const wx = d ? -(b.y - a.y) / d * wide : 0, wy = d ? (b.x - a.x) / d * wide : 0;
  for (let i = 0; i <= n; i++) {
    const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n;
    for (const side of [-1, 0, 1]) out.add(tileKey(Math.round(x + wx * side), Math.round(y + wy * side)));
  }
  return [...out];
}

/** Does the piece go through a building, other than the ones in `own`? A path tile is always free. */
export function crossesBuilding(c: Ctx, a: Point, b: Point, own: ReadonlySet<Placed | undefined>): boolean {
  const solids = solidsOf(c);
  // the line alone: a path may go by the corner of a building
  return under(a, b, 0).some((k) => solids.has(k) && !own.has(solids.get(k)) && !pathAt(c, k));
}

/** The buildings he may go through: the one he stands in and the one he goes to. */
export const ownOf = (c: Ctx, from: Point, to: Point): Set<Placed | undefined> => {
  const solids = solidsOf(c);
  return new Set([solids.get(tileOf(from)), solids.get(tileOf(to))]);
};

/** Already worked out anew for these buildings: where nothing better exists he is not asked again at each step. */
const TRIED = new WeakMap<Solids, Set<string>>();

/** A way again when a building has come on the first `pieces` of `route`; null: the route holds. */
export function freshWay(c: Ctx, at: Point, route: readonly Point[], pieces = 1): Point[] | null {
  const to = route.at(-1);
  if (!to) return null;
  const own = ownOf(c, at, to);
  if (!route.slice(0, pieces).some((p, i) => crossesBuilding(c, i ? route[i - 1] : at, p, own))) return null;
  const solids = solidsOf(c), key = tileOf(to);
  let tried = TRIED.get(solids);
  if (!tried) TRIED.set(solids, tried = new Set());
  if (tried.has(key)) return null;
  tried.add(key);
  return walkWay(c, at, to);
}

/** Tiles looked at round the two ends, and the most tiles of that box. */
const ROUND = 24, MOST = 250_000;
/** Whole costs of half a step on a path. */
const HALF = 5;
const SIDE = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** What one tile is to the walker: its half cost (0: shut), whether it is a path, whether it is open ground to cut over. */
interface Tile {
  half: number;
  path: boolean;
  open: boolean;
}

function ground(c: Ctx, own: ReadonlySet<Placed | undefined>, ends: ReadonlySet<string>, plants: ReadonlySet<string>, forced: boolean) {
  const solids = solidsOf(c), known = new Map<string, Tile>();
  return (x: number, y: number): Tile => {
    const k = tileKey(x, y);
    let t = known.get(k);
    if (t) return t;
    if (pathAt(c, k)) t = { half: HALF, path: true, open: false };
    else {
      const off = HALF * WALK.off, p = solids.get(k), wet = !p && !!c.view?.water?.([{ x, y }]).length;
      if (p && own.has(p)) t = { half: off * WALK.own, path: false, open: false };
      else if (p || wet) t = { half: ends.has(k) ? off : forced ? off * WALK.forced : 0, path: false, open: false };
      else if (plants.has(k)) t = { half: off * WALK.plant, path: false, open: false };
      else t = { half: off, path: false, open: true };
    }
    known.set(k, t);
    return t;
  };
}
type Ground = ReturnType<typeof ground>;

/** The trees and rocks of the box that still stand. */
function plantsIn(c: Ctx, x0: number, y0: number, w: number, h: number): Set<string> {
  const out = new Set(Object.keys(c.s.planted ?? {}));
  for (const p of c.view?.near?.(x0 + w / 2, y0 + h / 2, Math.ceil(Math.hypot(w, h) / 2)) ?? []) {
    const k = tileKey(p.x, p.y);
    if ((p.sheet === "VoxTree" || p.sheet === "VoxRock") && !(k in (c.s.harvested ?? {}))) out.add(k);
  }
  return out;
}

/** The tiles from `a` to `b` at the least cost (field.ts, its ways filled only as the search comes to them); null: none. */
function search(at: Ground, a: Point, b: Point, x0: number, y0: number, w: number, h: number): Point[] | null {
  const n = w * h, top = HALF * WALK.off * Math.max(WALK.forced, WALK.own, WALK.plant);
  const g = {
    x: new Int32Array(n), y: new Int32Array(n), next: new Int32Array(n * 8).fill(-1), cost: new Int32Array(n * 8),
    max: Math.ceil(2 * top * Math.SQRT2),
  } as unknown as Grid;
  const id = (x: number, y: number) => (y - y0) * w + x - x0, filled = new Uint8Array(n);
  const fill = (i: number, x: number, y: number) => {
    if (filled[i]) return;
    filled[i] = 1, g.x[i] = x, g.y[i] = y;
    const here = at(x, y);
    SIDE.forEach(([dx, dy], d) => {
      const nx = x + dx, ny = y + dy;
      if (nx < x0 || ny < y0 || nx >= x0 + w || ny >= y0 + h) return;
      const there = at(nx, ny);
      if (!there.half) return;
      if (dx && dy) {
        // no corner of a building or of water is cut; two paths may touch by a corner
        const p = !at(nx, y).half, q = !at(x, ny).half;
        if (here.path && there.path ? p && q : p || q) return;
      }
      const j = id(nx, ny), step = here.half + there.half;
      g.next[i * 8 + d] = j, g.cost[i * 8 + d] = dx && dy ? Math.round(step * Math.SQRT2) : step;
      g.x[j] = nx, g.y[j] = ny;
    });
  };
  const start = id(a.x, a.y), goal = id(b.x, b.y);
  fill(start, a.x, a.y);
  const field = newField(g, a, [start]);
  for (let done = 0; field.rank[goal] < 0;) {
    if (!grow(g, field)) return null;
    // the neighbours of what was just settled get their ways before they are settled themselves
    for (; done < field.order.length; done++) {
      const i = field.order[done];
      for (let d = 0; d < 8; d++) {
        const j = g.next[i * 8 + d];
        if (j >= 0) fill(j, g.x[j], g.y[j]);
      }
    }
  }
  const out: Point[] = [];
  for (let i = goal; i >= 0; i = field.from[i]) out.push({ x: g.x[i], y: g.y[i] });
  return out.reverse();
}

/** May he cut straight from `a` to `b` over open ground? The tiles of its two ends are his already. */
function clear(at: Ground, a: Point, b: Point): boolean {
  const ka = tileOf(a), kb = tileOf(b);
  return under(a, b).every((k) => {
    if (k === ka || k === kb) return true;
    const i = k.indexOf(","), t = at(Number(k.slice(0, i)), Number(k.slice(i + 1)));
    return t.open || t.path;
  });
}

/** May he go straight from `a` to `b` along a path? Over its tiles, or open ground in a notch of its edge (path on two sides). */
function along(at: Ground, a: Point, b: Point): boolean {
  return under(a, b, 0.05).every((k) => {
    const i = k.indexOf(","), x = Number(k.slice(0, i)), y = Number(k.slice(i + 1)), t = at(x, y);
    return t.path || t.open && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => at(x + dx, y + dy).path).length > 1;
  });
}

/** Tiles of path pulled into one piece at most. */
const LONG = 60;

/** The tiles are left for straight pieces as long as they stay clear: over open ground, and along a path without leaving it. */
function pulled(at: Ground, points: readonly Point[]): Point[] {
  const out = [points[0]], onPath = (p: Point) => at(Math.round(p.x), Math.round(p.y)).path;
  for (let i = 0; i < points.length - 1;) {
    let to = i + 1;
    for (let k = i + 1, missed = 0; k < points.length && k <= i + LONG && missed < 8 && onPath(points[i]) && onPath(points[k]); k++) {
      if (along(at, out[out.length - 1], points[k])) to = k, missed = 0;
      else missed++;
    }
    if (to > i + 1) {
      out.push(points[to]);
      i = to;
      continue;
    }
    for (let k = i + 2, missed = 0; k < points.length && missed < 8 && !onPath(points[k - 1]); k++) {
      if (clear(at, out[out.length - 1], points[k])) to = k, missed = 0;
      else missed++;
    }
    out.push(points[to]);
    i = to;
  }
  return out;
}

/** Is every tile under the piece open ground, its ends too? */
const openOn = (at: Ground) => (a: Point, b: Point): boolean =>
  under(a, b).every((k) => {
    const i = k.indexOf(",");
    return at(Number(k.slice(0, i)), Number(k.slice(i + 1))).open;
  });

/** A long piece over open ground is bowed a little, always to the same side for the same tiles. */
function bowed(at: Ground, points: readonly Point[]): Point[] {
  const out = [points[0]], open = openOn(at);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d >= WALK.bow && open(a, b)) {
      const n = Math.ceil(d / 3), side = (Math.round(a.x) * 31 + Math.round(a.y) * 17 + Math.round(b.x) * 7 + Math.round(b.y)) & 1 ? 1 : -1;
      for (const amp of [1, -1, 0.5, -0.5].map((f) => f * side * Math.min(1.6, d * 0.09))) {
        const bend = Array.from({ length: n - 1 }, (_, j) => {
          const t = (j + 1) / n, off = amp * Math.sin(Math.PI * t);
          return { x: a.x + (b.x - a.x) * t - (b.y - a.y) / d * off, y: a.y + (b.y - a.y) * t + (b.x - a.x) / d * off };
        });
        const line = [a, ...bend, b];
        if (line.slice(1).every((q, j) => open(line[j], q))) {
          out.push(...bend);
          break;
        }
      }
    }
    out.push(b);
  }
  return out;
}

/** The points to walk from `from` to `to` (without `from`, ending on `to` itself). Straight only when no way at all. */
export function walkWay(c: Ctx, from: Point, to: Point): Point[] {
  const a = { x: Math.round(from.x), y: Math.round(from.y) }, b = { x: Math.round(to.x), y: Math.round(to.y) };
  if (Math.hypot(to.x - from.x, to.y - from.y) < 1.5) return [to];
  const x0 = Math.min(a.x, b.x) - ROUND, y0 = Math.min(a.y, b.y) - ROUND;
  const w = Math.max(a.x, b.x) + ROUND - x0 + 1, h = Math.max(a.y, b.y) + ROUND - y0 + 1;
  if (w * h > MOST) return [to];
  const own = ownOf(c, from, to), ends = new Set([tileOf(a), tileOf(b)]), plants = plantsIn(c, x0, y0, w, h);
  for (const forced of [false, true]) {
    const at = ground(c, own, ends, plants, forced), tiles = search(at, a, b, x0, y0, w, h);
    if (!tiles) continue;
    let points = [from, ...tiles.slice(1, -1), to];
    // the first tile may lie behind him: he does not turn back to it
    const [, p, q] = points;
    if (q && Math.hypot(q.x - from.x, q.y - from.y) <= Math.hypot(q.x - p.x, q.y - p.y) + 0.3 && clear(at, from, q)) points = [from, ...points.slice(2)];
    return bowed(at, pulled(at, points)).slice(1);
  }
  return [to];
}
