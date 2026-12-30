/**
 * The relief under buildings and towns (game version 2, beside grade.ts). A building stands on one level, the one
 * that moves the least ground; the land around is eased by steps of one level; where it cannot be (another building,
 * a path), a low wall, else the place is refused. A town gets flat plots and terraces one level apart. Pure.
 */
import { shoulders } from "./gradeSolve.ts";
import { tileKey } from "../roads/graph.ts";
import type { PlanThing, TownPlan } from "../towns/townPlan.ts";
import type { Point } from "../types.ts";
import { type Change, type GradeLand, MAX_CUT, type Refused, type Way } from "./gradeTypes.ts";

/** A wall between a plot and what cannot be moved holds this many levels at most. */
export const MAX_WALL = 3;
/** Tiles eased round a plot: further, a hut on a hillside would raise a whole pyramid of terraces. */
export const EASE_REACH = 2;

/** The levels allowed between the lowest and the highest tile of a footprint, by its long side. */
export const allowedGap = (side: number): number => side <= 2 ? 2 : side <= 4 ? 3 : 4;

export interface Wall extends Point {
  /** The tile is the upper one; the wall is on this side, facing the drop. */
  side: Way;
  height: number;
}

export interface Plot {
  /** The level of every tile of the footprint. */
  level: number;
  change: Change[];
  walls: Wall[];
  refused?: Refused;
  /** The difference found and the one allowed (for the words of a refusal). */
  gap: number;
  allowed: number;
}

/** The side of the front at turn 0 to 3 (as townLaying.ts): south, west, north, east. */
const FRONTS = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const SIDES: [Way, number, number][] = [["NE", 1, 0], ["NW", 0, 1], ["SW", -1, 0], ["SE", 0, -1]];

const fixed = (land: GradeLand, x: number, y: number): boolean => land.built(x, y) || !!land.line(x, y);

/**
 * The plot of a building on `cells`, its front to the side of turn `r`. Water under it is refused by the ground itself, but for
 * the great viaduct: its tiles on the river stay as they are, the others are graded.
 */
export function gradePlot(all: Point[], land: GradeLand, opts: { r?: number } = {}): Plot {
  const own = new Set(all.map((c) => tileKey(c.x, c.y))), banks = all.filter((c) => !land.water(c.x, c.y)), cells = banks.length ? banks : all;
  const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y);
  const allowed = allowedGap(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 1);
  const levels = cells.map((c) => land.level(c.x, c.y)), low = Math.min(...levels), high = Math.max(...levels), gap = high - low;
  const no = (refused: Refused): Plot => ({ level: low, change: [], walls: [], refused, gap, allowed });
  if (cells.some((c) => fixed(land, c.x, c.y))) return no("grade_fixed");
  if (gap > allowed) return no("grade_gap");
  // the tiles around that cannot move bound the level: a wall at most, one step only before the front
  const [fx, fy] = FRONTS[(((opts.r ?? 0) % 4) + 4) % 4];
  let min = -Infinity, max = Infinity;
  for (const c of cells) {
    for (const [, dx, dy] of SIDES) {
      const x = c.x + dx, y = c.y + dy;
      if (own.has(tileKey(x, y)) || !fixed(land, x, y) || land.water(x, y)) continue;
      const by = dx === fx && dy === fy ? 1 : MAX_WALL, v = land.level(x, y);
      min = Math.max(min, v - by), max = Math.min(max, v + by);
    }
  }
  let level = NaN, best = Infinity;
  for (let l = low - MAX_WALL; l <= high + MAX_WALL; l++) {
    if (l < min || l > max) continue;
    const moved = levels.reduce((n, v) => n + Math.abs(v - l), 0);
    if (moved < best) best = moved, level = l;
  }
  if (Number.isNaN(level)) return no("grade_edge");
  const change: Change[] = [];
  cells.forEach((c, i) => {
    if (levels[i] !== level) change.push({ x: c.x, y: c.y, from: levels[i], to: level });
  });
  // eased from the whole plot: a plot that does not move may still stand above or below its surroundings
  const moved = cells.map((c) => ({ x: c.x, y: c.y, lo: level, hi: level }));
  change.push(...shoulders(moved, new Set(own), land, EASE_REACH));
  const to = new Map(change.map((c) => [tileKey(c.x, c.y), c.to]));
  const after = (x: number, y: number) => own.has(tileKey(x, y)) ? level : to.get(tileKey(x, y)) ?? land.level(x, y);
  // the walls: a drop of two levels or more between graded ground and what stays
  const walls: Wall[] = [], seen = new Set<string>();
  for (const c of [...cells, ...change]) {
    for (const [side, dx, dy] of SIDES) {
      const x = c.x + dx, y = c.y + dy, here = after(c.x, c.y), there = after(x, y), height = Math.abs(here - there);
      if (height < 2 || land.water(x, y) || land.water(c.x, c.y)) continue;
      // a shoulder that would stand too high over a building or a line, where it did not: the place is refused
      if (height > MAX_WALL && (fixed(land, x, y) || own.has(tileKey(c.x, c.y))) && height > Math.abs(land.level(c.x, c.y) - land.level(x, y))) return no("grade_edge");
      const wall = here > there ? { x: c.x, y: c.y, side, height } : { x, y, side: SIDES[(SIDES.findIndex((s) => s[0] === side) + 2) % 4][0], height };
      const k = `${wall.x},${wall.y},${wall.side}`;
      if (!seen.has(k)) seen.add(k), walls.push(wall);
    }
  }
  return { level, change, walls, gap, allowed };
}

export interface TownGrade {
  /** The things of the plan that have a flat plot, with its level. */
  plots: { thing: PlanThing; level: number }[];
  /** Those the site is too steep for. */
  dropped: PlanThing[];
  change: Change[];
  refused?: Refused;
}

const tilesOf = (t: PlanThing): Point[] => Array.from({ length: t.w * t.h }, (_, i) => ({ x: t.x + i % t.w, y: t.y + Math.floor(i / t.w) }));
const apart = (a: PlanThing, b: PlanThing): number => Math.max(0, a.x - (b.x + b.w - 1), b.x - (a.x + a.w - 1)) + Math.max(0, a.y - (b.y + b.h - 1), b.y - (a.y + a.h - 1));

/**
 * The terraces of a town: a flat plot under each thing of its plan, and streets that never step more than one
 * level (a tile takes the level of the land, held within one level a tile of every plot). The same plan on the
 * same land gives the same town. A site where a quarter of the plots cannot stand is refused.
 */
export function gradeTown(plan: Pick<TownPlan, "things" | "paving">, land: GradeLand): TownGrade {
  const plots: TownGrade["plots"] = [], dropped: PlanThing[] = [];
  for (const thing of plan.things) {
    const cells = tilesOf(thing), levels = cells.map((c) => land.level(c.x, c.y));
    const allowed = allowedGap(Math.max(thing.w, thing.h));
    let min = -Infinity, max = Infinity;
    // one level apart for two plots that touch, two for two plots a tile away, and so on; the same when they overlap
    for (const p of plots) min = Math.max(min, p.level - apart(thing, p.thing)), max = Math.min(max, p.level + apart(thing, p.thing));
    const middle = [...levels].sort((a, b) => a - b)[levels.length >> 1], level = Math.max(min, Math.min(max, middle));
    if (min > max || cells.some((c) => fixed(land, c.x, c.y) || land.water(c.x, c.y)) || Math.max(...levels) - Math.min(...levels) > allowed || levels.some((v) => Math.abs(v - level) > allowed)) dropped.push(thing);
    else plots.push({ thing, level });
  }
  if (dropped.length * 4 > plan.things.length || (plan.things.length && dropped.includes(plan.things[0]))) return { plots: [], dropped: plan.things, change: [], refused: "grade_town" };
  const flat = new Map(plots.flatMap((p) => tilesOf(p.thing).map((c) => [tileKey(c.x, c.y), p.level] as const)));
  const free = (x: number, y: number) => !fixed(land, x, y) && !land.water(x, y);
  // the streets: within reach of every plot, then lowered until no step is higher than one level
  const street = new Map<string, number>(), at: Point[] = [];
  for (const k of Object.keys(plan.paving)) {
    const [x, y] = k.split(",").map(Number);
    if (flat.has(k) || !free(x, y)) continue;
    let v = land.level(x, y);
    for (const p of plots) {
      const far = Math.max(0, p.thing.x - x, x - (p.thing.x + p.thing.w - 1)) + Math.max(0, p.thing.y - y, y - (p.thing.y + p.thing.h - 1));
      v = Math.max(p.level - far, Math.min(p.level + far, v));
    }
    street.set(k, v);
    at.push({ x, y });
  }
  for (let again = true; again;) {
    again = false;
    for (const c of at) {
      const k = tileKey(c.x, c.y);
      for (const [, dx, dy] of SIDES) {
        const n = tileKey(c.x + dx, c.y + dy), other = street.get(n) ?? flat.get(n);
        if (other !== undefined && street.get(k)! > other + 1) street.set(k, other + 1), again = true;
      }
    }
  }
  // a street that would need too deep a cut: the site is too rough
  for (const [k, to] of street) {
    const [x, y] = k.split(",").map(Number);
    if (Math.abs(to - land.level(x, y)) > MAX_CUT) return { plots: [], dropped: plan.things, change: [], refused: "grade_town" };
  }
  const change: Change[] = [], moved: { x: number; y: number; lo: number; hi: number }[] = [];
  for (const [k, to] of [...flat, ...street]) {
    const [x, y] = k.split(",").map(Number), from = land.level(x, y);
    moved.push({ x, y, lo: to, hi: to });
    if (to !== from) change.push({ x, y, from, to });
  }
  change.push(...shoulders(moved, new Set([...flat.keys(), ...street.keys()]), land, EASE_REACH));
  return { plots, dropped, change };
}

/** The dig and fill of a plot or a town, for the preview (the same colours as the paths). */
export function plotEarth(g: { change: Change[] }): { dig: Point[]; fill: Point[] } {
  const at = ({ x, y }: Change) => ({ x, y });
  return { dig: g.change.filter((c) => c.to < c.from).map(at), fill: g.change.filter((c) => c.to > c.from).map(at) };
}
