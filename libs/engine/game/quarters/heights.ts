/**
 * The levels of a growing quarter that follows the ground, whole levels only, counted from its start tile.
 *
 *   a building, and what is joined to it, stands on one level; so do the court and the walk round it
 *   the tile before a door is at the level of the door
 *   any other link between two tiles climbs one level at most; the two halves of a way two tiles wide stay level
 *
 * `quarterLand` is the ground as the generator is asked for it, `tooSteep` what of it no earthwork makes usable,
 * `solveHeights` the ground of the tiles between what is fixed: as near as it can to the land. Pure.
 */
import { around, key, spot } from "../roads/tileKeys.ts";
import { EWSN } from "../../core/sides.ts";

/** Levels a quarter may climb or go down from its start tile. */
export const CLIMB = 6;
/** Levels a tile may be dug or filled, at most. */
export const CUT = 3;
/** In `GrowAsk.land`: no dry ground there. */
export const NO_GROUND = 999;

/** The quarters laid out about a court (generator/building/grow/quarters/quarters.ts) follow the ground; the others stand on one level,
 * and the first two storages too: the ways of so many small stores pass the allowance of a quarter. By config. */
const FOLLOWS = /^grow_(harvest1|farm2|home[1-9]|research[1-9]|craft[1-9]|store[5-9])$/;
export const followsGround = (config: string): boolean => FOLLOWS.test(config);

/** The side of the square of `GrowAsk.land`: one tile more than the reach, all round. */
export const landSide = (reach: number): number => 2 * reach + 3;
export const landIndex = (reach: number, x: number, y: number): number => (y + reach + 1) * landSide(reach) + x + reach + 1;

/** The ground round a start tile, row by row, in levels from `level`. */
export function quarterLand(reach: number, level: number, at: (dx: number, dy: number) => number | undefined): number[] {
  const out: number[] = [];
  for (let y = -reach - 1; y <= reach + 1; y++) {
    for (let x = -reach - 1; x <= reach + 1; x++) {
      const v = at(x, y);
      out.push(v === undefined ? NO_GROUND : Math.round(v) - level);
    }
  }
  return out;
}

/**
 * The field `v` (row by row, `side` wide; NaN or infinite: nothing there) where each tile is at most (`sign` 1) or at
 * least (-1) every other one plus its distance in steps: two sweeps are enough on a full square.
 */
export function spread(v: ArrayLike<number>, side: number, sign: 1 | -1): Float64Array {
  const n = v.length, out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let low = Number.isFinite(v[i]) ? v[i] * sign : Infinity;
    if (i % side && out[i - 1] + 1 < low) low = out[i - 1] + 1;
    if (i >= side && out[i - side] + 1 < low) low = out[i - side] + 1;
    out[i] = low;
  }
  for (let i = n - 1; i >= 0; i--) {
    let low = out[i];
    if ((i + 1) % side && out[i + 1] + 1 < low) low = out[i + 1] + 1;
    if (i + side < n && out[i + side] + 1 < low) low = out[i + side] + 1;
    out[i] = low;
  }
  if (sign < 0) for (let i = 0; i < n; i++) out[i] = -out[i];
  return out;
}

/** The land with no step above one level: halfway between digging every bank away and filling up to it. */
export function gentle(land: ArrayLike<number>, side: number): Float64Array {
  const dry = Float64Array.from(land, (n) => n === NO_GROUND ? NaN : n), up = spread(dry, side, 1), down = spread(dry, side, -1);
  return up.map((a, i) => Math.floor((a + down[i]) / 2));
}

/**
 * The tiles of `land` a quarter never uses: too far up or down, the far side of a cliff, and slopes no earthwork makes
 * gentle. What lies at the foot of a cliff may be used.
 */
export function tooSteep(land: readonly number[], reach: number, climb = CLIMB): (x: number, y: number) => boolean {
  const side = landSide(reach), dry = (i: number) => land[i] !== undefined && land[i] !== NO_GROUND;
  const left = land.map((v, i) => {
    if (!dry(i) || Math.abs(v) > climb) return NO_GROUND;
    const beside = [...(i % side ? [i - 1] : []), ...((i + 1) % side ? [i + 1] : []), i - side, i + side].filter(dry);
    return beside.some((n) => Math.abs(land[n] - v) > CUT && Math.abs(v) >= Math.abs(land[n])) ? NO_GROUND : v;
  });
  const soft = gentle(left, side);
  return (x, y) => {
    const i = landIndex(reach, x, y);
    return dry(i) && (left[i] === NO_GROUND || Math.abs(soft[i] - left[i]) > CUT);
  };
}

/** The tiles of a quarter to level: the land there, what is fixed, the pairs that stay level. */
export interface HeightsAsk {
  /** "x,y" → the level of the land. */
  land: ReadonlyMap<string, number>;
  /** "x,y" → a level that is not to be changed. */
  fixed: ReadonlyMap<string, number>;
  /** Links that stay level, two tiles each. */
  level?: readonly (readonly [string, string])[];
}

/** The ground between what is fixed, to which level links are added one by one: each only moves the ground about it. */
export interface Heights {
  /** Keeps this link level too. False: it cannot be, and nothing has changed. */
  add(link: readonly [string, string]): boolean;
  /** The level of every tile. */
  levels(): Map<string, number>;
}
/** The four tiles beside one. */
const BESIDE = EWSN;

/** Null: what is fixed leaves no such ground. */
export function heightsOf(land: ReadonlyMap<string, number>, fixed: ReadonlyMap<string, number>): Heights | null {
  const keys = [...land.keys()], id = new Map(keys.map((k, i) => [k, i])), n = keys.length, beside = new Int32Array(4 * n);
  // who stands beside whom, read off a grid with a rim of its own
  const at = keys.map(spot);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of at) x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
  const wide = n ? x1 - x0 + 3 : 0, grid = new Int32Array(n ? wide * (y1 - y0 + 3) : 0).fill(-1), cell = ([x, y]: readonly number[]) => (y - y0 + 1) * wide + x - x0 + 1;
  at.forEach((c, i) => grid[cell(c)] = i);
  at.forEach((c, i) => {
    for (let d = 0, on = cell(c); d < 4; d++) beside[4 * i + d] = grid[on + BESIDE[d][0] + BESIDE[d][1] * wide];
  });
  const flat = new Map<number, number[]>(), waits = new Uint8Array(n);
  /** Brings `out` down, from the tiles of `todo` on, to what a climb of one a step allows; `was` is told what it changes. */
  const settle = (out: Float64Array, todo: number[], was?: (i: number) => void) => {
    const lower = (to: number, v: number) => {
      if (v >= out[to]) return;
      was?.(to), out[to] = v;
      if (!waits[to]) waits[to] = 1, todo.push(to);
    };
    for (const i of todo) waits[i] = 1;
    for (let at = 0; at < todo.length; at++) {
      const i = todo[at];
      waits[i] = 0;
      for (let d = 4 * i; d < 4 * i + 4; d++) if (beside[d] >= 0) lower(beside[d], out[i] + 1);
      if (flat.size) for (const to of flat.get(i) ?? []) lower(to, out[i]);
    }
  };
  /** Each tile at most (1) or at least (-1, told with its sign turned) every known one, give or take the climb between them. */
  const field = (from: ReadonlyMap<string, number>, sign: 1 | -1) => {
    const out = Float64Array.from(keys, (k) => from.has(k) ? from.get(k)! * sign : Infinity), todo: number[] = [];
    for (let i = 0; i < n; i++) if (out[i] < Infinity) todo.push(i);
    settle(out, todo);
    return out;
  };
  const most = field(fixed, 1), least = field(fixed, -1);
  for (let i = 0; i < n; i++) if (-least[i] > most[i]) return null;
  const up = field(land, 1), down = field(land, -1);
  return {
    add([a, b]) {
      const i = id.get(a), j = id.get(b);
      if (i === undefined || j === undefined) return true;
      for (const [p, q] of [[i, j], [j, i]]) flat.get(p)?.push(q) ?? flat.set(p, [q]);
      const undo: [Float64Array, number, number][] = [];
      for (const of of [most, least]) settle(of, [i, j], (t) => undo.push([of, t, of[t]]));
      if (undo.some(([, t]) => -least[t] > most[t])) {
        for (const [of, t, v] of undo.reverse()) of[t] = v;
        flat.get(i)!.pop(), flat.get(j)!.pop();
        return false;
      }
      settle(up, [i, j]), settle(down, [i, j]);
      return true;
    },
    levels: () => new Map(keys.map((k, i) => [k, Math.max(-least[i], Math.min(most[i], Math.floor((up[i] - down[i]) / 2))) + 0])),
  };
}

/**
 * A level for every tile of `land`: no link above one level, those of `level` flat, `fixed` as given. Null: what is
 * fixed leaves no such ground. The order of the tiles does not matter.
 */
export function solveHeights({ land, fixed, level = [] }: HeightsAsk): Map<string, number> | null {
  const ground = heightsOf(land, fixed);
  return ground && level.every(ground.add) ? ground.levels() : null;
}

/** The links across a way two tiles wide: its two halves, where the way goes on beside them. */
export function halves(ways: ReadonlySet<string>): [string, string][] {
  const out: [string, string][] = [];
  for (const k of ways) {
    const [x, y] = spot(k), [, east, south] = around(k);
    if (!ways.has(east) && !ways.has(south)) continue;
    for (const [a, b] of [[1, 0], [0, 1]]) {
      const has = (i: number, j: number) => ways.has(key(x + i * a + j * b, y + i * b + j * a));
      // just two across, and two more beside them along the way
      if (has(1, 0) && !has(-1, 0) && !has(2, 0) && [1, -1].some((j) => has(0, j) && has(1, j))) out.push([k, key(x + a, y + b)]);
    }
  }
  return out;
}
