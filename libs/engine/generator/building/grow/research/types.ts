/** The shapes a run of research.ts works with, and its settings. Pure. */
import type { GrowAsk, GrowCell } from "../../../../game/growing/types.ts";
import type { BodyDoor, BodyTile, Core, Plan, Shape } from "./standing/bodies.ts";
import type { Spot } from "./researchTiles.ts";

/** What is asked of the layout; `heart`: see `researchGrow`. */
export type Ask = GrowAsk & { heart?: [x: number, y: number] };
/** One thing that stands: its tile 0 and how it is turned; the cell of its middle for a hall. */
export interface Stamp {
  kind: string;
  x: number;
  y: number;
  turn: number;
  look: string;
  /** Its level, from that of the start tile. */
  up: number;
  /** A unit of a house: its own tiles, not the rectangle of its kind, and its cells of the centre line. */
  cells?: Spot[];
  line?: Cell[];
}
/** A cell of a centre line: `pass` of a way through, `head` one of the rows of a head (its line goes from the house to its front). */
export interface Cell {
  k: string;
  pass?: true;
  head?: true;
  /** The joint a tower is. A tower without one is the joint its wing makes in the house it goes on. */
  tower?: true;
}
/** One house that stands: the cells of its centre line, its tiles, whose they are. */
export interface House {
  cells: Set<string>;
  tiles: Set<string>;
  /** Its cells under a head: nothing goes on from them. */
  heads: Set<string>;
  units: Stamp[];
  roof: string;
  up: number;
  shape: Shape;
  plan: Plan;
}
/** A tile before a door of a house; `slim`: of a house two tiles wide. */
export type HouseDoor = BodyDoor & { slim?: true };
/** The houses of some units, halls and slim ones side by side (`shapeOf`, standing.ts). */
export interface Shaped {
  own: Stamp[];
  line: Map<string, Core>;
  tiles: Map<string, BodyTile>;
  doors: HouseDoor[];
  through: string[];
  groups: Set<number>[];
}
/** A place for a unit, the cheaper the better. */
export interface Found {
  s: Stamp;
  cost: number;
  /** A head whose front the camera sees. */
  shown?: boolean;
}
/** What a way is laid to: its doors, the age of its paving; `far`: however far. */
export interface Goal {
  doors: string[];
  age: number;
  far?: boolean;
}
/** A tile laid for one of the units asked for. */
export interface Step {
  cell: GrowCell;
  unit: number;
}

export const LANE_U = -1;
/** How far from the gate the start begins: the walk round it takes the line before. */
export const START_V = 3;
/** The first house stands this far from the middle of a small start: nearer, it has no room to turn. */
export const OUT = 3;
/** The places tried for one unit, at most. */
export const TRIES = 400;
/** Steps to a door past which no way is laid: a row is reached by its nearest doors, the others open on the grass. */
export const FAR = 6;
/** The pull of the flag, for each tile nearer to it: a little more than what a tile away from the court costs. */
export const PULL = 0.9;
/** Tiles past what stands where a place is looked for. */
export const NEAR = 10;
/** Tiles about a heart where a place is looked for. */
export const HEART = 15;
/** What a place costs on the ground a house may still go on to. */
export const CROWD = 5;
/** Before the gate, the tiles kept free of buildings, along the front. */
export const AVENUE = [-2, 1];
/** What a head gains by turning its front to the camera; what one more house costs a head. */
export const FRONT = 9, NEW = 8;
/** The shapes the slim houses aim at, one house after the other. */
export const SLIM_PLANS = ["L", "U", "I", "U", "L", "I"] as const;
export const BENDS: Readonly<Record<string, number>> = { I: 0, L: 1, U: 2 };
/** Rows of the hall laid before a head, to find it a better place. */
export const MORE = [0, 1, 2, 3];
/** Cells of line past its joint of the wings a tower grows, the shortest first. */
export const WINGS = [2, 3];
/** What a joint the house already has is worth to a tower, and a side to an end that makes a T of it; what hides it costs, for each wing toward the camera, each tile of what stands before it and each tower on its line of sight; what each tile it lays costs. */
export const HAS = 12, SIDE = 9, HIDDEN = 3, BEFORE = 1.2, HIDES = 5, LAID = 0.4;
/** What it costs a tower to begin a house, for each house that stands. */
export const ALONE = 20;
/** The cost of what cannot be. */
export const NONE = 1e9;
/** The longest way laid toward the flag, and how near it must come to be worth laying. */
export const SPUR = 10, NEARER = 3;
