/**
 * The relief of road works (roads/works.ts, the player's and the mayor's): the road is read row after row along its line,
 * a row one or two tiles. A row has one level, so a step crosses the whole width; it changes only on a straight run
 * along an axis, a flat row before and after, never in a bend nor a diagonal; flat stretches are levelled as one plate.
 * Beside the road, only a short verge is eased, and nothing held is ever moved (roads/guard.ts). `clean` (the player's
 * road on dry land): the climbs are kept one level at a time, never in a bend nor a diagonal, two legs at two levels
 * never touch, or the road is refused. Pure.
 */
import { type Change, type Grade, type GradeLand, MAX_CUT, PATH_STEP } from "../land/gradeTypes.ts";
import { tileKey } from "./graph.ts";
import { guardOf } from "./guard.ts";
import type { Point } from "../types.ts";
import { ESWN } from "../../core/sides.ts";

/** The verge goes this many tiles out, never further. */
export const VERGE = 2;
/** What a step costs, in tiles of earth moved a level: over it, a short dip or bump is levelled with its plate. */
const STEP_COST = 4;
/** A step right after another, a step where the road is not straight, a step two levels high. */
const CLOSE = 3, CROOKED = 40, HIGH = 100;
/** What leaving a level that cannot move costs, a level and a tile. */
const HELD = 100;
/** What each level past two costs besides: before a deep trench, a step is made where the road is not straight. */
const DEEP = 6;
/** A clean road: what a step costs (as the router, streets/hillRoute.ts), and the wall that may stand beside it. */
const CLEAN_STEP = 3.5, CLEAN_EARTH = 1.5, WALL = 2;
const SIDES = ESWN;

/** The row of each tile: the first place of the line whose square (the tile itself, one wide) holds it. */
function rowsOf(line: readonly Point[], road: readonly Point[]): Point[][] {
  const left = new Set(road.map((t) => tileKey(t.x, t.y)));
  const square = road.length > line.length ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]];
  return line.map((c) => square.flatMap(([dx, dy]) => left.delete(tileKey(c.x + dx, c.y + dy)) ? [{ x: c.x + dx, y: c.y + dy }] : []));
}

/** May the level change between the places i - 1 and i? Only well inside a straight run along an axis. */
function straight(line: readonly Point[], i: number): boolean {
  if (i < 2 || i + 1 >= line.length) return false;
  const dx = line[i].x - line[i - 1].x, dy = line[i].y - line[i - 1].y;
  return Math.abs(dx) + Math.abs(dy) === 1 && [i - 1, i + 1].every((k) => line[k].x - line[k - 1].x === dx && line[k].y - line[k - 1].y === dy);
}

/** The level of each row, the cheapest of all. `price`: what the row costs at a level. */
function solve(line: readonly Point[], low: number, high: number, price: (i: number, level: number) => number, clean?: (i: number) => boolean): number[] | null {
  // a state: the level, and whether the row before made a step
  const span = high - low + 1, size = 2 * span, from: Int32Array[] = [];
  let best = new Float64Array(size).fill(Infinity);
  for (let l = 0; l < span; l++) best[2 * l] = price(0, l + low);
  for (let i = 1; i < line.length; i++) {
    const next = new Float64Array(size).fill(Infinity), back = new Int32Array(size), even = straight(line, i) && (!clean || clean(i));
    for (let l = 0; l < span; l++) {
      const own = price(i, l + low);
      for (let was = Math.max(0, l - PATH_STEP); was <= Math.min(span - 1, l + PATH_STEP); was++) {
        const rise = Math.abs(l - was);
        for (let after = 0; after < 2; after++) {
          if (clean && rise && (rise > 1 || after || !even)) continue;
          const extra = !rise ? 0 : clean ? CLEAN_STEP : STEP_COST * rise + (after ? CLOSE : 0) + (even ? 0 : CROOKED) + (rise > 1 ? HIGH : 0);
          const v = best[2 * was + after] + own + extra, to = 2 * l + (rise ? 1 : 0);
          if (v < next[to]) next[to] = v, back[to] = 2 * was + after;
        }
      }
    }
    best = next;
    from.push(back);
  }
  let k = best.indexOf(Math.min(...best));
  if (best[k] === Infinity) return null;
  const out: number[] = [];
  for (let i = line.length - 1; i >= 0; i--) {
    out.push((k >> 1) + low);
    if (i) k = from[i - 1][k];
  }
  return out.reverse();
}

/** Do two road tiles side by side stand on two levels anywhere but across a step, one row after the other? */
function touching(rows: readonly (readonly Point[])[], levels: readonly number[]): boolean {
  const row = new Map(rows.flatMap((r, i) => r.map((t) => [tileKey(t.x, t.y), i] as const)));
  return rows.some((r, i) => r.some((t) => SIDES.some(([dx, dy]) => {
    const j = row.get(tileKey(t.x + dx, t.y + dy));
    if (j === undefined || levels[j] === levels[i]) return false;
    // the rows between are all at one of the two levels: one step only
    const between = levels.slice(Math.min(i, j), Math.max(i, j) + 1);
    return Math.abs(i - j) > 3 || between.filter((v, n) => n && v !== between[n - 1]).length !== 1;
  })));
}

/**
 * The works of a road of `road` tiles along `line` (its middle; two wide: the lowest corners of its squares). `plain` is
 * the same road graded as a line drawn by hand: on water its refusals and its bridges hold, and the levels it gives to
 * bridges and their banks. `clean`: see above; on water the bridges keep their rules.
 */
export function gradeRoad(plain: Grade, line: readonly Point[], road: readonly Point[], land: GradeLand, clean = false): Grade {
  const dry = !road.some((t) => land.water(t.x, t.y)), neat = clean && dry;
  if (!road.length || (plain.refused && !neat)) return plain;
  const key = (t: Point) => tileKey(t.x, t.y), own = new Set(road.map(key)), given = new Map(plain.change.map((c) => [key(c), c.to]));
  const bridges = neat ? [] : plain.bridges, bridged = new Set(bridges.map(key));
  if (!neat && plain.banks) { for (const b of bridges) for (const [dx, dy] of SIDES) bridged.add(tileKey(b.x + dx, b.y + dy)); }
  const guard = guardOf({ built: land.built, way: (x, y) => !!land.line(x, y), water: land.water, kept: land.kept });
  /** The level a tile cannot leave: a bridge, or held ground. */
  const held = (t: Point) => bridged.has(key(t)) ? land.deck?.(t.x, t.y) ?? given.get(key(t)) ?? land.level(t.x, t.y) : guard(t.x, t.y) ? land.deck?.(t.x, t.y) ?? land.level(t.x, t.y) : undefined;
  const places = rowsOf(line, road);
  const rows = places.map((tiles) => tiles.map((t) => ({ at: t, ground: land.level(t.x, t.y), held: held(t), water: land.water(t.x, t.y) })));
  const seen = rows.flatMap((r) => r.map((t) => t.held ?? t.ground));
  // nothing of the road is left on its own line: the rest stands beside what is already there
  if (!seen.length) return neat ? { levels: [], ramps: [], bridges: [], change: [], refused: "grade_clean" } : plain;
  const low = Math.min(...seen) - 1, high = Math.max(...seen) + 1;
  const price = (i: number, level: number) => rows[i].reduce((n, t) => {
    // the bed of the water asks nothing of the deck
    if (neat && t.water) return n;
    const off = Math.abs(level - (t.held ?? t.ground));
    if (neat && (t.held !== undefined ? off : off > MAX_CUT || (off > 1 && (i === 0 || i === rows.length - 1)))) return Infinity;
    return n + (t.held !== undefined ? HELD * off : off * (neat ? CLEAN_EARTH : 1) + DEEP * Math.max(0, off - 2) + HELD * Math.max(0, off - MAX_CUT));
  }, 0);
  const levels = solve(line, low, high, price, neat ? () => true : undefined);
  if (!levels || (neat && touching(places, levels))) return { levels: [], ramps: [], bridges: [], change: [], refused: "grade_clean" };
  const change: Change[] = [];
  rows.forEach((r, i) => {
    for (const t of r) if (t.held === undefined && !t.water && t.ground !== levels[i]) change.push({ x: t.at.x, y: t.at.y, from: t.ground, to: levels[i] });
  });
  const banks = neat ? [] : plain.change.filter((c) => !own.has(key(c)) && land.line(c.x, c.y));
  return { levels: [], ramps: [], bridges, change: [...change, ...verge(change, own, land, guard, neat ? 1 : VERGE, neat ? WALL : 1), ...banks] };
}

/**
 * The ground beside the tiles `dug` or filled for a road, `reach` tiles out: a tile moves only where the step to the
 * road would be higher than it was, than `wall`, and than one level a tile (two where the land is that steep); past the verge the
 * difference stays, as one step. No tile of it is left alone over or under those beside. `road`: the tiles of the road.
 */
function verge(dug: Change[], road: Set<string>, land: GradeLand, guard: (x: number, y: number) => boolean, reach: number, wall: number): Change[] {
  const want = new Map<string, { at: Point; lo: number; hi: number; near: number }>();
  for (const p of dug) {
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dy = -reach; dy <= reach; dy++) {
        const x = p.x + dx, y = p.y + dy, k = tileKey(x, y), far = Math.max(Math.abs(dx), Math.abs(dy));
        if (road.has(k) || guard(x, y) || land.bank?.(x, y)) continue;
        const gap = Math.max(wall, far * Math.max(1, Math.min(PATH_STEP, Math.round(Math.abs(land.level(x, y) - p.from) / far))));
        const was = want.get(k);
        // two levels of the road that cannot both be met: the nearer one is
        if (!was || far < was.near) want.set(k, { at: { x, y }, lo: p.to - gap, hi: p.to + gap, near: far });
        else if (far === was.near) was.lo = Math.max(was.lo, p.to - gap), was.hi = Math.min(was.hi, p.to + gap);
      }
    }
  }
  const moved = new Map(dug.map((c) => [tileKey(c.x, c.y), c.to]));
  const level = (x: number, y: number) => moved.get(tileKey(x, y)) ?? land.level(x, y);
  const fit = (at: Point, to: number) => {
    const range = land.range?.(at.x, at.y), v = range ? Math.max(range[0], Math.min(range[1], to)) : to, ground = land.level(at.x, at.y);
    return Math.max(ground - MAX_CUT, Math.min(ground + MAX_CUT, v));
  };
  for (const [k, w] of want) {
    const ground = land.level(w.at.x, w.at.y), to = fit(w.at, Math.max(Math.min(w.lo, w.hi), Math.min(w.hi, ground)));
    if (to !== ground) moved.set(k, to);
  }
  // no pillar, no hole: a tile over (under) the two beside it on both sides, one of the three moved, comes to them
  for (let pass = 0, again = true; again && pass < 8; pass++) {
    again = false;
    for (const [k, { at }] of want) {
      const { x, y } = at, here = level(x, y);
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        if (!moved.has(tileKey(x + dx, y + dy)) && !moved.has(tileKey(x - dx, y - dy)) && !moved.has(k)) continue;
        const a = level(x + dx, y + dy), b = level(x - dx, y - dy);
        const to = fit(at, here > Math.max(a, b) ? Math.max(a, b) : here < Math.min(a, b) ? Math.min(a, b) : here);
        if (to === here) continue;
        moved.set(k, to), again = true;
        break;
      }
    }
  }
  return [...want].flatMap(([k, { at }]) => {
    const from = land.level(at.x, at.y), to = moved.get(k) ?? from;
    return to === from ? [] : [{ x: at.x, y: at.y, from, to }];
  });
}
