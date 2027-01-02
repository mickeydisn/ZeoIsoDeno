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
import type { OutpostPlace } from "../../../game/trade/types.ts";
import type { OutpostSize } from "../../../game/types/world.ts";

export interface VillagePlan {
  id: string;
  name: string;
  /** The village's place on the map. */
  at: Point;
  /** The draw of its outpost. */
  seed: number;
  /** Its tiles round its middle: the trading house first, the other houses, then the open tiles. */
  parts?: LayoutTile[][];
  /** In place of `parts`, the same at the sizes 1, 2, 3: the ground is chosen for the largest that fits. */
  sizes?: LayoutTile[][][];
  /** The size it has grown to (absent: 1). */
  size?: OutpostSize;
  /** Where it stands already: kept whatever was built since. */
  fixed?: Point;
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
  /** The size drawn, and the largest its ground can take. */
  size: OutpostSize;
  most: OutpostSize;
  /** What the rules know of it. */
  place: OutpostPlace;
  /** The tiles of the flat ground: those of the largest size and `GREEN` round them. */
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
  /** Tiles no village may move: buildings, towns, other villages. */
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

/** The tiles of these parts round (cx, cy). */
function tilesAt(parts: LayoutTile[][], cx: number, cy: number): SiteTile[] {
  return parts.flatMap((layout, part) => layout.map((t) => ({ ...t, x: cx + t.x, y: cy + t.y, part })));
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

interface Spot {
  off: Point;
  level: number;
  spread: number;
  moved: number;
  earth: Record<string, number>;
}

/**
 * The ground for these tiles at `off` from the place; null: it cannot take them, or not better than `best`.
 * `solid` null: it stands there already, and nothing is asked about what is built.
 */
function spotAt(plan: VillagePlan, flat: Point[], ground: VillageGround, solid: Set<string> | null, off: Point, best: Spot | null): Spot | null {
  const cx = plan.at.x + off.x, cy = plan.at.y + off.y;
  const levels: number[] = [];
  let low = Infinity, high = -Infinity;
  for (const c of flat) {
    const x = cx + c.x, y = cy + c.y;
    if (solid && (solid.has(key(x, y)) || ground.water(x, y))) return null;
    const v = ground.level(x, y);
    levels.push(v), low = Math.min(low, v), high = Math.max(high, v);
    if (solid && high - low > ROUGHEST) return null;
  }
  const spread = high - low;
  if (best && spread > best.spread) return null;
  const level = [...levels].sort((a, b) => a - b)[levels.length >> 1], moved = levels.reduce((n, v) => n + Math.abs(v - level), 0);
  if (best && spread === best.spread && moved >= best.moved) return null;
  const own = flat.map((c) => ({ x: cx + c.x, y: cy + c.y }));
  const earth: Record<string, number> = {};
  own.forEach((c, i) => levels[i] !== level && (earth[key(c.x, c.y)] = level));
  const bare: GradeLand = gradeLandOf({ paths: {}, placed: [] }, ground);
  const eased = shoulders(own.map((c) => ({ ...c, lo: level, hi: level })), new Set(own.map((c) => key(c.x, c.y))), bare, MAX_CUT);
  if (solid && eased.some((c) => solid.has(key(c.x, c.y)))) return null;
  for (const c of eased) earth[key(c.x, c.y)] = c.to;
  return { off, level, spread, moved, earth };
}

/** The best ground near its place for these sizes; no path runs where a house will stand. Yields after each spot. */
function* search(plan: VillagePlan, sizes: LayoutTile[][][], ground: VillageGround, taken: VillageTaken): Generator<void, Spot | null> {
  const shapes = sizes.flatMap((parts) => tilesAt(parts, 0, 0));
  const flat = [...plotOf(shapes).values()], houses = shapes.filter((t) => t.solid === "house");
  let best: Spot | null = null;
  for (const off of offsets()) {
    if (houses.some((t) => taken.paths.has(key(plan.at.x + off.x + t.x, plan.at.y + off.y + t.y)))) continue;
    best = spotAt(plan, flat, ground, taken.solid, off, best) ?? best;
    if (best && best.spread <= FLAT_ENOUGH) break;
    yield;
  }
  return best;
}

/** Null: no ground near its place can take even the small size. */
export function villageSite(plan: VillagePlan, ground: VillageGround, taken: VillageTaken): VillageSite | null {
  const steps = villageSiting(plan, ground, taken);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/** `villageSite` in small steps, for a page that draws meanwhile. */
export function* villageSiting(plan: VillagePlan, ground: VillageGround, taken: VillageTaken): Generator<void, VillageSite | null> {
  const sizes = plan.sizes ?? [plan.parts ?? []];
  if (!sizes[0]?.some((p) => p.length)) return null;
  const upTo = (n: number) => sizes.slice(0, n).flatMap((parts) => tilesAt(parts, 0, 0));
  let most = sizes.length, best: Spot | null = null;
  if (plan.fixed) {
    const off = { x: plan.fixed.x - plan.at.x, y: plan.fixed.y - plan.at.y };
    const flat = (n: number) => [...plotOf(upTo(n)).values()];
    while (most > 1 && !spotAt(plan, flat(most), ground, taken.solid, off, null)) {
      most--;
      yield;
    }
    best = spotAt(plan, flat(most), ground, null, off, null);
  } else {
    while (most > 0 && !(best = yield* search(plan, sizes.slice(0, most), ground, taken))) most--;
  }
  if (!best) return null;
  const size = Math.min(plan.size ?? 1, most);
  const at = { x: plan.at.x + best.off.x, y: plan.at.y + best.off.y }, tiles = tilesAt(sizes[size - 1], at.x, at.y);
  const own = tiles.filter((t) => t.part === 0);
  // the door is that of the small size: it stays when the house is built longer
  const small = tilesAt(sizes[0], at.x, at.y).filter((t) => t.part === 0), walls = small.filter((t) => t.solid === "house"), front = walls.length ? walls : small;
  const mean = (v: number[]) => Math.round(v.reduce((a, b) => a + b, 0) / v.length);
  const trade = { x: mean(front.map((t) => t.x)), y: mean(front.map((t) => t.y)) };
  const all = upTo(most).map((t) => ({ ...t, x: at.x + t.x, y: at.y + t.y }));
  const plot = [...plotOf(all).keys()];
  const solid = new Set(all.filter((t) => t.solid).map((t) => key(t.x, t.y)));
  const coats: Record<string, number> = {};
  for (const [x, y, coat] of groundAround(plan.id, plan.seed, tiles.map((t) => [t.x - at.x, t.y - at.y] as const))) {
    const k = key(at.x + x, at.y + y);
    if (!ground.water(at.x + x, at.y + y) && !taken.solid.has(k)) coats[k] = coat;
  }
  return {
    coats, id: plan.id, name: plan.name, at, level: best.level, tiles, plot, earth: best.earth, trade, tradeTiles: own.map((t) => key(t.x, t.y)),
    size: size as OutpostSize, most: most as OutpostSize, place: { at, door: trade, most: most as OutpostSize, plot: new Set(plot), solid },
  };
}
