/**
 * Which quarter the city wants next, and what it takes from the ground: the patches and the deposits. Pure.
 */
import { GROW_GAP } from "../../growing/land.ts";
import { BOXES, HAMLET } from "../../mayor/place/landConfig.ts";
import { type Need, Patches } from "../../streets/patches.ts";
import { box, landAt } from "../../streets/plots.ts";
import type { PatchPlan } from "../../streets/roads.ts";
import { far, type Tile } from "../../streets/tiles.ts";
import { TUNE } from "../tune.ts";
import type { PlanAsk } from "./ground.ts";
import { edged, familyOf, isMine, START } from "./town.ts";

/** The patches known, with what the quarters that stand take already. */
export function patchesOf(ask: PlanAsk, water: (x: number, y: number) => boolean, reach: number): PatchPlan | undefined {
  if (!ask.needs.length) return undefined;
  const takers = (n: Need): Tile[] => ask.quarters.filter((q) => q.build === n.quarter).map((q) => {
    const b = landAt(START, q, q.side ?? 0);
    return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
  });
  const patches = new Patches({ needs: ask.needs, centre: ask.hall[0], reach, known: () => true, view: { water, of: (item) => ask.found[ask.needs.find((n) => n.item === item)!.key] ?? [] } });
  const sources = new Set(ask.needs.filter((n) => isMine(n.quarter) ? !minesLeft(ask, n).length : takers(n).some((q) => patches.around({ ...n, radius: n.radius + 4 }, q).length >= n.n)).map((n) => n.key));
  const picks = { land: edged(BOXES.grow_harvest1), start: START, climb: GROW_GAP };
  const mines = { land: edged(BOXES.grow_mine2), start: START, climb: GROW_GAP, near: TUNE.playerPlace.digs };
  return { patches, age: ask.age, sources, sizes: { picks, mines, hamlet: { land: HAMLET, start: START, climb: GROW_GAP }, post: () => ({ w: 3, h: 3 }) } };
}

export const near = (a: Tile, b: Tile, reach: number): boolean => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= reach;

/** The tiles of deposit known for this need, when no quarter of mines that stands has any in reach; else none. */
export function minesLeft(ask: PlanAsk, need: Need): Tile[] {
  const list = (ask.found[need.key] ?? []).filter((t) => t.pieces !== undefined && (!need.vein || t.label.startsWith(need.vein)));
  return list.length < need.n || ask.quarters.some((q) => isMine(q.build) && list.some((t) => near(t, q, TUNE.playerPlace.reached))) ? [] : list;
}
/** What the present ages dig and the city does not yet, near enough for a mayor who works alone. */
export const toDig = (ask: PlanAsk): { need: Need; tiles: Tile[] }[] => ask.needs.filter((n) => isMine(n.quarter) && n.age <= ask.age && ask.builds.some((b) => b.build === n.quarter)).flatMap((need) => {
  const tiles = minesLeft(ask, need).filter((t) => far(t, ask.hall[0]) <= TUNE.playerPlace.far);
  return tiles.length >= need.n ? [{ need, tiles }] : [];
});

/** The families the city lacks most, the first one first, each with its newest build. */
export function wanted(ask: PlanAsk): string[] {
  const n = new Map<string, number>();
  for (const q of ask.quarters) n.set(familyOf(q.build), (n.get(familyOf(q.build)) ?? 0) + 1);
  const list = Object.entries(TUNE.playerShares).flatMap(([family, share], i) => {
    if (family === "store" && ask.stocked || family === "mine" && !toDig(ask).length) return [];
    const [best] = ask.builds.filter((b) => familyOf(b.build) === family).sort((a, b) => b.age - a.age);
    return best ? [{ build: best.build, value: (n.get(family) ?? 0) / share + (i ? 0.01 * i : 0) }] : [];
  }).sort((a, b) => a.value - b.value);
  // no row of the same quarter because it is the only one with a place
  return list.filter((w) => w.value <= list[0].value + TUNE.playerPlace.familyAhead).map((w) => w.build);
}

