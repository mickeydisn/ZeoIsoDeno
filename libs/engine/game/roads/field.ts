/**
 * The path tiles as numbers, and the distance field of one building: every tile it reaches, the tile
 * each one is reached from, and the length walked so far. One field answers "which of all these
 * buildings is the nearest" without a new search. Used by graph.ts.
 *
 * Costs are whole numbers and equal costs keep the order they were found in (a queue per cost), so
 * the same camp always gives the same ways.
 */
import { isBelt } from "./roads.ts";
import { kindOf, type PathKinds } from "./roads.ts";
import type { GameState, Point, WorldView } from "../types.ts";

export const tileKey = (x: number, y: number) => `${x},${y}`;

export const AROUND: readonly Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 1, y: 1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
];

/** The courts of the growing buildings (courts.ts): their tiles with their level, and which paths open on them. */
export interface Courts {
  tiles: ReadonlyMap<string, number>;
  /** The level of a path tile; undefined: not known, it joins. */
  level?(x: number, y: number): number | undefined;
  opens(path: number, court: number): boolean;
}
/** Half a straight step on a court: walked as plain earth, so that it never beats a path worth laying. */
const COURT_HALF = 50;

/** The walkable tiles (belts are not), with the up to 8 ways out of each one and their cost. */
export interface Grid {
  id: Map<string, number>;
  x: Int32Array;
  y: Int32Array;
  /** 8 slots per tile, in the order of AROUND; -1: no way there. */
  next: Int32Array;
  cost: Int32Array;
  /** The dearest single step (the size of the ring of queues). */
  max: number;
  /** The dearest cost of one tile of length: a tile settled at cost c is at least c / perLen tiles away. */
  perLen: number;
}

export function newGrid(paths: GameState["paths"], built: { has(k: string): boolean }, kinds: PathKinds, water: WorldView["water"], courts?: Courts): Grid {
  const keys = Object.keys(paths).filter((k) => paths[k] && !isBelt(paths[k])), laid = keys.length;
  // the courts after the paths: with equal costs the paths are found first, as without them
  if (courts) for (const k of courts.tiles.keys()) if (!paths[k]) keys.push(k);
  const n = keys.length;
  const g: Grid = { id: new Map(), x: new Int32Array(n), y: new Int32Array(n), next: new Int32Array(n * 8).fill(-1), cost: new Int32Array(n * 8), max: 1, perLen: 1 };
  // the tiles by their place as one number: a text for each of the 8 ways out of each tile would be slow
  const places = new Map<number, number>(), place = (x: number, y: number) => x * 0x100000 + y;
  /** Half a straight step on a tile: the time it takes, in whole numbers. */
  const half = new Int32Array(n);
  keys.forEach((k, i) => {
    g.id.set(k, i);
    const at = k.indexOf(",");
    g.x[i] = Number(k.slice(0, at));
    g.y[i] = Number(k.slice(at + 1));
    places.set(place(g.x[i], g.y[i]), i);
    half[i] = i < laid ? Math.round(50 / (kinds[kindOf(paths[k])]?.speed ?? 1)) : COURT_HALF;
  });
  /** Do the tiles i and j join, one of them a court at least? Two courts: one level apart at most. */
  const joined = (i: number, j: number) => {
    const at = (t: number) => courts!.tiles.get(keys[t])!;
    if (i >= laid && j >= laid) return Math.abs(at(i) - at(j)) <= 1;
    const [path, court] = i < laid ? [i, j] : [j, i], level = courts!.level?.(g.x[path], g.y[path]);
    return level === undefined || courts!.opens(level, at(court));
  };
  const blocked = (x: number, y: number) => {
    const k = tileKey(x, y);
    if (courts?.tiles.has(k)) return false;
    return built.has(k) || (!paths[k] && !!water?.([{ x, y }]).length);
  };
  for (let i = 0; i < n; i++) {
    const x = g.x[i], y = g.y[i];
    for (let d = 0; d < 8; d++) {
      const { x: dx, y: dy } = AROUND[d];
      const j = places.get(place(x + dx, y + dy));
      if (j === undefined || ((i >= laid || j >= laid) && !joined(i, j))) continue;
      const corner = dx !== 0 && dy !== 0;
      if (corner && blocked(x + dx, y) && blocked(x, y + dy)) continue;
      const step = half[i] + half[j];
      const c = corner ? Math.round(step * Math.SQRT2) : step;
      g.next[i * 8 + d] = j;
      g.cost[i * 8 + d] = c;
      if (c > g.max) g.max = c;
      g.perLen = Math.max(g.perLen, corner ? c / Math.SQRT2 : c);
    }
  }
  return g;
}

/** A search from one building, grown only as far as it was asked to, and taken up again later. */
export interface Field {
  /** The tile before this one on the way back, -1 for a starting tile. */
  from: Int32Array;
  /** The order the tiles were settled in (the cheapest, then oldest, is the lowest); -1: not yet. */
  rank: Int32Array;
  /** Tiles of length walked from the middle of the building. */
  len: Float64Array;
  /** The settled tiles, in their order. */
  order: number[];
  best: Int32Array;
  ring: (number[] | undefined)[];
  /** The next cost to settle, and how many entries wait in the ring. */
  cost: number;
  waiting: number;
}

/** A field of a building that stands at `mid` and opens on the tiles `doors`; nothing is settled yet. */
export function newField(g: Grid, mid: Point, doors: number[]): Field {
  const n = g.x.length;
  const f: Field = {
    from: new Int32Array(n).fill(-1),
    rank: new Int32Array(n).fill(-1),
    len: new Float64Array(n),
    order: [],
    best: new Int32Array(n).fill(0x7fffffff),
    ring: new Array(g.max + 1),
    cost: 0,
    waiting: 0,
  };
  for (const i of doors) {
    f.best[i] = 0;
    f.len[i] = Math.hypot(g.x[i] - mid.x, g.y[i] - mid.y);
    (f.ring[0] ??= []).push(i);
    f.waiting++;
  }
  return f;
}

/** Settles the tiles of the next cost that has some (they end `order`); false: every reachable tile is settled. */
export function grow(g: Grid, f: Field): boolean {
  const before = f.order.length;
  while (f.waiting > 0 && f.order.length === before) {
    const cost = f.cost++;
    const now = f.ring[cost % f.ring.length];
    if (!now) continue;
    for (let k = 0; k < now.length; k++) {
      const i = now[k];
      f.waiting--;
      if (f.best[i] !== cost || f.rank[i] >= 0) continue;
      f.rank[i] = f.order.length;
      f.order.push(i);
      for (let d = 0, s = i * 8; d < 8; d++, s++) {
        const j = g.next[s];
        if (j < 0) continue;
        const total = cost + g.cost[s];
        if (total < f.best[j]) {
          f.best[j] = total;
          f.from[j] = i;
          f.len[j] = f.len[i] + (d < 4 ? 1 : Math.SQRT2); // AROUND: the sides first, then the corners
          (f.ring[total % f.ring.length] ??= []).push(j);
          f.waiting++;
        }
      }
    }
    now.length = 0;
  }
  return f.order.length > before;
}
