/** The route of a new line drawn by the player: an A* over tile, line level, side come from and last turn. Pure. */
import { Heap } from "../../core/heap.ts";
import { builtTiles } from "../sites/built.ts";
import { revealed } from "../land/fog.ts";
import { isBelt } from "../roads/roads.ts";
import type { GameState, Point, Rules, WorldView } from "../types.ts";
import { DECK_LEVELS, opposite, SIDE_STEP, sidesOf, stationCells } from "./net.ts";
import { turnDir } from "./shape.ts";
import type { Mono, MonoLevel, MonoStep, MonoTile, Side } from "./types.ts";

/** The land as the planner reads it. */
export interface PlanLand {
  level(x: number, y: number): number;
  /** Why no track may be on this tile, at any height (water and roads are said apart), or null. */
  blocked(x: number, y: number): string | null;
  water(x: number, y: number): boolean;
  road(x: number, y: number): boolean;
  track: Mono["track"];
  /** Among the buildings: there the line stays up, over the streets. Absent: nowhere. */
  town?(x: number, y: number): boolean;
  /** The ground there does not move (absent: it may be dug and filled everywhere). */
  fixed?(x: number, y: number): boolean;
  /** The shut ends of the depots: nothing joins there. */
  shut?: Pick<ReadonlySet<string>, "has">;
  /** Lines already searched, kept by who tries many stops on nearly the same land. */
  memo?: LineMemo;
  /** Counts the ground the searches look at, for who limits it. */
  spent?: Spent;
}
export type Spent = { nodes: number };

type XY = Point;
export type PlanResult = { steps: MonoStep[] } | { why: string; at?: XY };

/** What the ground itself says of a tile: steepness is the line's own matter, plants are cut, water is asked apart. */
const HARMLESS = ["plant_in_way", "too_steep", "water_here"];

/** Side of the squares, in tiles, by which one reads where the town is. */
const BLOCK = 4;
let TOWN: { cells: Point[][]; town: Set<string> } | undefined;
/** The squares with a building in them or next to them. Kept while no building changes its tiles (a list of tiles is replaced, never changed). */
function townOf(placed: GameState["placed"]): Set<string> {
  if (TOWN && TOWN.cells.length === placed.length && placed.every((p, i) => p.cells === TOWN!.cells[i])) return TOWN.town;
  const town = new Set<string>();
  TOWN = { cells: placed.map((p) => p.cells), town };
  const full = new Set(placed.flatMap((p) => p.cells.map((c) => `${Math.floor(c.x / BLOCK)},${Math.floor(c.y / BLOCK)}`)));
  for (const k of full) {
    const [x, y] = k.split(",").map(Number);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) town.add(`${x + i},${y + j}`);
  }
  return town;
}

/** The ground that never moves: under the ways, and beside a road, a bridge end or the water, which stand on it. */
export function earthHeld(state: GameState): (x: number, y: number) => boolean {
  return (x, y) => {
    const k = `${x},${y}`;
    return !!state.paths[k] || state.canals?.[k] !== undefined || state.banks?.[k] !== undefined;
  };
}

export function planLand(state: GameState & { mono?: Mono }, rules: Rules, view: WorldView | undefined): PlanLand {
  const ground = view?.growLand?.(state), built = builtTiles(state.placed), town = townOf(state.placed);
  // the platform beside the line of a station
  const platforms = new Set((state.mono?.stations ?? []).flatMap((st) => stationCells(st.kind, st.x, st.y, st.turn)).filter((c) => c.j).map((c) => `${c.x},${c.y}`));
  return {
    level: (x, y) => ground?.level(x, y) ?? state.earth?.[`${x},${y}`] ?? 0,
    blocked: (x, y) => {
      const k = `${x},${y}`;
      if (built.has(k) || platforms.has(k) || isBelt(state.paths[k]) || !revealed(state, rules, x, y)) return "blocked";
      const why = view?.blocked?.([{ x, y }]) ?? null;
      return why && !HARMLESS.includes(why) ? "blocked" : null;
    },
    water: (x, y) => state.canals?.[`${x},${y}`] !== undefined || !!view?.water?.([{ x, y }]).length,
    road: (x, y) => !!state.paths[`${x},${y}`] && !isBelt(state.paths[`${x},${y}`]),
    fixed: earthHeld(state),
    track: state.mono?.track ?? {},
    town: (x, y) => town.has(`${Math.floor(x / BLOCK)},${Math.floor(y / BLOCK)}`),
    shut: new Set((state.mono?.stations ?? []).filter((st) => st.kind === "depot").map((st) => `${st.x},${st.y}`)),
  };
}

/**
 * The ground a tile of line asks for: on the ground, dug or filled up to `EARTH` levels so that the line stays straight;
 * a climb is dug only (over the ground it stands on its bank). Null: it stays as it is.
 */
export const EARTH = 2;
export function groundFor(tile: Pick<MonoTile, "h" | "up">, ground: number): number | null {
  const up = tile.h - ground;
  return up !== 0 && up >= -EARTH && (up < 0 || (tile.up === undefined && up < DECK_LEVELS)) ? tile.h : null;
}
/** What a level of earth costs, a climb, the start of a bend, a bend that goes on, and a quarter turn within one tile. */
const DIG = 0.7, CLIMB = 1.5, BEND = 0.3, BEND_ON = 0.05, TIGHT = 1.4;

const FAR = 120;
/** The searches, one after the other: how much it hurries to the goal, the tiles it may look at, the levels it may stand above the lowest deck. The hurried ones find the long ways round. */
const TRIES: [hurry: number, budget: number, spare: number][] = [[1.001, 3000, 2], [1.5, 10000, 0], [2.5, 12000, 2]];

interface Cell {
  old?: MonoTile;
  g: number;
  blocked: boolean;
  water: boolean;
  road: boolean;
  town: boolean;
  fixed: boolean;
  /** The best cost of each way of standing on it. */
  seen: Map<number, number>;
}

interface Node {
  x: number;
  y: number;
  /** The level of the line at the edge come in by, and that side (none at the start). */
  level: number;
  from?: Side;
  /** The turn of the tile before. */
  turn: number;
  /** The tile before that one turned too. */
  long?: boolean;
  /** The tile before climbed (1), went down (-1) or was flat: no climb turns straight into a descent. */
  slope?: number;
  cost: number;
  /** The cost with what is left to go: the order of the search. */
  rank?: number;
  depth: number;
  back?: Node;
  /** The tile before, as it will be. */
  made?: MonoStep;
  done?: boolean;
}

/** The end and the only tiles of a straight drag: the axis, or the exact staircase, nearest to the pointer. */
function straightCells(from: XY, to: XY): XY[] {
  const dx = to.x - from.x, dy = to.y - from.y, ax = Math.abs(dx), ay = Math.abs(dy), sx = Math.sign(dx), sy = Math.sign(dy);
  const out = [{ ...from }];
  const slant = Math.min(ax, ay) > Math.max(ax, ay) * Math.tan(Math.PI / 8);
  const n = slant ? 2 * Math.round((ax + ay) / 2) : Math.max(ax, ay);
  for (let i = 0; i < n; i++) {
    const alongX = slant ? (i % 2 === 0) === (ax >= ay) : ax >= ay, last = out[out.length - 1];
    out.push(alongX ? { x: last.x + sx, y: last.y } : { x: last.x, y: last.y + sy });
  }
  return out;
}

/** A tile of a station stands for the ends of its line that nothing joins yet, the nearest to `other` first. */
function endsAt({ track, shut }: PlanLand, at: XY, other: XY): XY[] {
  const id = track[`${at.x},${at.y}`]?.station;
  if (id === undefined) return [at];
  const open = Object.entries(track).filter(([k, t]) => t.station === id && sidesOf(t.links).length === 1 && !shut?.has(k)).map(([k]) => {
    const [x, y] = k.split(",").map(Number);
    return { x, y };
  });
  const far = (p: XY) => Math.abs(p.x - other.x) + Math.abs(p.y - other.y);
  return open.length ? open.sort((a, b) => far(a) - far(b)) : [at];
}

/** The line from `from` to `to`: the final tile of each tile it changes, or why there is none. On a station, any of its tiles will do. */
export function planLine(land: PlanLand, from: XY, to: XY, how: { level: MonoLevel; straight?: boolean }): PlanResult {
  let no: PlanResult | undefined;
  for (const a of endsAt(land, from, to)) {
    for (const b of endsAt(land, to, from)) {
      const got = land.memo ? remembered(land, land.memo, a, b, how) : lineBetween(land, a, b, how);
      if ("steps" in got) return got;
      no ??= got;
    }
  }
  return no!;
}

/** What a search read of the land (question, place, answer), and what it found there. */
export type LineMemo = Map<string, { reads: unknown[]; got: PlanResult }[]>;

const ASKS = ["level", "blocked", "water", "road", "town", "fixed"] as const;
const TRACK = ASKS.length, SHUT = TRACK + 1;

/** A tile of line as a word, to compare two of them. */
const tileWord = (t?: MonoTile) => t ? `${t.h} ${t.links} ${t.up} ${t.station}` : "";

/** A search is a matter of what it reads only: the same answers, the same line. */
function remembered(land: PlanLand, memo: LineMemo, from: XY, to: XY, how: { level: MonoLevel; straight?: boolean }): PlanResult {
  const key = `${from.x},${from.y},${to.x},${to.y},${how.level},${!!how.straight}`, held = memo.get(key) ?? memo.set(key, []).get(key)!;
  const still = (reads: unknown[]) => {
    for (let i = 0; i < reads.length; i += 4) {
      const ask = reads[i] as number, a = reads[i + 1], b = reads[i + 2] as number;
      const now = ask === TRACK ? tileWord(land.track[a as string]) : ask === SHUT ? !!land.shut?.has(a as string) : land[ASKS[ask]]?.(a as number, b);
      if (now !== reads[i + 3]) return false;
    }
    return true;
  };
  let found = held.find((x) => still(x.reads));
  if (!found) {
    const reads: unknown[] = [];
    const read = <T>(ask: number, a: number | string, b: number, got: T): T => (reads.push(ask, a, b, got), got);
    const [level, blocked, water, road, town, fixed] = ASKS.map((name, ask) => (x: number, y: number) => read(ask, x, y, land[name]?.(x, y)));
    const track = new Proxy(land.track, { get: (all, k: string) => (read(TRACK, k, 0, tileWord(all[k])), all[k]) });
    const got = lineBetween({ spent: land.spent, level, blocked, water, road, town, fixed, track, shut: { has: (k) => read(SHUT, k, 0, !!land.shut?.has(k)) } } as PlanLand, from, to, how);
    held.push(found = { reads, got });
  }
  const { got } = found;
  return "steps" in got ? { steps: got.steps.map((x) => ({ key: x.key, tile: { ...x.tile } })) } : got;
}

function lineBetween(land: PlanLand, from: XY, to: XY, how: { level: MonoLevel; straight?: boolean }): PlanResult {
  for (const [hurry, budget, spare] of TRIES) {
    const found = search(land, from, to, how, hurry, budget, spare);
    if (found && ("steps" in found || spare)) return found;
  }
  return { why: "no_way" };
}

/**
 * What a flat tile costs more than its length. In town the line goes up over the streets, else over what is free, and on
 * the ground only when there is nothing better; outside it runs on the ground.
 */
function extra(c: Cell, up: boolean, mode: MonoLevel): number {
  if (mode === "ground") return c.road ? 0.3 : 0;
  if (c.town) return up ? c.road ? 0 : 0.6 : mode === "auto" ? 2 : 0;
  return mode === "high" ? 0 : up ? 0.4 : c.road ? 0.3 : 0;
}

/** One search; null when it ran out of budget. */
function search(land: PlanLand, from: XY, to: XY, how: { level: MonoLevel; straight?: boolean }, hurry: number, budget: number, spare: number): PlanResult | null {
  const only = how.straight ? straightCells(from, to) : undefined;
  const goal = only ? only[only.length - 1] : to, mode = how.level;
  const dx = goal.x - from.x, dy = goal.y - from.y, span = Math.abs(dx) + Math.abs(dy);
  if (span === 0) return { why: "no_way" };
  if (span > FAR) return { why: "too_far" };
  // by numbers, not names: this is the hot part
  const cells = new Map<number, Cell>(), place = (x: number, y: number) => (x - from.x + 512) * 1024 + (y - from.y + 512);
  const cell = (x: number, y: number): Cell => {
    const n = place(x, y);
    let c = cells.get(n);
    if (c) return c;
    const k = `${x},${y}`;
    cells.set(n, c = { old: land.track[k], g: land.level(x, y), blocked: !land.track[k] && (Math.max(Math.abs(x - from.x), Math.abs(y - from.y)) > 500 || !!land.blocked(x, y)), water: land.water(x, y), road: land.road(x, y), town: !!land.town?.(x, y), fixed: !!land.fixed?.(x, y), seen: new Map() });
    return c;
  };
  for (const at of [from, goal]) {
    if (cell(at.x, at.y).blocked) return { why: "blocked", at };
    if (mode === "ground" && !land.track[`${at.x},${at.y}`] && cell(at.x, at.y).water) return { why: "water", at };
  }
  let sawWater = false, sawSteep = false;

  /** May a flat tile stand at this level? `line`: the side the line goes by, to cross a road; `end`: a terminus. */
  const flat = (c: Cell, x: number, y: number, level: number, line: Side, turns: boolean, end: boolean): boolean => {
    const up = level - c.g;
    if (up >= DECK_LEVELS && up <= DECK_LEVELS + spare) return mode !== "ground";
    if (Math.abs(up) > EARTH) return (sawSteep = true, false);
    if (mode === "high") return false;
    if (c.water) return (sawWater = true, false);
    // the ground is moved to the line, but under a road
    if (up !== 0) return !c.road && !c.fixed || (sawSteep = true, false);
    if (!c.road) return true;
    // a level crossing: straight, the road going on at both sides
    const [ax, ay] = SIDE_STEP[(line + 1) % 4];
    return !turns && !end && land.road(x + ax, y + ay) && land.road(x - ax, y - ay);
  };
  const climb = (c: Cell, low: number) => {
    const up = low - c.g;
    if (up < -EARTH || up > DECK_LEVELS + spare - 1 || (up < 0 && c.fixed)) return (sawSteep = true, false);
    if (c.water && (up <= 0 || mode === "ground")) return (sawWater = true, false);
    return !c.road || up >= DECK_LEVELS;
  };

  // a diagonal asked for: the alternate turns of a staircase are free, and it stays on its line
  const slant = Math.min(Math.abs(dx), Math.abs(dy)) >= 2 && Math.min(Math.abs(dx), Math.abs(dy)) > 0.8 * Math.max(Math.abs(dx), Math.abs(dy));
  const off = (x: number, y: number) => Math.abs((x - from.x) * dy - (y - from.y) * dx) / Math.hypot(dx, dy);
  const heuristic = (x: number, y: number) => (Math.abs(goal.x - x) + Math.abs(goal.y - y)) * hurry;

  const open = new Heap<Node>((a, b) => a.rank! < b.rank!);
  /** `before`: the way here, which may not pass twice on a tile (looked at last: it is the dearest). */
  const push = (n: Node, ended = false, before?: Node) => {
    const key = (((((n.level & 255) * 5 + (n.from ?? 4)) * 8 + n.turn + (n.long ? 4 : 0)) * 3 + (n.slope ?? 0) + 1) * 2) + (ended ? 1 : 0), { seen } = cell(n.x, n.y);
    const had = seen.get(key);
    if ((had !== undefined && had <= n.cost) || (before && visited(before, n.x, n.y))) return;
    seen.set(key, n.cost);
    n.rank = n.cost + (ended ? 0 : heuristic(n.x, n.y));
    open.push(n);
  };

  /** The turn of an existing tile `k` when one goes in by `side`, if it is a plain bend. */
  const bendOf = (k: string, side: Side) => {
    const s = sidesOf(land.track[k]?.links ?? 0);
    return s.length === 2 && s.includes(side) ? turnDir(side, s[0] === side ? s[1] : s[0]) : 0;
  };
  /** May the existing tile `old` take one more link at `side`? Gives the turn of the tile as one passes it. */
  const joins = (old: MonoTile, key: string, side: Side): number | null => {
    const has = sidesOf(old.links);
    if (old.up !== undefined || old.links & (1 << side) || land.shut?.has(key)) return null;
    // a level crossing stays a straight line
    const [kx, ky] = key.split(",").map(Number);
    if (old.h === cell(kx, ky).g && land.road(kx, ky)) return null;
    if (old.station !== undefined && !(has.length === 1 && side === opposite(has[0]))) return null;
    // four links: a crossing, whose two lines are straight
    if (has.length === 3 && !has.includes(opposite(side))) return null;
    if (has.length !== 1) return 0;
    const turn = turnDir(has[0], side);
    // no U-turn with the bend beyond the old link
    const [ax, ay] = SIDE_STEP[has[0]];
    return turn && bendOf(`${kx + ax},${ky + ay}`, opposite(has[0])) === (turn + 2) % 4 ? null : turn;
  };

  const here = cell(from.x, from.y), startKey = `${from.x},${from.y}`, started = land.track[startKey];
  const starts = started ? [started.h] : mode === "high" ? [here.g + DECK_LEVELS] : [here.g, ...(mode === "auto" ? [here.g + DECK_LEVELS] : [])];
  for (const level of starts) push({ x: from.x, y: from.y, level, turn: 0, cost: level > here.g && !started ? (here.water || here.road ? 0 : 1) : 0, depth: 0 });

  let left = budget;
  for (let n = open.pop(); n && left > 0; n = open.pop()) {
    if (n.done) {
      if (land.spent) land.spent.nodes += budget - left;
      return { steps: trace(n) };
    }
    left--;
    const { x, y, level, from: came } = n, c = cell(x, y), old = c.old, key = `${x},${y}`;
    const last = x === goal.x && y === goal.y;
    if (last) {
      // the last tile: it joins the track there, or stops
      if (came === undefined) continue;
      if (old) {
        const turn = joins(old, key, came);
        // seen from our side the turn of the old tile goes the other way round
        if (old.h !== level || turn === null || (turn && (4 - turn) % 4 === n.turn)) continue;
        push({ ...n, back: n, made: { key, tile: { ...old, links: old.links | (1 << came) } }, done: true }, true);
      } else if (flat(c, x, y, level, came, false, true)) {
        push({ ...n, back: n, made: { key, tile: { h: level, links: 1 << came } }, done: true }, true);
      }
      continue;
    }
    for (let e = 0 as Side; e < 4; e = (e + 1) as Side) {
      if (e === came) continue;
      const [ax, ay] = SIDE_STEP[e], nx = x + ax, ny = y + ay;
      if (only && (only[n.depth + 1]?.x !== nx || only[n.depth + 1]?.y !== ny)) continue;
      if (cell(nx, ny).blocked) continue;
      let turn = came === undefined ? 0 : turnDir(came, e);
      const next = (tile: MonoTile, out: number, more: number) =>
        push({
          x: nx, y: ny, level: out, from: opposite(e), turn, long: !!turn && !!n.turn, slope: out - level, depth: n.depth + 1, back: n, made: { key, tile },
          cost: n.cost + 1 + more + (!turn && n.turn && !n.long ? TIGHT : 0) + (slant ? off(nx, ny) * 0.04 : 0),
        }, false, n);
      const bent = () => !turn ? 0 : !slant ? n.turn ? BEND_ON : BEND : n.turn && n.turn !== turn ? 0 : 2 * BEND;
      const earth = (tile: MonoTile) => DIG * Math.abs((groundFor(tile, c.g) ?? c.g) - c.g);
      if (old) {
        // an existing tile: the start that branches off, or a line crossed at a right angle
        if (old.station !== undefined && came !== undefined) continue;
        if (came === undefined) {
          const t = joins(old, key, e);
          if (t === null || old.h !== level) continue;
          turn = t;
          next({ ...old, links: old.links | (1 << e) }, level, 0);
        } else {
          const has = sidesOf(old.links);
          if (turn || old.up !== undefined || old.h !== level || has.length !== 2 || has.includes(e) || has.includes(came) || has[1] !== opposite(has[0])) continue;
          next({ ...old, links: 15 }, level, 0.5);
        }
        continue;
      }
      if (turn && turn === n.turn) continue;
      const links = (came === undefined ? 0 : 1 << came) | (1 << e);
      if (flat(c, x, y, level, e, turn !== 0, came === undefined)) {
        const tile = { h: level, links };
        next(tile, level, bent() + extra(c, level - c.g >= DECK_LEVELS, mode) + earth(tile));
      }
      // the first tile is flat: a climb has a line at both ends
      if (turn || came === undefined) continue;
      const both = (1 << e) | (1 << opposite(e));
      const rise = (tile: MonoTile, out: number) => next(tile, out, CLIMB + earth(tile));
      if (n.slope !== -1 && climb(c, level)) rise({ h: level, links: both, up: e }, level + 1);
      // a high line comes down only with the ground, or to a track
      if (mode === "high" && level - 1 - c.g < DECK_LEVELS && !land.track[`${goal.x},${goal.y}`]) continue;
      if (n.slope !== 1 && climb(c, level - 1)) rise({ h: level - 1, links: both, up: opposite(e) }, level - 1);
    }
  }
  if (land.spent) land.spent.nodes += budget - left;
  if (left <= 0) return null;
  return { why: sawWater && mode === "ground" ? "water" : sawSteep && mode !== "auto" ? "steep" : "no_way" };
}

/** Is this tile already part of the way to `n`? */
function visited(n: Node | undefined, x: number, y: number): boolean {
  for (; n; n = n.back) if (n.x === x && n.y === y) return true;
  return false;
}

function trace(end: Node): MonoStep[] {
  const out: MonoStep[] = [];
  for (let n: Node | undefined = end; n?.made; n = n.back) out.push(n.made);
  return out.reverse();
}
