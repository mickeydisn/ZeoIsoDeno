/**
 * Growing buildings: types shared by the generator, the rules and the page. What was grown is kept for ever;
 * what closes it (walls, fences) is made again after each growth, and growth never starts from `closed`.
 */
import type { Seats } from "../types/life.ts";
import type { KindRule, QuarterFamily, QuarterLevel } from "../quarters/types.ts";
import type { Dweller, Stack } from "../types.ts";

/** The first unit opens a part that works as `build`; further units add to it. */
export interface GrowWork {
  build: string;
  radius?: number;
  /** A craft table: workers at this share of the player's speed. Absent: by hand only (tableWork.ts). */
  worked?: number;
  porters?: number;
}

/** `Placed.part`: this placed building is a part of the growing building `of`. It works by itself, and is drawn, moved and removed with it. */
export interface GrowPart {
  of: number;
  kind: string;
  n: number;
  /** What the further units add, in all (from the kind's `gives.work`, kept up to date). */
  radius?: number;
  /** Its carriers, for a part that brings its own (`gives.work.porters` × units). */
  porters?: number;
  /** Places the halls of the building lend it now (`gives.hands`): those it uses and those nobody has taken yet. */
  hands?: number;
}

/** One kind of growth offered by a build: a grow phase of its config, with a price. In the rules, `BuildDef.grows.kinds`. */
export interface GrowKind extends KindRule {
  id: string;
  name: string;
  text?: string;
  target: string;
  bias?: "radial" | "reach" | "contain" | "focus";
  targetFirst?: boolean;
  steps: number;
  cost: Stack[];
  seconds: number;
  /** People sit there: how many for one unit (dailyLife.ts). Not said when `gives.work` is a build that has its own. */
  seats?: Seats;
  /** Its age, when what it gives does not say it (rules/ageBands.ts, `kindAge`). */
  age?: number;
  /** The research that opens it (absent: open with the build). */
  unlock?: string;
  /** What one unit gives. `hands`: places at any workshop of the building. */
  gives?: { beds?: number; hands?: number; dweller?: Dweller; dwellerAge?: number; capacity?: number; storeAge?: number; work?: GrowWork };
  /** At most this many units for each yard grown (the kind whose target is "FP"), and this many without one. */
  perYard?: number;
  /** A one-tile decoration spread along the ways; with `way`: the length of the stretch. */
  group?: number;
  /** A free piece of way: `plaza` or `wide`. Counts in no `max` nor tier; `most` is its only limit. */
  way?: "plaza" | "wide";
  /** Small things beside the ways (lamps): as `way`, they count in no `max`. */
  free?: true;
  most?: number;
  /** Each further unit of this kind costs this much more of `cost` (0.15: +15 % for the second, +30 % for the third). */
  dearer?: number;
}

/** While at most `upTo` units, each kind has at most `most[kind]` (not named: no limit). */
export interface GrowTier {
  upTo: number;
  most: Record<string, number>;
  working?: number;
}

/** `BuildDef.grows`: this build is a growing building. */
export interface GrowsDef {
  config: string;
  kinds: GrowKind[];
  /** The kind of the unit a new building orders by itself, once its start stands. */
  first?: string;
  max: number;
  sizes?: number[];
  /** Smallest `upTo` first, the last one reaching `max`. Absent: no ratio between the kinds. */
  tiers?: GrowTier[];
  /** Tiles from the start tile the building never passes, closed part included. */
  reach: number;
  /** What sort of quarter it is, and the places at each of its `sizes`: courts make the room then, not `tiers` (quarters/room.ts). */
  family?: QuarterFamily;
  levels?: QuarterLevel[];
}

/** A tile of a building: x and y from its start tile, index in `names`, quarter turns, variant (-1: none). */
export type GrowCell = [x: number, y: number, name: number, turn: number, variant: number];

export interface GrowOrder {
  /** In the player's order; the first one grows first. */
  units: { kind: string; n: number }[];
  got: Stack[];
  /** Paid units. The first is held and cannot be taken out. (Absent with `since`: paid as a whole.) */
  paid?: Stack[][];
  /** Seconds of growth done, for the paid units one after another (more than one: no page to grow them meanwhile). */
  since?: number;
  /** `growReady` was sent. Not read back from a save: it is sent again. */
  asked?: true;
  /** Of a start: the ground it was last asked for (growing.ts). Not saved. */
  ground?: number;
}

/** Units the player takes back, all together. */
export interface GrowCut {
  units: number[];
  /** A unit was growing: it is finished first. */
  after?: true;
  asked?: true;
  /** Why it waits (a text code and its numbers): nowhere to put the goods. */
  wait?: { code: string; vars: Record<string, string | number> };
}

/** `Placed.grow`: kept in the save. */
export interface GrowState {
  seed: number;
  /** Level of the start tile: the building stands on it, but for the tiles `relief` says otherwise. */
  level: number;
  /** Height over `level` of `grown` then `closed` tiles. Absent: all on `level`. */
  relief?: number[];
  /** The flag of the player, a tile of the map: what grows next goes rather that way. */
  flag?: { x: number; y: number };
  /** The side its gate is on (0 to 3: N, E, S, W), for a building that started with its court: the way there stays free. */
  gate?: number;
  /** `Placed.cells` starts with this many cells of the building as placed. */
  base?: number;
  /** Tile names the cells point to. */
  names: string[];
  grown: GrowCell[];
  /** Temporary: what closes `grown` now, drawn on top of it (it never changes nor removes a grown tile; over a part that grows as a block it gives the shape, grow/blocks.ts). Replaced by each growth; never grown from. */
  closed: GrowCell[];
  /** Units to grow again in one go: the graph of the building changed since the save (growing/redo.ts). */
  redo?: string[];
  /** `growReady` was sent for `redo`. Not read back from a save. */
  asked?: true;
  /** Times the answer for `redo` met a neighbour that had just grown. Not read back from a save. */
  tries?: number;
  /** The tiles where people sit (a kind with `seats`): the kind, x and y from its start tile, one for each unit. Absent: grown before there were any. */
  seats?: [string, number, number][];
  /** What it was before it was turned into this one, until its first unit stands: it comes back when there is no room (growing/from.ts). */
  was?: { build: string; cells: { x: number; y: number }[]; tries: number; paid: Stack[]; back: Stack[] };
  done: { kind: string; n: number }[];
  /** How many tiles of `grown` each of the last units has, one number a unit (a building of before has none for its first ones). */
  tiles?: number[];
  order?: GrowOrder;
  cut?: GrowCut;
  /** What units cost now, as a share (the choice of a monument); absent: 1. Not saved: set again at each step. */
  price?: number;
  /** What the bonuses of its quarter make its storage hold more (1.1: a tenth more); absent: 1. Not saved. */
  room?: number;
  /** What grew wild on its ground is gone (absent: a save of before, cleared at its first step). */
  cleared?: true;
  cuts?: number;
  /** The pylon of the quarter: its road tile, and the side where the quarter is (current/current.ts). Put by itself. */
  pylon?: { x: number; y: number; side: 0 | 1 | 2 | 3 };
}

/** What the generator is asked: grow `units` from `from` (absent: a new building), then close a copy. */
export interface GrowAsk {
  config: string;
  seed: number;
  /** `closed` is only shown, never grown from. `relief`: levels of `grown`. */
  from?: Pick<GrowState, "names" | "grown" | "done"> & Partial<Pick<GrowState, "closed" | "relief">>;
  units: { target: string; bias: NonNullable<GrowKind["bias"]>; targetFirst: boolean; steps: number; group?: number; way?: GrowKind["way"]; lamp?: true }[];
  /** Tiles it may not use, from its start tile ("x,y"): other buildings, paths, water, too steep, a town. */
  blocked: string[];
  /** For a new building, apart from `blocked`: the way to its door, kept free unless it starts with its own gate. */
  lane?: string[];
  /** For a new building: the tiles it was placed on, from its start tile. */
  footprint?: string[];
  /** Village paths in reach, from its start tile: a building that starts with a court keeps its house walls off them. */
  roads?: string[];
  reach: number;
  /** For a quarter that follows the ground: the land about its start tile, in levels from it (quarters/heights.ts, `quarterLand`). Absent: flat. */
  land?: number[];
  /** Tiles of a deposit ("x,y" from the start tile, in `blocked` too): the block asked for stands on one at least. */
  on?: string[];
  /** Water tiles: the block asked for stands against one. */
  shore?: string[];
  /** The flag of the player, from the start tile. */
  flag?: [x: number, y: number];
  /** Way tiles the quarter may lay at its size now, and at its full size (growing/limits.ts, `waysOf`). Absent: no limit. */
  ways?: { now: number; most: number };
  /** Take the places `out` out of `from`; `same`: another unit of its kind does as well. */
  undo?: { out: number[]; same?: true; units: GrowAsk["units"]; tiles?: number[] };
}

/** `ok` false: nothing could be grown (no room); the building stays as it was. */
export type GrowAnswer =
  | {
    ok: true;
    names: string[];
    grown: GrowCell[];
    closed: GrowCell[];
    steps: { cell: GrowCell; unit: number }[];
    unresolved: number;
    gate?: number;
    relief?: number[];
    /** To an `undo`: the units taken out, then the tiles of each one left, and which of those left were built again for it. */
    undone?: { out: number[]; tiles: number[]; again: number[] };
  }
  | { ok: false; why: "no_room" | "config" };

/** Is this the target of the yard of a building: "FP", or the square a quarter laid by research.ts takes as its yard. */
export const isCourtTarget = (target: string): boolean => target === "FP" || /^patio\d$/.test(target);
