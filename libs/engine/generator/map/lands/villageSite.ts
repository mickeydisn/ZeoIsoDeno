/**
 * Where the outpost of a neighbour village stands: the nearest good ground round its place, one flat level for all,
 * with eased edges. Worked out from the rules, the map and what the player had built there: nothing is saved. Pure.
 */
import { groundAround } from "../../../game/land/groundSets.ts";
import { gradeLandOf } from "../../../game/land/grade.ts";
import type { Point } from "../../../game/types.ts";
import type { LayoutTile } from "../../building/villageLayout.ts";
import { type GradeLand, MAX_CUT } from "../../../game/land/gradeTypes.ts";
import { shoulders } from "../../../game/land/gradeSolve.ts";

export interface VillagePlan {
  id: string;
  name: string;
  /** The village's place on the map. */
  at: Point;
  /** The draw of its outpost. */
  seed: number;
  /** Its tiles round its middle: the trading house first, the other houses, then the open tiles. */
  parts: LayoutTile[][];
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
const key = (x: number, y: number) => `${x},${y}`;

/** The tiles of the plan round (cx, cy). */
function tilesAt(plan: VillagePlan, cx: number, cy: number): SiteTile[] {
  return plan.parts.flatMap((layout, part) => layout.map((t) => ({ ...t, x: cx + t.x, y: cy + t.y, part })));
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
  const own = tiles.filter((t) => t.part === 0), walls = own.filter((t) => t.solid === "house"), front = walls.length ? walls : own;
  const mean = (v: number[]) => Math.round(v.reduce((a, b) => a + b, 0) / v.length);
  const coats: Record<string, number> = {};
  for (const [x, y, coat] of groundAround(plan.id, plan.seed, tiles.map((t) => [t.x - at.x, t.y - at.y] as const))) {
    const k = key(at.x + x, at.y + y);
    if (!ground.water(at.x + x, at.y + y) && !taken.solid.has(k)) coats[k] = coat;
  }
  return {
    coats, id: plan.id, name: plan.name, at, level: best.level, tiles, plot: [...plotOf(tiles).keys()], earth: best.earth,
    trade: { x: mean(front.map((t) => t.x)), y: mean(front.map((t) => t.y)) }, tradeTiles: own.map((t) => key(t.x, t.y)),
  };
}
