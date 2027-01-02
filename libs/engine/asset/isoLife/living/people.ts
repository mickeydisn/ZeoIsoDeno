/**
 * The people's trades and the cell of their sheets. The player and the citizens are drawn by the voxel cast
 * (libs/3d/character/isoCast.ts). Pure.
 */
import type { Cell } from "../sheet.ts";

/** The trades of game/people/trades.ts, which this module may not import (a test compares them). */
export const TRADES = ["miner", "carrier", "builder", "farmer", "cook", "smith", "scholar", "fisher", "none"] as const;
export type Trade = typeof TRADES[number];

export const PERSON_CELL: Cell = { w: 144, h: 176 };
