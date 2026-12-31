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
import type { GameState, PathTile, Point, WorldView } from "../types.ts";

export const tileKey = (x: number, y: number) => `${x},${y}`;
/** Half a straight step on a court: walked as plain earth, so that it never beats a path worth laying. */
export const COURT_HALF = 50;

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

/** The walkable tiles (belts are not), with the up to 8 ways out of each one and their cost. */
export interface Grid {
  /** The ids by key ("x,y") of the tiles in use, made when first asked for (the mayor reads them, the routes never do). */
  readonly id: ReadonlyMap<string, number>;
  x: Int32Array;
  y: Int32Array;
  /** 8 slots per tile, in the order of AROUND; -1: no way there. */
  next: Int32Array;
  cost: Int32Array;
  /** The dearest single step (the size of the ring of queues); it only grows while the grid is carried (carry.ts). */
  max: number;
  /** The dearest cost of one tile of length: a tile settled at cost c is at least c / perLen tiles away. */
  perLen: number;
  /** The ids by place, of the tiles in use. */
  place: Map<number, number>;
  /** The ids in use: 0 to count - 1; the arrays have spare room after them, for the tiles added later. */
  count: number;
  /** 1 for a path tile, 0 for a court tile (a court without a path). */
  path: Uint8Array;
  /** Half a straight step on a tile: the time it takes, in whole numbers. */
  half: Int32Array;
  /** The level of each court tile, by place. */
  levels: ReadonlyMap<number, number>;
  /** The level of each path tile beside a court tile, by place; undefined: not known, it joins. */
  touch: ReadonlyMap<number, number | undefined>;
}

const IDS = new WeakMap<object, ReadonlyMap<string, number>>();
export function idsOf(g: Pick<Grid, "x" | "y" | "place">): ReadonlyMap<string, number> {
  let out = IDS.get(g);
  if (!out) IDS.set(g, out = new Map([...g.place.values()].map((i) => [tileKey(g.x[i], g.y[i]), i])));
  return out;
}

/** Spare ids after the tiles of a new grid, for the paths laid later (carry.ts). */
export const SPARE = 512;

/** A tile as one number (the place); a text key for each of the 8 ways out of each tile would be slow. */
export const placeOf = (x: number, y: number): number => x * 0x100000 + y;
export function placeOfKey(k: string): number {
  const at = k.indexOf(",");
  return placeOf(Number(k.slice(0, at)), Number(k.slice(at + 1)));
}

const PLACES = new WeakMap<object, ReadonlyMap<number, number>>();
/** The keys ("x,y") of a map as places, with its values (1 for a set). Kept while the object is: those that change are replaced, never changed. */
export function placesOf(keys: ReadonlyMap<string, unknown> | ReadonlySet<string>): ReadonlyMap<number, number> {
  let out = PLACES.get(keys);
  if (!out) {
    const map = new Map<number, number>();
    for (const [k, v] of keys.entries()) map.set(placeOfKey(k), typeof v === "number" ? v : 1);
    PLACES.set(keys, out = map);
  }
  return out;
}

/** Half a straight step on a path tile of `v`, in whole numbers. */
export const halfOf = (kinds: PathKinds, v: PathTile): number => Math.round(50 / (kinds[kindOf(v)]?.speed ?? 1));

/** The path tiles beside a court tile, by place, with the level `courts.level` gives them: what joins them. */
export function touchOf(paths: GameState["paths"], courts?: Courts): Map<number, number | undefined> {
  const out = new Map<number, number | undefined>();
  if (!courts) return out;
  for (const k of courts.tiles.keys()) {
    if (paths[k]) continue;
    const at = k.indexOf(","), x = Number(k.slice(0, at)), y = Number(k.slice(at + 1));
    for (const d of AROUND) {
      const v = paths[tileKey(x + d.x, y + d.y)];
      if (v && !isBelt(v)) out.set(placeOf(x + d.x, y + d.y), courts.level?.(x + d.x, y + d.y));
    }
  }
  return out;
}

/** Do the tiles i and j join, one of them a court at least? Two courts: one level apart at most. */
export function joinsIn(g: Grid, opens: Courts["opens"], i: number, j: number): boolean {
  const level = (t: number) => g.levels.get(placeOf(g.x[t], g.y[t]))!;
  if (!g.path[i] && !g.path[j]) return Math.abs(level(i) - level(j)) <= 1;
  const [path, court] = g.path[i] ? [i, j] : [j, i];
  const at = g.touch.get(placeOf(g.x[path], g.y[path]));
  return at === undefined || opens(at, level(court));
}

/** What the way rule asks of the tiles: built on, or water where no path is laid (a court tile is never blocked). */
export interface WayEnv {
  built: { has(place: number): boolean };
  water: WorldView["water"];
  paths: GameState["paths"];
  levels: ReadonlyMap<number, number>;
}
export function blockedNow(env: WayEnv, x: number, y: number): boolean {
  const p = placeOf(x, y);
  if (env.levels.has(p)) return false;
  return env.built.has(p) || (!!env.water && !env.paths[tileKey(x, y)] && !!env.water([{ x, y }]).length);
}

/** The up to 8 ways out of the tile `i`, with their costs: the one rule of a full grid and of a carried one (carry.ts). */
export function setWays(g: Grid, i: number, at: (x: number, y: number) => number, blocked: (x: number, y: number) => boolean, opens: Courts["opens"]): void {
  const x = g.x[i], y = g.y[i];
  for (let d = 0; d < 8; d++) {
    const { x: dx, y: dy } = AROUND[d];
    const j = at(x + dx, y + dy), s = i * 8 + d;
    const corner = dx !== 0 && dy !== 0;
    if (j < 0 || (!(g.path[i] && g.path[j]) && !joinsIn(g, opens, i, j)) || (corner && blocked(x + dx, y) && blocked(x, y + dy))) {
      g.next[s] = -1, g.cost[s] = 0;
      continue;
    }
    const step = g.half[i] + g.half[j];
    const c = corner ? Math.round(step * Math.SQRT2) : step;
    g.next[s] = j, g.cost[s] = c;
    if (c > g.max) g.max = c;
    g.perLen = Math.max(g.perLen, corner ? c / Math.SQRT2 : c);
  }
}

export function newGrid(paths: GameState["paths"], built: { has(place: number): boolean }, kinds: PathKinds, water: WorldView["water"], courts?: Courts): Grid {
  const keys: string[] = [], vals: PathTile[] = [];
  for (const k of Object.keys(paths)) {
    const v = paths[k];
    if (v && !isBelt(v)) keys.push(k), vals.push(v);
  }
  const laid = keys.length;
  // the courts after the paths: with equal costs the paths are found first, as without them
  if (courts) for (const k of courts.tiles.keys()) if (!paths[k]) keys.push(k);
  const n = keys.length, cap = n + SPARE;
  const g: Grid = {
    get id() { return idsOf(this); }, x: new Int32Array(cap), y: new Int32Array(cap), next: new Int32Array(cap * 8).fill(-1), cost: new Int32Array(cap * 8),
    max: 1, perLen: 1, place: new Map(), count: n, path: new Uint8Array(cap), half: new Int32Array(cap),
    levels: courts ? placesOf(courts.tiles) : new Map(), touch: touchOf(paths, courts),
  };
  const places = g.place;
  keys.forEach((k, i) => {
    const at = k.indexOf(",");
    g.x[i] = Number(k.slice(0, at));
    g.y[i] = Number(k.slice(at + 1));
    places.set(placeOf(g.x[i], g.y[i]), i);
    g.path[i] = i < laid ? 1 : 0;
    g.half[i] = i < laid ? halfOf(kinds, vals[i]) : COURT_HALF;
  });
  // the tiles in a box with a margin of one, for the eight ways out of each one: an array, not a map
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    minX = Math.min(minX, g.x[i]), maxX = Math.max(maxX, g.x[i]);
    minY = Math.min(minY, g.y[i]), maxY = Math.max(maxY, g.y[i]);
  }
  const width = n ? maxX - minX + 3 : 0, height = n ? maxY - minY + 3 : 0, ofs = (x: number, y: number) => (y - minY + 1) * width + x - minX + 1;
  const slot = new Int32Array(width * height).fill(-1);
  for (let i = 0; i < n; i++) slot[ofs(g.x[i], g.y[i])] = i;
  const at = (x: number, y: number): number => x < minX - 1 || y < minY - 1 || x > maxX + 1 || y > maxY + 1 ? -1 : slot[ofs(x, y)];
  // each tile is asked once, the cheap questions first (a built tile, then water where no path is laid)
  const env: WayEnv = { built, water, paths, levels: g.levels }, asked = new Uint8Array(width * height);
  const blocked = (x: number, y: number): boolean => {
    const o = ofs(x, y);
    if (!asked[o]) asked[o] = blockedNow(env, x, y) ? 2 : 1;
    return asked[o] === 2;
  };
  const opens = courts?.opens ?? (() => false);
  for (let i = 0; i < n; i++) setWays(g, i, at, blocked, opens);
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
