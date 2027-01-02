/** The sizes and limits of the land the mayor lays out (land.ts). */

import { type Box, box } from "../../streets/plots.ts";
import type { BuildDef } from "../../types.ts";

/** The land a quarter takes from its start tile at its second size, measured with the generator on ten seeds (a street before its door, to the north). */
export const BOXES: Record<string, Box> = {
  grow_home1: box(-11, 10, -2, 14), grow_research1: box(-11, 11, -2, 11), grow_harvest1: box(-11, 11, -2, 11), grow_craft1: box(-9, 9, -2, 11), grow_store1: box(-7, 3, -2, 7),
  grow_home2: box(-14, 14, -2, 15), grow_craft2: box(-13, 14, -2, 15), grow_farm2: box(-14, 15, -2, 15), grow_store2: box(-6, 11, -3, 9), grow_research2: box(-13, 13, -2, 14),
  grow_mine2: box(-9, 9, -2, 13), grow_stone: box(-17, 3, -3, 11), grow_home3: box(-9, 10, -2, 17), grow_craft3: box(-13, 14, -2, 15), grow_research3: box(-10, 11, -2, 16),
  grow_home4: box(-11, 13, -2, 19), grow_store4: box(-13, 16, -8, 20), grow_research4: box(-10, 15, -2, 20), grow_craft4: box(-11, 13, -2, 19),
};

export const BIG = box(-12, 15, -2, 20);

/** An outpost needs beds for its miners only. */
export const HAMLET = box(-7, 7, -2, 11);

/** Farther than this from the fire it is an outpost, not the city. */
export const CITY = 88;

/** A patch with this many plants is rich: more of them count no more. */
export const RICH = 30;

/** A quarter of mines: it stands where its deposit is. */
export const digsOre = (def: BuildDef) => !!def.grows?.kinds.some((k) => k.near === "ore");

/** Tiles from a deposit without room to the next one. */
export const NEXT_SEAM = 16;

/** No street goes farther from the city; a deposit worth less than this has nothing left (`source`). */
export const STREETS = 260, SPENT = -300;

/** Deposits tried at one search. */
export const DEPOSITS = 3;

/** Quarters start at this distance of the fire at most. */
export const QUARTERS = 80;

/** From age 4 the city spreads: this many tiles more at each age, once nothing is left nearer. */
export const SPREAD = 24;

/** The same when the city is full, so many times at most. */
export const WIDEST = 3;

/** When the city is full: how much of a new quarter's box may lie on land another one keeps for its growth. */
export const SQUEEZE = 0.1;

/** What a tile between a quarter of mines and its deposit costs, in tiles to the city. */
export const CLOSER = 3;

/** Mines hoped for in one quarter; the places that hold fewer are compared, so many at most, these tiles apart. */
export const SEVERAL = 3, COMPARED = 4, APART = 3;

/** What a second deposit in reach of the same mines is worth, in tiles. */
export const TWICE = 15;

/** At one search of a place: the growths tried in vain, and the answers of the generator, at most. */
export const TRIALS = 5, ANSWERS = 120;

/** The same when all those were in vain: the search goes on rather than the city waits. */
export const ALL_TRIALS = 60, ALL_ANSWERS = 1500;

/** Growths tried with none better, a smaller place being good enough already: the search stops there. */
export const STALE = 20;

/** Put up even where their medium size is not sure: the city cannot wait for them. */
export const VITAL = ["home", "store", "farm", "harvest"];

/** What a lone building loses on the ground kept for a quarter, in tiles. */
export const KEPT = 300;

/** How much worse a plot along a street may be than a box of the town without one, in tiles. */
export const BY_STREET = 20;

/** A town quarter with more ground than this to the others is out of town: its street leads to a mine or a field. */
export const LINK = 8;
