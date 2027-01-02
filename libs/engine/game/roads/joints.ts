/**
 * The automatic joining of the paths and the quarters: a path of the player that touches a side of a quarter opens a
 * small way from the touched edge tile, over the gardens and plants, to the nearest inner way. Computed, never saved:
 * the same quarter with the same paths gives the same joints. Its tiles are courts (courts.ts). Pure.
 */
import { AROUND, tileKey } from "./field.ts";
import { levelsOf } from "../quarters/ground.ts";
import { isBelt } from "./roads.ts";
import type { GameState, PathTile, Placed, Point } from "../types.ts";

/** Do the quarters of this building join the paths by themselves? Every growing one. */
export const joinsPaths = (build: string): boolean => build.startsWith("grow_");

/** The tiles of a joint at most, and how far about the quarter the paths are followed to tell one stretch from another. */
const LONG = 6, NEAR = 3;
const SIDES: readonly Point[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

/** The ground of a quarter (courts.ts). `soft`: the tiles a joint may cross, with what it costs to take each. */
export interface JointGround {
  court: ReadonlySet<string>;
  open: ReadonlySet<string>;
  soft: ReadonlyMap<string, number>;
}
export type PathLevel = (x: number, y: number) => number | undefined;

interface Kept {
  paths: GameState["paths"];
  levelled: boolean;
  /** The roads about the quarter, and the levels of those beside it: `about`. */
  roads: string;
  levels: string;
  tiles: ReadonlySet<string>;
  /** The open ground with the joints: the same set while they are the same. */
  open: ReadonlySet<string>;
}
/** By the ground of the quarter, replaced when it grows or moves. */
const KEPT = new WeakMap<JointGround, Kept>();

const road = (v: PathTile | undefined): boolean => !!v && !isBelt(v) && v !== "rail";
/** As `opensOn` of courts.ts, for the path beside the edge tile. */
const opens = (path: number | undefined, court: number): boolean => path === undefined || (path - court >= -1 && path - court <= 2);

/** By the ground of the quarter: the tiles about it, those beside it marked. */
const ABOUT = new WeakMap<JointGround, { k: string; x: number; y: number; beside: boolean }[]>();

function aboutOf(p: Placed, ground: JointGround) {
  let out = ABOUT.get(ground);
  if (out) return out;
  const cells = new Set(p.cells.map((c) => tileKey(c.x, c.y)));
  const xs = p.cells.map((c) => c.x), ys = p.cells.map((c) => c.y);
  out = [];
  for (let y = Math.min(...ys) - NEAR; y <= Math.max(...ys) + NEAR; y++) {
    for (let x = Math.min(...xs) - NEAR; x <= Math.max(...xs) + NEAR; x++) {
      const k = tileKey(x, y);
      if (!cells.has(k)) out.push({ k, x, y, beside: SIDES.some((d) => cells.has(tileKey(x + d.x, y + d.y))) });
    }
  }
  ABOUT.set(ground, out);
  return out;
}

/** All that `search` reads of the paths, as two texts: the same ones, the same joints. */
export function about(paths: GameState["paths"], p: Placed, ground: JointGround, level?: PathLevel): { roads: string; levels: string } {
  let roads = "", levels = "";
  aboutOf(p, ground).forEach((t, i) => {
    if (!road(paths[t.k])) return;
    roads += `${i} `;
    if (level && t.beside) levels += `${level(t.x, t.y)} `;
  });
  return { roads, levels };
}

/**
 * The joints of a quarter for these paths. `level`: the levels of the path tiles; without it, what was worked out with
 * it for the same paths is taken.
 */
export function jointsOf(s: Pick<GameState, "paths">, p: Placed, ground: JointGround, level?: () => PathLevel | undefined): Kept | null {
  if (!joinsPaths(p.build)) return null;
  const was = KEPT.get(ground);
  if (was && was.paths === s.paths && (was.levelled || !level)) return was;
  const at = level?.(), seen = about(s.paths, p, ground, at);
  // nothing changed about this quarter: no search
  if (was && was.roads === seen.roads && (!at || was.levels === seen.levels)) {
    was.paths = s.paths;
    was.levelled = !!at;
    return was;
  }
  const found = search(s.paths, p, ground, at);
  const same = was && was.tiles.size === found.size && [...found].every((k) => was.tiles.has(k));
  const out: Kept = { paths: s.paths, levelled: !!at, ...seen, tiles: same ? was.tiles : found, open: same ? was.open : found.size ? new Set([...ground.open, ...found]) : ground.open };
  KEPT.set(ground, out);
  return out;
}

/** The ways about the quarter that a joint may start from: the tiles beside its sides that hold a road. */
export function besideRoads(paths: GameState["paths"], p: Placed, ground: JointGround): Point[] {
  return aboutOf(p, ground).flatMap((t) => t.beside && road(paths[t.k]) ? [{ x: t.x, y: t.y }] : []);
}
/** The box of the paths a quarter reads: its tiles and the ring of NEAR tiles about them, as [x0, y0, x1, y1]. */
export function lookBox(p: Placed): [number, number, number, number] {
  const xs = p.cells.map((c) => c.x), ys = p.cells.map((c) => c.y);
  return [Math.min(...xs) - NEAR, Math.min(...ys) - NEAR, Math.max(...xs) + NEAR, Math.max(...ys) + NEAR];
}

/** The biggest piece of the courts: a joint goes there first, so that one can cross the quarter. */
function mainCourt(court: ReadonlySet<string>, levels: ReadonlyMap<string, number>): Set<string> {
  let best = new Set<string>();
  const seen = new Set<string>();
  for (const first of court) {
    if (seen.has(first)) continue;
    const part = new Set([first]);
    seen.add(first);
    for (const k of part) {
      const [x, y] = k.split(",").map(Number);
      for (const d of AROUND) {
        const n = tileKey(x + d.x, y + d.y);
        if (court.has(n) && !seen.has(n) && Math.abs(levels.get(n)! - levels.get(k)!) <= 1) seen.add(n), part.add(n);
      }
    }
    if (part.size > best.size) best = part;
  }
  return best;
}

/** The road tiles about the quarter, numbered by the stretch they belong to (in the order of the map). */
function stretches(paths: GameState["paths"], cells: ReadonlySet<string>, p: Placed): Map<string, number> {
  const xs = p.cells.map((c) => c.x), ys = p.cells.map((c) => c.y), out = new Map<string, number>();
  const x0 = Math.min(...xs) - NEAR, x1 = Math.max(...xs) + NEAR, y0 = Math.min(...ys) - NEAR, y1 = Math.max(...ys) + NEAR;
  const on = (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && road(paths[tileKey(x, y)]) && !cells.has(tileKey(x, y));
  let n = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!on(x, y) || out.has(tileKey(x, y))) continue;
      const todo: Point[] = [{ x, y }];
      out.set(tileKey(x, y), n);
      for (const t of todo) {
        for (const d of AROUND) {
          const a = t.x + d.x, b = t.y + d.y;
          if (on(a, b) && !out.has(tileKey(a, b))) out.set(tileKey(a, b), n), todo.push({ x: a, y: b });
        }
      }
      n++;
    }
  }
  return out;
}

interface Start {
  at: Point;
  side: number;
  cost: number;
}
/**
 * The cheapest way over the soft tiles from one of the `starts` to a tile beside `goal`: short first, then over grass
 * rather than plants, then straight. Null: none of LONG tiles.
 */
function wayTo(starts: readonly Start[], goal: (k: string) => boolean, soft: ReadonlyMap<string, number>, levels: ReadonlyMap<string, number>): string[] | null {
  interface Step {
    k: string;
    x: number;
    y: number;
    dir: number;
    n: number;
    before?: Step;
  }
  const ring: (Step[] | undefined)[] = [], done = new Set<string>();
  for (const s of starts) (ring[s.cost] ??= []).push({ k: tileKey(s.at.x, s.at.y), x: s.at.x, y: s.at.y, dir: (s.side + 2) % 4, n: 1 });
  for (let cost = 0; cost < ring.length; cost++) {
    for (const step of ring[cost] ?? []) {
      const id = `${step.k},${step.dir}`;
      if (done.has(id)) continue;
      done.add(id);
      const at = levels.get(step.k)!;
      const next = SIDES.map((d, dir) => ({ dir, x: step.x + d.x, y: step.y + d.y, k: tileKey(step.x + d.x, step.y + d.y) })).filter((q) => Math.abs((levels.get(q.k) ?? Infinity) - at) <= 1);
      if (next.some((q) => goal(q.k))) {
        const way: string[] = [];
        for (let t: Step | undefined = step; t; t = t.before) way.push(t.k);
        return way;
      }
      if (step.n >= LONG) continue;
      for (const q of next) {
        const extra = soft.get(q.k);
        if (extra !== undefined) (ring[cost + 20 + extra * 3 + (q.dir === step.dir ? 0 : 2)] ??= []).push({ ...q, n: step.n + 1, before: step });
      }
    }
  }
  return null;
}

function search(paths: GameState["paths"], p: Placed, ground: JointGround, level: PathLevel | undefined): Set<string> {
  const out = new Set<string>();
  const cells = new Set(p.cells.map((c) => tileKey(c.x, c.y)));
  const touches: { at: Point; side: number; out: Point }[] = [];
  for (const c of p.cells) {
    SIDES.forEach((d, side) => {
      const n = { x: c.x + d.x, y: c.y + d.y }, k = tileKey(n.x, n.y);
      if (!cells.has(k) && road(paths[k])) touches.push({ at: c, side, out: n });
    });
  }
  if (!touches.length || !ground.court.size) return out;
  const levels = levelsOf(p), stretch = stretches(paths, cells, p), main = mainCourt(ground.court, levels);
  // one joint for each side and each stretch of path
  const groups = new Map<number, typeof touches>();
  for (const t of touches) {
    const g = stretch.get(tileKey(t.out.x, t.out.y))! * 4 + t.side;
    groups.get(g)?.push(t) ?? groups.set(g, [t]);
  }
  for (const [, group] of [...groups].sort((a, b) => a[0] - b[0])) {
    const fit = group.filter((t) => opens(level?.(t.out.x, t.out.y), levels.get(tileKey(t.at.x, t.at.y))!));
    // an inner way (or a joint) already comes to this path
    if (fit.some((t) => ground.court.has(tileKey(t.at.x, t.at.y)) || out.has(tileKey(t.at.x, t.at.y)))) continue;
    // of equal ways, the one nearest the middle of what touches
    const mx = group.reduce((n, t) => n + t.at.x, 0) / group.length, my = group.reduce((n, t) => n + t.at.y, 0) / group.length;
    const starts = fit.flatMap((t) => {
      const extra = ground.soft.get(tileKey(t.at.x, t.at.y));
      return extra === undefined ? [] : [{ at: t.at, side: t.side, cost: extra * 3 + Math.round(Math.hypot(t.at.x - mx, t.at.y - my)) }];
    });
    const way = wayTo(starts, (k) => main.has(k) || out.has(k), ground.soft, levels) ?? wayTo(starts, (k) => ground.court.has(k), ground.soft, levels);
    for (const k of way ?? []) out.add(k);
  }
  return out;
}

/** The joints there would be with these paths, nothing kept: for the preview of a path being drawn. */
export const jointsIf = (paths: GameState["paths"], p: Placed, ground: JointGround, level?: PathLevel): ReadonlySet<string> =>
  joinsPaths(p.build) ? search(paths, p, ground, level) : new Set();

const OPENINGS = new WeakMap<JointGround, ReadonlySet<string>>();
/** The cells of a quarter a path may be drawn to: an inner way, or a tile a joint can open from. */
export function openingsFrom(p: Placed, ground: JointGround): ReadonlySet<string> {
  let out = OPENINGS.get(ground);
  if (out) return out;
  const levels = levelsOf(p), main = mainCourt(ground.court, levels), set = new Set(ground.court);
  let ring = [...main];
  // from the courts outward, LONG tiles of soft ground
  for (let n = 0; n < LONG && ring.length; n++) {
    ring = ring.flatMap((k) => {
      const [x, y] = k.split(",").map(Number);
      return SIDES.map((d) => tileKey(x + d.x, y + d.y)).filter((q) => {
        if (set.has(q) || !ground.soft.has(q) || Math.abs(levels.get(q)! - levels.get(k)!) > 1) return false;
        set.add(q);
        return true;
      });
    });
  }
  OPENINGS.set(ground, out = set);
  return out;
}
