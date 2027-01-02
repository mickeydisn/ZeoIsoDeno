/**
 * The plots along the streets: the land a quarter keeps for all it may grow, its door to the street. A plot never lies
 * on a street, planned ones included, nor on the land of another, and all of it is dry ground its quarter can level. Pure.
 */
import { CLIMB, CUT } from "../quarters/heights.ts";
import { keyOf, type StreetGround, type Tile } from "./tiles.ts";
import { NESW } from "../../core/sides.ts";

/** A rectangle of tiles, ends included. */
export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
export const box = (x0: number, x1: number, y0: number, y1: number): Box => ({ x0, x1, y0, y1 });
export const within = (b: Box, x: number, y: number): boolean => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
export const cross = (a: Box, b: Box): boolean => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

/** N, E, S, W: the side of the door (`GrowState.gate`). */
const SIDES = NESW;
/** Tiles from the start of a quarter to the street, at least: the generator looks for a street this near. */
const FRONT = 3;
/** A plot beside a slanted street stands back from it, this far at most, with a lane of its own to the door. */
const BACK = 10, BACK_COST = 0.8;

/** `size` is measured from the start tile with the door to the north: the same land at `at`, the door on another side. */
export function landAt(size: Box, at: Tile, side = 0): Box {
  if (side % 4 === 0) return box(at.x + size.x0, at.x + size.x1, at.y + size.y0, at.y + size.y1);
  // the two sides of a quarter are much the same, and which one is larger changes when it turns
  const half = Math.ceil((size.x1 - size.x0) / 2), [fx, fy] = SIDES[side % 4];
  const across = fx ? [at.y - half, at.y + half] : [at.x - half, at.x + half];
  const deep = [-size.y0, -size.y1].map((v) => fx ? at.x + v * fx : at.y + v * fy).sort((a, b) => a - b);
  return fx ? box(deep[0], deep[1], across[0], across[1]) : box(across[0], across[1], deep[0], deep[1]);
}

export interface Plot extends Tile {
  side: number;
  land: Box;
  /** The lane from the street to the door, two wide; empty when the street passes before it. */
  lane: Tile[];
}

export interface PlotAsk {
  size: Box;
  /** The tiles of street a door may open on. */
  along: Iterable<Tile>;
  /** Is there a street here, or the ground kept for one? */
  street(x: number, y: number): boolean;
  /** The land the others keep. */
  kept: readonly Box[];
  ground: StreetGround;
  /** The smaller, the better the place (plan.ts `gravity`). */
  worth(t: Tile): number;
  /** Levels its quarter takes, up or down from its door: a quarter that follows the ground climbs, by default. */
  climb?: number;
}

/** The good plots, the best place first. */
export function* plotsAlong(ask: PlotAsk): Generator<Plot> {
  const { size, street, kept, ground } = ask, front = Math.max(FRONT, 1 - size.y0), seen = new Set<string>();
  const list: (Tile & { side: number; back: number; from: Tile; value: number })[] = [];
  for (const t of ask.along) {
    SIDES.forEach(([fx, fy], side) => {
      if (street(t.x - fx, t.y - fy) || ground.water?.(t.x, t.y)) return;
      for (let back = 0; back <= BACK; back += 2) {
        const x = t.x - fx * (front + back), y = t.y - fy * (front + back), k = keyOf(x, y) + side;
        if (seen.has(k)) continue;
        seen.add(k);
        const land = landAt(size, { x, y }, side);
        list.push({ x, y, side, back, from: t, value: ask.worth({ x: (land.x0 + land.x1) / 2, y: (land.y0 + land.y1) / 2 }) + BACK_COST * back });
      }
    });
  }
  for (const { x, y, side, back, from } of list.sort((a, b) => a.value - b.value || a.x - b.x || a.y - b.y)) {
    const land = landAt(size, { x, y }, side);
    if (kept.some((b) => cross(b, land)) || !ground.free(x, y)) continue;
    const lane = laneOf(from, side, back);
    if (lane.some((t) => !street(t.x, t.y) && (!ground.free(t.x, t.y) || kept.some((b) => within(b, t.x, t.y))))) continue;
    if (buildable(ask, land, ground.level(x, y))) yield { x, y, side, land, lane: lane.filter((t) => !street(t.x, t.y)) };
  }
}

/** Two tiles wide, from beside the street tile `from` away from the door's side. */
function laneOf(from: Tile, side: number, long: number): Tile[] {
  const [fx, fy] = SIDES[side], out: Tile[] = [];
  for (let d = 1; d <= long; d++) for (const u of [0, 1]) out.push({ x: from.x - fx * d + (fx ? 0 : u), y: from.y - fy * d + (fx ? u : 0) });
  return out;
}

/** Is all the land dry and free, off the streets, with no level its quarter could not take? */
function buildable({ street, ground, climb = CLIMB }: PlotAsk, land: Box, level: number): boolean {
  for (let x = land.x0; x <= land.x1; x++) for (let y = land.y0; y <= land.y1; y++) {
    const here = ground.level(x, y);
    if (!ground.free(x, y) || street(x, y) || Math.abs(here - level) > climb) return false;
    if (x > land.x0 && Math.abs(here - ground.level(x - 1, y)) > CUT || y > land.y0 && Math.abs(here - ground.level(x, y - 1)) > CUT) return false;
  }
  return true;
}
