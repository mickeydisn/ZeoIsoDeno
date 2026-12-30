/** The levels of a line: the cells read, the cheapest levels that hold, why none does, and the shoulders (grade.ts). */

import { tileKey } from "../roads/graph.ts";
import type { Point } from "../types.ts";
import {
  RAMP_TILES,
  MAX_CUT,
  BRIDGE_DEPTH,
  PATH_STEP,
  HIGH_DECK,
  CLIMB,
  ROOM,
  HARD,
  ALIGN,
  ALIGN_ALONG,
  ALIGN_OUT,
  type Way,
  type Change,
  type Refused,
  type Grade,
  type GradeLand,
} from "./gradeTypes.ts";

export const WAYS: Record<string, Way> = { "1,0": "NE", "0,1": "NW", "-1,0": "SW", "0,-1": "SE" };

export const STEP: Record<Way, [number, number]> = { NE: [1, 0], NW: [0, 1], SW: [-1, 0], SE: [0, -1] };

export const SIDES = Object.values(STEP);

const AROUND = [...SIDES, [1, 1], [-1, 1], [-1, -1], [1, -1]];

// what a cell of the line is: flat, or one half of a ramp climbing (up) or going down along the line
export const FLAT = 0, UP_LOW = 1, UP_HIGH = 2, DOWN_HIGH = 3, DOWN_LOW = 4, PHASES = 5;

/** The level one leaves a cell at. */
const leaving = (phase: number, level: number): number => phase === UP_HIGH ? level + 1 : level;

export interface Cell {
  at: Point;
  ground: number;
  water: boolean;
  built: boolean;
  /** Already laid: its level (and phase) do not change. */
  held?: { level: number; phase: number };
  /** Joins a line beside it: the level it must have. */
  join?: number;
  /** An end of a low bridge, or a tile of it: it stands at the deck. */
  fixed?: number;
  /** On the ramp that comes down from a fixed tile: cut or filled as deep as it takes. */
  ramp?: boolean;
  /** A ramp may not be here. */
  level: boolean;
  /** Under a high bridge: the lowest deck over this water (-Infinity on the land). */
  floor?: number;
  /** On water: the highest of the water in a row with this tile; a low deck is not laid under it. */
  top?: number;
  /** A path: the levels of the paths running and climbing beside it, to fall in step with. */
  beside?: number[];
  /** The line comes up to a viaduct: on arches as far as it can (`arches`), else on an earth bank. */
  climb?: "arches" | "bank";
}

/** The cells as one line, each a side step from the one before; what follows (the width of a street) is apart. */
export function chainLength(cells: Point[]): number {
  let n = Math.min(1, cells.length);
  while (n < cells.length && Math.abs(cells[n].x - cells[n - 1].x) + Math.abs(cells[n].y - cells[n - 1].y) === 1) n++;
  return n;
}

/** May a tile of a line already laid be raised with a high bridge? Not its ends, nor where another line meets it. */
function freed(rail: boolean, cells: Point[], i: number, own: Set<string>, land: GradeLand): boolean {
  if (i === 0 || i === cells.length - 1 || land.line(cells[i].x, cells[i].y)?.rail !== rail || land.viaduct?.(cells[i].x, cells[i].y)) return false;
  return SIDES.every(([dx, dy]) => own.has(tileKey(cells[i].x + dx, cells[i].y + dy)) || !land.line(cells[i].x + dx, cells[i].y + dy));
}

export function readCells(rail: boolean, cells: Point[], land: GradeLand, joins: boolean, high = false, climb?: Cell["climb"]): Cell[] {
  const own = new Set(cells.map((c) => tileKey(c.x, c.y)));
  const read = cells.map((at, i) => {
    const way = (a: Point | undefined, b: Point | undefined) => a && b ? WAYS[`${b.x - a.x},${b.y - a.y}`] : undefined;
    const here = land.line(at.x, at.y), cell: Cell = { at, ground: land.level(at.x, at.y), water: land.water(at.x, at.y), built: land.built(at.x, at.y), level: false };
    if (high || climb) cell.floor = high && cell.water ? cell.ground + HIGH_DECK : -Infinity;
    if (climb) cell.climb = climb;
    if (here && !(high && freed(rail, cells, i, own, land))) {
      let phase = FLAT;
      if (here.ramp) {
        const along = way(at, cells[i + 1]) ?? way(cells[i - 1], at), low = here.ramp.half === "low";
        // a ramp already laid is only followed, never crossed
        if (along === here.ramp.up) phase = low ? UP_LOW : UP_HIGH;
        else if (along && STEP[along][0] === -STEP[here.ramp.up][0] && STEP[along][1] === -STEP[here.ramp.up][1]) phase = low ? DOWN_LOW : DOWN_HIGH;
        else phase = -1;
      }
      // a path only goes over what is there: the ramp of a rail is level ground to it
      if (!rail) phase = FLAT;
      cell.held = { level: land.deck?.(at.x, at.y) ?? cell.ground, phase };
    } else if (!here && !cell.water && land.kept?.(at.x, at.y)) cell.held = { level: cell.ground, phase: FLAT };
    const from = cells[i - 1] ?? at, to = cells[i - 1] ? at : cells[i + 1] ?? at;
    if (!rail && !cell.held) cell.beside = besides(at, to.x - from.x, to.y - from.y, own, land, cell.ground);
    for (const [dx, dy] of SIDES) {
      const x = at.x + dx, y = at.y + dy, other = own.has(tileKey(x, y)) ? null : land.line(x, y);
      if (!other || other.rail !== rail) continue;
      // a rail beside another one would make a switch: no ramp there
      cell.level = true;
      if (!joins || cell.held || (i > 0 && i < cells.length - 1 && land.viaduct?.(x, y) !== "deck") || cell.join !== undefined || land.afloat?.(x, y)) continue;
      if (!other.ramp) cell.join = land.deck?.(x, y) ?? land.level(x, y);
      else if (WAYS[`${-dx},${-dy}`] === other.ramp.up && other.ramp.half === "high") cell.join = land.level(x, y) + 1;
      else if (WAYS[`${dx},${dy}`] === other.ramp.up && other.ramp.half === "low") cell.join = land.level(x, y);
    }
    return cell;
  });
  if (!high && !climb) {
    for (let i = 0, j = 0; i < read.length; i = j) {
      for (j = i + 1; read[i].water && j < read.length && read[j].water;) j++;
      if (!read[i].water) continue;
      const top = Math.max(...read.slice(i, j).map((c) => c.ground));
      for (const c of read.slice(i, j)) c.top = top;
    }
  }
  return read;
}

/**
 * The levels of the paths that run beside `at`, along (dx, dy), and climb near there: at most one level off the
 * ground, so falling in step never moves more than one level of earth a tile.
 */
function besides(at: Point, dx: number, dy: number, own: Set<string>, land: GradeLand, ground: number): number[] {
  const out: number[] = [];
  const path = (x: number, y: number) => !own.has(tileKey(x, y)) && land.line(x, y)?.rail === false;
  for (const [x, y] of [[at.x - dy, at.y + dx], [at.x + dy, at.y - dx]]) {
    if (!path(x, y)) continue;
    const level = land.level(x, y);
    const climbs = (way: number) => {
      for (let k = 1; k <= ALIGN_ALONG; k++) {
        const a = x + dx * k * way, b = y + dy * k * way;
        if (!path(a, b)) return false;
        if (land.level(a, b) !== level) return true;
      }
      return false;
    };
    if (Math.abs(level - ground) <= 1 && (climbs(1) || climbs(-1))) out.push(level);
  }
  return out;
}

/** What it costs to lay the cell at this level and phase; Infinity: not possible. */
function cost(c: Cell, phase: number, level: number, end: boolean, rail: boolean): number {
  if (c.fixed !== undefined) {
    // a rail keeps the ramps already laid; nothing is raised under a building
    const stuck = (c.built && level !== c.ground) || (rail && c.held && c.held.phase !== FLAT);
    return phase === FLAT && level === c.fixed && !stuck ? 0 : Infinity;
  }
  if (c.floor !== undefined) {
    // a high bridge: its line starts and ends on the ground, its deck clears the water
    if (level < c.floor || (end && (c.water || (!c.held && level !== (c.join ?? c.ground))))) return Infinity;
  }
  if (c.held) return phase === c.held.phase && level === c.held.level ? 0 : Infinity;
  if (c.built) return Infinity;
  // a rail meets the line beside at its level; a path would rather, and takes a step where it cannot
  const off = c.join === undefined ? 0 : Math.abs(level - c.join);
  if (off && (rail || off > PATH_STEP)) return Infinity;
  if (c.join !== undefined && phase !== FLAT) return Infinity;
  if (phase !== FLAT && (c.level || c.water)) return Infinity;
  if (c.water) return (off + Math.max(0, (c.top ?? level) - level)) * HARD;
  if (c.climb) {
    // it comes down to the ground as late as it can on arches, as soon as it can on earth
    if (isBridge(c, level, end, phase)) return phase === FLAT ? (c.climb === "arches" ? 0 : BRIDGE_DEPTH) : Infinity;
    return Math.abs(level - c.ground) > CLIMB ? Infinity : Math.abs(level - c.ground) + (c.climb === "arches" ? CLIMB : 0);
  }
  if (isBridge(c, level, end)) return phase === FLAT ? BRIDGE_DEPTH + off * HARD : Infinity;
  const step = c.floor === undefined ? (c.beside?.reduce((n, v) => n + Math.abs(level - v), 0) ?? 0) * ALIGN : 0;
  return !c.ramp && Math.abs(level - c.ground) > MAX_CUT ? Infinity : Math.abs(level - c.ground) + off * HARD + step;
}

// the way up to a high bridge is an earth bank as high as can be, then arches
export const isBridge = (c: Cell, level: number, end: boolean, phase = FLAT): boolean => c.climb ? isArch(c, level, end, phase) : !c.held && !c.ramp && (c.fixed === undefined || c.water) && (c.water || (!end && level - c.ground >= (c.floor === undefined ? BRIDGE_DEPTH : MAX_CUT)));

/** On the way to a viaduct: the ramps on earth, the flat tiles on arches where they are high enough, up to the deck itself. */
const isArch = (c: Cell, level: number, end: boolean, phase: number): boolean =>
  !c.held && (c.water || (phase === FLAT && level - c.ground >= BRIDGE_DEPTH && (!end || (c.climb === "arches" && c.join !== undefined))));

/** The cheapest levels and phases of the line, or null when there is none. */
export function solve(rail: boolean, cells: Cell[]): { level: number; phase: number }[] | null {
  const n = cells.length;
  // on water the ground is the river bed: the levels to try come from the banks
  const seen = cells.flatMap((c) => [c.ground, ...(c.fixed !== undefined ? [c.fixed] : []), ...(c.held ? [c.held.level] : []), ...(c.join !== undefined ? [c.join] : []), ...(c.floor !== undefined && c.water ? [c.floor] : [])]);
  const min = Math.min(...seen) - 1, max = Math.max(...seen) + 1, span = max - min + 1, size = span * PHASES;
  const end = (i: number) => i === 0 || i === n - 1;
  // a ramp starts at i: the cells before, under and after it go the same way
  const straight = (i: number) => {
    if (i < 1 || i + RAMP_TILES > n - 1) return false;
    const a = cells[i - 1].at, b = cells[i].at, c = cells[i + 1].at, d = cells[i + 2].at;
    const dx = b.x - a.x, dy = b.y - a.y;
    return c.x - b.x === dx && c.y - b.y === dy && d.x - c.x === dx && d.y - c.y === dy;
  };
  let best = new Float64Array(size).fill(Infinity);
  const from: Int32Array[] = [];
  const index = (phase: number, level: number) => (level - min) * PHASES + phase;
  for (let level = min; level <= max; level++) {
    for (let phase = 0; phase < PHASES; phase++) {
      if (phase !== FLAT && cells[0].held?.phase !== phase) continue;
      best[index(phase, level)] = cost(cells[0], phase, level, true, rail);
    }
  }
  for (let i = 1; i < n; i++) {
    const next = new Float64Array(size).fill(Infinity), back = new Int32Array(size).fill(-1), c = cells[i], start = straight(i);
    for (let level = min; level <= max; level++) {
      for (let phase = 0; phase < (rail ? PHASES : 1); phase++) {
        const own = cost(c, phase, level, end(i), rail);
        if (own === Infinity) continue;
        const to = index(phase, level);
        const take = (p: number, l: number, extra = 0) => {
          if (l < min || l > max) return;
          const v = best[index(p, l)] + own + extra;
          if (v < next[to]) next[to] = v, back[to] = index(p, l);
        };
        const ramp = phase !== FLAT;
        // a held ramp goes on as it was laid; a new one needs a straight run
        if (ramp && !c.held && (phase === UP_LOW || phase === DOWN_HIGH) && !start) continue;
        if (phase === UP_HIGH) take(UP_LOW, level);
        else if (phase === DOWN_LOW) take(DOWN_HIGH, level);
        else {
          const at = phase === DOWN_HIGH ? level + 1 : level;
          if (rail) {
            take(FLAT, at);
            take(UP_HIGH, at - 1);
            take(DOWN_LOW, at);
          } else {
            const flat = c.water || isBridge(c, level, end(i)) || isBridge(cells[i - 1], level, end(i - 1));
            take(FLAT, level);
            // steps of one level on the banks, a high deck flat from bank to bank
            if (c.floor !== undefined && !c.held) {
              const arches = isBridge(c, level, end(i)) && isBridge(cells[i - 1], level, end(i - 1));
              if (!arches && !c.water && !cells[i - 1].water) take(FLAT, level - 1, 0.001), take(FLAT, level + 1, 0.001);
              continue;
            }
            take(FLAT, level - 1, flat ? HARD : 0.001), take(FLAT, level + 1, flat ? HARD : 0.001);
            // where nothing can be graded (held, beside a building), a higher step: the path follows the blocks
            // (never on the ramp of a bridge: it comes down one level a tile)
            if (!c.ramp && !cells[i - 1].ramp) take(FLAT, level - PATH_STEP, HARD), take(FLAT, level + PATH_STEP, HARD);
          }
        }
      }
    }
    best = next;
    from.push(back);
  }
  let last = -1;
  for (let k = 0; k < size; k++) {
    const phase = k % PHASES;
    if (phase !== FLAT && cells[n - 1].held?.phase !== phase) continue;
    if (best[k] < Infinity && (last < 0 || best[k] < best[last])) last = k;
  }
  if (last < 0) return null;
  const out = [];
  for (let i = n - 1, k = last; i >= 0; i--) {
    out.push({ level: Math.floor(k / PHASES) + min, phase: k % PHASES });
    if (i > 0) k = from[i - 1][k];
  }
  return out.reverse();
}

/** Why no levels were found. */
export function why(rail: boolean, cells: Point[], land: GradeLand, read: Cell[]): Refused {
  if (read.some((c) => c.built && !c.held)) return "grade_fixed";
  if (solve(rail, readCells(rail, cells, { ...land, line: () => null }, false))) return "grade_line";
  return rail && solve(false, readCells(false, cells, land, false)) ? "grade_curve" : "grade_steep";
}

/**
 * The line of a high bridge made long enough to climb: the fewest tiles added straight on at each end. `stuck` are those
 * that a building or another line occupies. Null: no length would do.
 */
export function roomFor(rail: boolean, line: Point[], land: GradeLand, high = true, climb?: Cell["climb"]): Grade["room"] | null {
  const n = line.length;
  if (n < 2) return null;
  const away = (a: Point, b: Point) => (k: number) => ({ x: a.x + (a.x - b.x) * k, y: a.y + (a.y - b.y) * k });
  const before = away(line[0], line[1]), after = away(line[n - 1], line[n - 2]);
  const longer = (a: number, b: number) => [...Array.from({ length: a }, (_, i) => before(a - i)), ...line, ...Array.from({ length: b }, (_, i) => after(i + 1))];
  const search = (on: GradeLand) => {
    const good = (a: number, b: number) => !!solve(rail, readCells(rail, longer(a, b), on, true, high, climb));
    for (let k = 1; k <= ROOM; k++) {
      if (!good(k, k)) continue;
      let a = 0, b = 0;
      while (a < k && !good(a, k)) a++;
      while (b < k && !good(a, b)) b++;
      return longer(a, b);
    }
    // one side alone may be the only one with a way down
    for (let k = 1; k <= ROOM; k++) if (good(k, 0) || good(0, k)) return good(k, 0) ? longer(k, 0) : longer(0, k);
    return null;
  };
  const inWay = (p: Point) => land.built(p.x, p.y) || (land.line(p.x, p.y) !== null && land.line(p.x, p.y)!.rail !== rail);
  const found = search(land) ?? search({ ...land, built: () => false, line: (x, y) => land.viaduct?.(x, y) === "deck" ? land.line(x, y) : null });
  if (!found) return null;
  const own = new Set(line.map((c) => tileKey(c.x, c.y))), missing = found.filter((c) => !own.has(tileKey(c.x, c.y)));
  return { line: found, missing, stuck: missing.filter(inWay) };
}

/** The tiles between a line and the one who looks at it: toward smaller x + y, straight out of each of its sides. */
export function nearSide(line: Point[]): Set<string> {
  const out = new Set<string>();
  line.forEach((c, i) => {
    for (const o of [line[i - 1], line[i + 1]]) {
      if (!o) continue;
      const [dx, dy] = o.y === c.y ? [0, 1] : [1, 0];
      for (let k = 1; k <= MAX_CUT + 1; k++) out.add(tileKey(c.x - dx * k, c.y - dy * k));
    }
  });
  return out;
}

/** Eases the ground around the tiles moved, by steps of one level, until it meets the land (`reach` tiles away at most). No earth is added on the `open` tiles. */
export function shoulders(moved: { x: number; y: number; lo: number; hi: number; far?: number }[], kept: Set<string>, land: GradeLand, reach = MAX_CUT, open?: Set<string>): Change[] {
  const out: Change[] = [], done = new Set(kept), far = moved.map((m) => m.far ?? 0);
  for (let i = 0; i < moved.length; i++) {
    const m = moved[i];
    // on a long slope the step would never meet the land: it stops
    if (far[i] >= reach) continue;
    for (const [dx, dy] of AROUND) {
      const x = m.x + dx, y = m.y + dy, k = tileKey(x, y);
      if (done.has(k)) continue;
      const from = land.level(x, y), to = Math.max(m.lo - 1, Math.min(m.hi + 1, from));
      // a neighbour already met may still be the meeting point of another tile
      if (to === from || (to > from && open?.has(k))) continue;
      done.add(k);
      // never under a building, water or another line: the step stays, as a wall
      if (land.built(x, y) || land.kept?.(x, y) || land.bank?.(x, y) || land.water(x, y) || land.line(x, y) || Math.abs(to - from) > MAX_CUT) continue;
      out.push({ x, y, from, to });
      moved.push({ x, y, lo: to, hi: to });
      far.push(far[i] + 1);
    }
  }
  return out;
}

/**
 * Where a path climbs beside another, the ground at its sides steps on the same row: the tiles one level off,
 * straight out of each side, take the level of the path. Never one that would stand two levels from what stays.
 */
export function inStep(line: Point[], levels: number[], read: Cell[], own: Set<string>, land: GradeLand): { x: number; y: number; from: number; to: number; far: number }[] {
  if (!read.some((c) => c.beside?.length)) return [];
  const steps = line.flatMap((_, i) => i && levels[i] !== levels[i - 1] ? [i] : []);
  const out: { x: number; y: number; from: number; to: number; far: number }[] = [], done = new Set(own);
  const stays = (x: number, y: number) => land.built(x, y) || !!land.kept?.(x, y) || !!land.bank?.(x, y) || !!land.line(x, y);
  line.forEach((at, i) => {
    if (!read[i].beside?.length && !steps.some((s) => i >= s - ALIGN_OUT && i < s + ALIGN_OUT)) return;
    const o = line[i - 1] ?? line[i + 1], level = levels[i];
    const [dx, dy] = o.y === at.y ? [0, 1] : [1, 0];
    for (const way of [1, -1]) {
      for (let k = 1, far = 0; far < ALIGN_OUT; k++) {
        const x = at.x + dx * k * way, y = at.y + dy * k * way, key = tileKey(x, y);
        if (own.has(key)) continue;
        const from = land.level(x, y);
        // over the path beside, to its other side
        if (k <= ALIGN_OUT && from === level && land.line(x, y)?.rail === false) continue;
        far++;
        if (stays(x, y) || land.water(x, y) || Math.abs(from - level) > 1) break;
        if (from === level || done.has(key)) continue;
        if (SIDES.some(([a, b]) => stays(x + a, y + b) && Math.abs(land.level(x + a, y + b) - level) > 1)) break;
        done.add(key);
        out.push({ x, y, from, to: level, far });
      }
    }
  });
  return out;
}
