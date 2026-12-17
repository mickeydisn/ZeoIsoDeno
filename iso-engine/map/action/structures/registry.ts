/**
 * The structures (crater, oasis, maze…): each one is a function that returns
 * the tile actions to draw it at (x, y). Adding a structure = write its
 * `actionDrawX` file, then add one `defineStructure` line below.
 *
 *   drawStructure("oasis", x, y, { radius: 30 })  ->  list of actions
 *   tilesActions.doActions(list)                  ->  draws it
 */
import type { BaseTileActionConfig } from "../utils/types.ts";
import { actionDrawAncientCrater, type AncientCraterParams } from "./ancientCrater.structure.ts";
import { actionDrawArcticPeak, type ArcticPeakParams } from "./arcticPeak.structure.ts";
import { actionDrawBuriedRuins, type BuriedRuinsParams } from "./buriedRuins.structure.ts";
import { actionDrawCrevasse, type CrevasseParams } from "./crevasse.structure.ts";
import { actionDrawDrownedTemple } from "./drownedTemple.structure.ts";
import { actionDrawMaze, type MazeParams } from "./maze.structure.ts";
import { actionDrawMineEntrance, type MineEntranceParams } from "./mineEntrance.structure.ts";
import { actionDrawOasis, type OasisParams } from "./oasis.structure.ts";
import { actionDrawSpawn } from "./spawn.structure.ts";
import { actionDrawVolcanicCrater } from "./volcanicCrater.structure.ts";

export type Structure<K extends string = string, P = Record<string, unknown>> = {
  readonly key: K;
  draw(x: number, y: number, params?: P): BaseTileActionConfig[];
};

/** A structure by key: `draw(x, y, params)` gives the actions that draw it. */
export function defineStructure<K extends string, P = Record<string, never>>(
  key: K,
  draw: (x: number, y: number, params?: P) => BaseTileActionConfig[],
): Structure<K, P> {
  return { key, draw };
}

type BaseLvl = { baseLvl?: number };

export const STRUCTURE_REGISTRY = [
  defineStructure("ancient_crater", (x, y, p?: AncientCraterParams) => actionDrawAncientCrater(x, y, p)),
  defineStructure("arctic_peak", (x, y, p?: ArcticPeakParams) => actionDrawArcticPeak(x, y, p)),
  defineStructure("buried_ruins", (x, y, p?: BuriedRuinsParams) => actionDrawBuriedRuins(x, y, p)),
  // crevasse without a target runs 10 tiles east
  defineStructure("crevasse", (x, y, p?: CrevasseParams) => actionDrawCrevasse(x, y, p ?? { tx: x + 10, ty: y })),
  defineStructure("drowned_temple", (x, y, p?: BaseLvl) => actionDrawDrownedTemple(x, y, p?.baseLvl)),
  defineStructure("maze", (x, y, p?: MazeParams) => actionDrawMaze(x, y, p)),
  defineStructure("mine_entrance", (x, y, p?: MineEntranceParams) => actionDrawMineEntrance(x, y, p)),
  defineStructure("oasis", (x, y, p?: OasisParams) => actionDrawOasis(x, y, p)),
  defineStructure("spawn", (x, y) => actionDrawSpawn(x, y)),
  defineStructure("volcanic_crater", (x, y, p?: BaseLvl) => actionDrawVolcanicCrater(x, y, p?.baseLvl)),
] as const;

export type StructureKey = typeof STRUCTURE_REGISTRY[number]["key"];

/** The actions that draw structure `key` at (x, y). Throws on an unknown key. */
export function drawStructure(key: StructureKey, x: number, y: number, params?: Record<string, unknown>): BaseTileActionConfig[] {
  const s = STRUCTURE_REGISTRY.find((r) => r.key === key) as Structure | undefined;
  if (!s) throw new Error(`unknown structure "${key}"`);
  return s.draw(x, y, params);
}
