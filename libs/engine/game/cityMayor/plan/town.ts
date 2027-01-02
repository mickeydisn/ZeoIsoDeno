/**
 * The lands of the quarters: their sort, the ground they keep, and how well one fits beside the others. Pure.
 */
import { BIG, BOXES } from "../../mayor/place/landConfig.ts";
import { type Box, box, landAt } from "../../streets/plots.ts";
import type { Tile } from "../../streets/tiles.ts";
import { TUNE } from "../tune.ts";
import type { PlanAsk } from "./ground.ts";

/** The ground the start of a quarter takes, its door to the north. */
export const START = box(-4, 2, -1, 6);
/** The least ground a quarter may have, when no plot of its full size is left. */
export const TIGHT = box(-9, 8, -1, 12);
/** What a quarter is likely to take of its full land: a compact city keeps no more for one, but what it has grown on. */
const LIKELY = box(-8, 8, -2, 12);
export const familyOf = (build: string): string => build.replace(/^grow_/, "").replace(/\d+$/, "");
/** Is it of the town itself? Pickers and mines stand by what they take. */
export const ofTown = (build: string): boolean => !["harvest", "mine"].includes(familyOf(build));
/** Tiles of free ground between two lands. */
export const gap = (a: Box, b: Box): number => Math.max(0, a.x0 - b.x1 - 1, b.x0 - a.x1 - 1, a.y0 - b.y1 - 1, b.y0 - a.y1 - 1);
/** A land as its neighbours may crowd it: a quarter rarely grows to the edge of what it keeps. */
export const crowded = ({ x0, x1, y0, y1 }: Box): Box => {
  const { lap } = TUNE.playerPlace;
  return box(x0 + lap, x1 - lap, y0 + lap, y1 - lap);
};
/**
 * How badly a land fits the town, in tiles of walk, less than nothing when it fits well: away from all, leaving strips too
 * narrow for another quarter, or across water; against its neighbours is good. `wet`: water nobody can cross.
 */
export function misfit(town: readonly Box[], land: Box, wet: (x: number, y: number) => boolean): number {
  const { touch, plot, apart, sidesMost, sideWorth, stripCost, wet: wetCost } = TUNE.playerPlace;
  let nearest = Infinity, sides = 0, lost = 0, dry = false;
  for (const t of town) {
    const g = gap(t, land), side = Math.max(Math.min(t.x1, land.x1) - Math.max(t.x0, land.x0), Math.min(t.y1, land.y1) - Math.max(t.y0, land.y0)) + 1;
    nearest = Math.min(nearest, g);
    if (side > 0 && g <= touch) sides += side;
    else if (side > 0 && g < plot) lost += side * (g - touch);
    dry ||= g < plot && !crosses(t, land, wet);
  }
  // none near: the closest one tells whether water lies between
  if (!dry && nearest >= plot) dry = !crosses(town.reduce((a, b) => gap(a, land) <= gap(b, land) ? a : b), land, wet);
  return apart * Math.max(0, nearest - touch) - Math.min(sidesMost, sides) / sideWorth + lost / stripCost + (dry ? 0 : wetCost);
}
/** Is there water on the straight line between the middles of two lands? */
function crosses(a: Box, b: Box, wet: (x: number, y: number) => boolean): boolean {
  const ax = (a.x0 + a.x1) / 2, ay = (a.y0 + a.y1) / 2, dx = (b.x0 + b.x1) / 2 - ax, dy = (b.y0 + b.y1) / 2 - ay, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
  for (let i = 1; i < n; i++) if (wet(Math.round(ax + dx * i / n), Math.round(ay + dy * i / n))) return true;
  return false;
}
const landOf = (q: Tile & { build: string; side?: number }): Box => landAt(BOXES[q.build] ?? BIG, q, q.side ?? 0);

/** The part of its full land a compact city plans a quarter on; a quarter of mines has its deposits all over it. */
export const likely = (build: string, size: Box): Box => isMine(build) ? size : box(Math.max(size.x0, LIKELY.x0), Math.min(size.x1, LIKELY.x1), Math.max(size.y0, LIKELY.y0), Math.min(size.y1, LIKELY.y1));
/** The land a compact city keeps for a quarter that stands: the likely one, and as it grows, some room about its tiles. */
export function livingLand(q: Tile & { build: string; side?: number; grown?: Box }): Box {
  const size = BOXES[q.build] ?? BIG, full = landAt(size, q, q.side ?? 0), core = landAt(likely(q.build, size), q, q.side ?? 0), g = q.grown, { room } = TUNE.playerPlace;
  if (!g) return core;
  return box(
    Math.max(full.x0, Math.min(core.x0, g.x0 - room)), Math.min(full.x1, Math.max(core.x1, g.x1 + room)),
    Math.max(full.y0, Math.min(core.y0, g.y0 - room)), Math.min(full.y1, Math.max(core.y1, g.y1 + room)),
  );
}

/** One tile more all round: a quarter does not grow against a street, its gate alone is joined. */
export const edged = ({ x0, x1, y0, y1 }: Box): Box => box(x0 - 1, x1 + 1, y0 - 1, y1 + 1);

/** The land the quarters that stand keep. */
export const landsOf = (ask: PlanAsk): Box[] => ask.quarters.map(landOf);

export const isMine = (build?: string): boolean => !!build && familyOf(build) === "mine";
