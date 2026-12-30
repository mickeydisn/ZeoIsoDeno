/**
 * The way of a long line over the land, one tile in `STEP` looked at: by the passes and round the lakes, where the
 * track (mono/plan.ts), which sees a hundred tiles ahead, would run into a mountain. Pure.
 */
import type { Point } from "../../types.ts";
import { ESWN } from "../../../core/sides.ts";

export interface FarLand {
  level(x: number, y: number): number;
  water(x: number, y: number): boolean;
  /** Nothing can stand there, nor a line pass. */
  shut(x: number, y: number): boolean;
}

/** Tiles between two looks; the most levels between two; what a level and a tile of water cost, in tiles; places looked at, at most. */
export const STEP = 4;
const STEEP = 3, CLIMB = 2.5, WET = 1, MOST = 160000;
/** Places looked at before it lets the game go on: the land far off is drawn as it is read. */
const GO = 4000;
const WAYS = ESWN;

/** `farSteps` in one go. */
export function farWay(land: FarLand, from: Point, to: Point): Point[] | null {
  const run = farSteps(land, from, to);
  let step = run.next();
  while (!step.done) step = run.next();
  return step.value;
}

/** The places one passes, `STEP` tiles apart, from `from` to `to`; null: no way. A long search gives the hand back. */
export function* farSteps(land: FarLand, from: Point, to: Point): Generator<void, Point[] | null> {
  const key = (i: number, j: number) => (i + 4096) * 8192 + j + 4096;
  const ti = Math.round((to.x - from.x) / STEP), tj = Math.round((to.y - from.y) / STEP);
  const ahead = (i: number, j: number) => (Math.abs(ti - i) + Math.abs(tj - j)) * STEP;
  const cost = new Map<number, number>([[key(0, 0), 0]]), back = new Map<number, number>(), done = new Set<number>(), levels = new Map<number, number>();
  // whole costs: a row for each, the shortest first
  const rows: number[][] = [];
  const put = (f: number, k: number) => (rows[Math.floor(f)] ??= []).push(k);
  const at = (k: number): Point => ({ x: from.x + (Math.floor(k / 8192) - 4096) * STEP, y: from.y + (k % 8192 - 4096) * STEP });
  const level = (k: number) => {
    let n = levels.get(k);
    if (n === undefined) levels.set(k, n = land.level(at(k).x, at(k).y));
    return n;
  };
  const goal = key(ti, tj);
  put(ahead(0, 0), key(0, 0));
  for (let f = 0; f < rows.length && done.size < MOST; f++) {
    for (let k = rows[f]?.pop(); k !== undefined; k = rows[f].pop()) {
      if (done.has(k)) continue;
      done.add(k);
      if (done.size % GO === 0) yield;
      if (k === goal) {
        const out: Point[] = [];
        for (let q: number | undefined = k; q !== undefined; q = back.get(q)) out.push(at(q));
        return out.reverse();
      }
      const i = Math.floor(k / 8192) - 4096, j = k % 8192 - 4096, c = cost.get(k)!;
      for (const [di, dj] of WAYS) {
        const n = key(i + di, j + dj), t = at(n);
        if (done.has(n) || (n !== goal && land.shut(t.x, t.y))) continue;
        const wet = land.water(t.x, t.y), up = Math.abs(level(n) - level(k));
        if (up > STEEP && n !== goal && k !== key(0, 0)) continue;
        const next = c + STEP + up * CLIMB + (wet ? WET * STEP : 0);
        if (next >= (cost.get(n) ?? Infinity)) continue;
        cost.set(n, next), back.set(n, k);
        // (never behind the row in hand)
        put(Math.max(f, next + ahead(i + di, j + dj)), n);
      }
    }
  }
  return null;
}
