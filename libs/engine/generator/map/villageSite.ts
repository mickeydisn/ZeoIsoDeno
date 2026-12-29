/**
 * Where the buildings of a neighbour village stand: the nearest good ground round its place, one flat level for all,
 * with eased edges. Worked out from the rules, the map and what the player had built there: nothing is saved. Pure.
 */
import { groundAround } from "../../game/groundSets.ts";
import { type GradeLand, gradeLandOf, MAX_CUT, shoulders } from "../../game/grade.ts";
import type { Point } from "../../game/types.ts";
import type { VillageBuilding } from "../../game/worldTypes.ts";
import type { LayoutTile } from "../building/villageLayout.ts";

export interface VillagePlan {
  id: string;
  name: string;
  /** The village's place on the map. */
  at: Point;
  parts: { spec: VillageBuilding; layout: LayoutTile[] }[];
}

export interface SiteTile extends LayoutTile {
  /** Its building: the index in the plan. */
  part: number;
}

export interface VillageSite {
  id: string;
  name: string;
  /** The middle of the village as it stands. */
  at: Point;
  level: number;
  /** The tiles with something on them. */
  tiles: SiteTile[];
  /** The tiles of the flat ground: those and `GREEN` round them, one green for the whole village. */
  plot: string[];
  /** The levels moved: the plot and the eased edges. */
  earth: Record<string, number>;
  /** The middle of the trading house: where one trades. */
  trade: Point;
  /** The tiles of the trading building. */
  tradeTiles: string[];
  /** The ground of an outpost, in and round its fence: paint numbers (groundSets.ts). The player's paint wins. */
  coats: Record<string, number>;
}

export interface VillageGround {
  /** The level of the map itself, whole. */
  level(x: number, y: number): number;
  water(x: number, y: number): boolean;
}

export interface VillageTaken {
  /** Tiles no village may move: buildings, canals, towns, other villages. */
  solid: Set<string>;
  /** Paths: none may run through a house; the items of their tiles are left out. */
  paths: Set<string>;
}

/** How far from its place a village looks for ground, and by which steps. */
const REACH = 64, STEP = 4;
const GREEN = 3;
/** Levels between the lowest and the highest ground of a plot: taken at once, and at most. */
const FLAT_ENOUGH = 3, ROUGHEST = MAX_CUT;
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const key = (x: number, y: number) => `${x},${y}`;

/** The tiles of the plan round (cx, cy), the trading building first: a tile already taken is not built twice. */
function tilesAt(plan: VillagePlan, cx: number, cy: number): SiteTile[] {
  const out = new Map<string, SiteTile>();
  const order = plan.parts.map((p, part) => ({ ...p, part })).sort((a, b) => Number(b.spec.role === "trade") - Number(a.spec.role === "trade"));
  for (const { spec, layout, part } of order) {
    for (const t of layout) {
      const x = cx + spec.dx + t.x, y = cy + spec.dy + t.y;
      if (!out.has(key(x, y))) out.set(key(x, y), { ...t, x, y, part });
    }
  }
  return [...out.values()];
}

function plotOf(tiles: SiteTile[]): Map<string, Point> {
  const plot = new Map<string, Point>();
  for (const t of tiles) {
    for (let dx = -GREEN; dx <= GREEN; dx++) for (let dy = -GREEN; dy <= GREEN; dy++) plot.set(key(t.x + dx, t.y + dy), { x: t.x + dx, y: t.y + dy });
  }
  return plot;
}

/** The offsets tried, nearest first, always in the same order. */
function offsets(): Point[] {
  const out: Point[] = [];
  for (let y = -REACH; y <= REACH; y += STEP) for (let x = -REACH; x <= REACH; x += STEP) out.push({ x, y });
  return out.sort((a, b) => a.x * a.x + a.y * a.y - b.x * b.x - b.y * b.y || a.y - b.y || a.x - b.x);
}

/** Null: no ground near its place can take it. */
export function villageSite(plan: VillagePlan, ground: VillageGround, taken: VillageTaken): VillageSite | null {
  const shape = tilesAt(plan, 0, 0);
  if (!shape.length) return null;
  const flat = [...plotOf(shape).values()];
  const bare: GradeLand = gradeLandOf({ paths: {}, placed: [] }, ground);
  const houses = shape.filter((t) => t.solid === "house");
  let best: { off: Point; level: number; spread: number; moved: number; earth: Record<string, number> } | null = null;
  for (const off of offsets()) {
    const cx = plan.at.x + off.x, cy = plan.at.y + off.y;
    if (houses.some((t) => taken.paths.has(key(cx + t.x, cy + t.y)))) continue;
    const levels: number[] = [];
    let low = Infinity, high = -Infinity;
    for (const c of flat) {
      const x = cx + c.x, y = cy + c.y;
      if (taken.solid.has(key(x, y)) || ground.water(x, y)) break;
      const v = ground.level(x, y);
      levels.push(v), low = Math.min(low, v), high = Math.max(high, v);
      if (high - low > ROUGHEST) break;
    }
    if (levels.length < flat.length) continue;
    const spread = high - low;
    if (best && spread > best.spread) continue;
    const level = [...levels].sort((a, b) => a - b)[levels.length >> 1], moved = levels.reduce((n, v) => n + Math.abs(v - level), 0);
    if (best && spread === best.spread && moved >= best.moved) continue;
    const own = flat.map((c) => ({ x: cx + c.x, y: cy + c.y }));
    const earth: Record<string, number> = {};
    own.forEach((c, i) => levels[i] !== level && (earth[key(c.x, c.y)] = level));
    const eased = shoulders(own.map((c) => ({ ...c, lo: level, hi: level })), new Set(own.map((c) => key(c.x, c.y))), bare, MAX_CUT);
    if (eased.some((c) => taken.solid.has(key(c.x, c.y)))) continue;
    for (const c of eased) earth[key(c.x, c.y)] = c.to;
    best = { off, level, spread, moved, earth };
    if (spread <= FLAT_ENOUGH) break;
  }
  if (!best) return null;
  const at = { x: plan.at.x + best.off.x, y: plan.at.y + best.off.y }, tiles = tilesAt(plan, at.x, at.y);
  const own = tiles.filter((t) => plan.parts[t.part].spec.role === "trade"), walls = own.filter((t) => t.solid === "house"), front = walls.length ? walls : own;
  const mean = (v: number[]) => Math.round(v.reduce((a, b) => a + b, 0) / v.length);
  // a fence with walls (outposts) is never opened; the old villages give up theirs rather than shut the trade
  if (!tiles.some((t) => t.walls) && !reachable(tiles, front)) { for (const t of tiles) if (t.solid === "fence") t.solid = null; }
  const coats: Record<string, number> = {};
  if (tiles.some((t) => t.walls)) {
    for (const [x, y, coat] of groundAround(plan.id, plan.parts[0].spec.seed, tiles.map((t) => [t.x - at.x, t.y - at.y] as const))) {
      const k = key(at.x + x, at.y + y);
      if (!ground.water(at.x + x, at.y + y) && !taken.solid.has(k)) coats[k] = coat;
    }
  }
  return {
    coats, id: plan.id, name: plan.name, at, level: best.level, tiles, plot: [...plotOf(tiles).keys()], earth: best.earth,
    trade: { x: mean(front.map((t) => t.x)), y: mean(front.map((t) => t.y)) }, tradeTiles: own.map((t) => key(t.x, t.y)),
  };
}

/** Can one walk from outside the village to a side of one of `goal`? */
export function reachable(tiles: SiteTile[], goal: SiteTile[]): boolean {
  const solid = new Set(tiles.filter((t) => t.solid === "house" || (t.solid && !t.walls)).map((t) => key(t.x, t.y)));
  const walls = new Map(tiles.filter((t) => t.walls).map((t) => [key(t.x, t.y), t.walls!]));
  /** A fence between a tile and its neighbour on side `i`. */
  const fenced = (x: number, y: number, i: number) => !!((walls.get(key(x, y)) ?? 0) & (1 << i)) || !!((walls.get(key(x + SIDES[i][0], y + SIDES[i][1])) ?? 0) & (1 << (i + 2) % 4));
  const wanted = new Set(goal.flatMap((t) => SIDES.flatMap(([dx, dy], i) => fenced(t.x, t.y, i) ? [] : [key(t.x + dx, t.y + dy)])).filter((k) => !solid.has(k)));
  const xs = tiles.map((t) => t.x), ys = tiles.map((t) => t.y);
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
  const seen = new Set([key(x0, y0)]), todo = [{ x: x0, y: y0 }];
  for (let c = todo.pop(); c; c = todo.pop()) {
    if (wanted.has(key(c.x, c.y))) return true;
    for (const [i, [dx, dy]] of SIDES.entries()) {
      const x = c.x + dx, y = c.y + dy, k = key(x, y);
      if (x < x0 || x > x1 || y < y0 || y > y1 || seen.has(k) || solid.has(k) || fenced(c.x, c.y, i)) continue;
      seen.add(k);
      todo.push({ x, y });
    }
  }
  return false;
}
