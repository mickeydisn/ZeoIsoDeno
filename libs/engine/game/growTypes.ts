/**
 * Growing buildings: a wave-collapse building the player makes larger, order by order. Types only, shared by the
 * generator (generator/building/grow/), the rules (game/growing.ts) and the page.
 *
 * What was GROWN is kept for ever, open edges included. What CLOSES it (walls, fences, corners at the edge) is
 * temporary: made again on a copy after each growth, only to show the building whole. The next growth starts from
 * `grown`, never from `closed`.
 *
 *   order: a queue of units (kinds and counts, in the player's order). What the carriers bring pays its first unit first
 *   -> paid: the seconds of that unit run -> the page runs the generator off the page for it alone and dispatches `grown`
 *   -> shown, closed again, its beds and places given -> the next unit
 *   cut: units taken back, together (growRemove.ts) -> the generator takes the tiles out (grow/shrink.ts) -> `grown`
 */
import type { Seats } from "./lifeTypes.ts";
import type { KindRule, QuarterFamily, QuarterLevel } from "./quarterTypes.ts";
import type { Dweller, Stack } from "./types.ts";

/**
 * What a kind of growth DOES in the building: the work of an existing build (a post, a workshop, a table, a school...).
 * The first unit opens a part that works as `build` does; each further unit of the kind adds to that same part.
 */
export interface GrowWork {
  /** Id of the build whose work it does (its extractor, workshop, recipes, places...). */
  build: string;
  /** Per further unit: tiles added to the radius of a post. */
  radius?: number;
  /**
   * `build` is a craft table: workers run its recipes in the part, at this share of the speed of the player's hands
   * (0.5: half as fast). The player picks the recipe (conf.recipe). Absent: worked by hand only. See tableWork.ts.
   */
  worked?: number;
  /** The carriers each unit adds to the part. */
  porters?: number;
}

/** `Placed.part`: this placed building is a part of the growing building `of`. It works by itself, and is drawn, moved and removed with it. */
export interface GrowPart {
  of: number;
  kind: string;
  /** Units grown of that kind. */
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
  /** Layer of the building's graph the phase aims at ("H" house, "FP" yard...). */
  target: string;
  bias?: "radial" | "reach" | "contain" | "focus";
  targetFirst?: boolean;
  /** Grow steps of ONE unit ordered. */
  steps: number;
  /** For one unit. */
  cost: Stack[];
  /** Seconds of growth of one unit, once everything is there. */
  seconds: number;
  /** People sit there: how many for one unit (dailyLife.ts). Not said when `gives.work` is a build that has its own. */
  seats?: Seats;
  /** The research that opens it (absent: open with the build). */
  unlock?: string;
  /**
   * What one unit gives. `hands`: places for people at any workshop of the building, one crew or another (a hall).
   * `dweller`, `dwellerAge`: who lives in its beds, and of what age (absent: as in the building).
   */
  gives?: { beds?: number; hands?: number; dweller?: Dweller; dwellerAge?: number; capacity?: number; storeAge?: number; work?: GrowWork; grove?: true };
  /** At most this many units for each yard grown (the kind whose target is "FP"), and this many without one. */
  perYard?: number;
  /**
   * A decoration of one small piece on one tile: the tiles one unit places, spread along the ways. It counts for one
   * unit, gives what one gives, and leaves as one. With `way`: how long the stretch of way is.
   */
  group?: number;
  /**
   * A free piece of way (wayPieces.ts): `plaza`, a little square 3 to `group` long with a way on each side; `wide`,
   * a stretch two tiles across. Such a unit counts in neither `max`, `sizes` nor `tiers`; `most` is its only limit.
   */
  way?: "plaza" | "wide";
  /** The units a building takes at most, whatever its size (a monument: 1). A `way` kind has its own default. */
  most?: number;
  /** Each further unit of this kind costs this much more of `cost` (0.15: +15 % for the second, +30 % for the third). */
  dearer?: number;
}

/**
 * One tier of a building's size. While the building has at most `upTo` units (the one being added included), each kind
 * may have at most `most[kind]` units in all (a kind not named: no limit). To go past a tier the player must
 * therefore mix: with rooms 4 of 6, two units have to be yards or storeys.
 */
export interface GrowTier {
  upTo: number;
  most: Record<string, number>;
  /** Units of the kinds that work (`gives.work`), all together, at most. */
  working?: number;
}

/** `BuildDef.grows`: this build is a growing building. */
export interface GrowsDef {
  /** Id in iso-config/building-config. */
  config: string;
  kinds: GrowKind[];
  /** The kind of the unit a new building orders by itself, once its start stands. */
  first?: string;
  /** Units in all, at most. */
  max: number;
  /** Units in all at level 1, 2, 3 of the building (the last one is `max`). Absent: `max` at every level. */
  sizes?: number[];
  /** Smallest `upTo` first, the last one reaching `max`. Absent: no ratio between the kinds. */
  tiers?: GrowTier[];
  /** Tiles from the start tile the building never passes, closed part included. */
  reach: number;
  /** What sort of quarter it is, and the places at each of its `sizes`: courts make the room then, not `tiers` (quarterRoom.ts). */
  family?: QuarterFamily;
  levels?: QuarterLevel[];
}

/** A tile of a building: x and y from its start tile, index in `names`, quarter turns, variant (-1: none). */
export type GrowCell = [x: number, y: number, name: number, turn: number, variant: number];

export interface GrowOrder {
  /** In the player's order; the first one grows first. */
  units: { kind: string; n: number }[];
  /** Brought so far for the units not paid yet. */
  got: Stack[];
  /**
   * What the first units took, one list for each: they are paid. The very first one is held: it grows, the player
   * cannot take it out any more. (Absent with `since`: a save of before, paid as a whole.)
   */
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
  /** Their places in the list of the units grown (`done`, one by one), in order. */
  units: number[];
  /** A unit was growing: it is finished first. */
  after?: true;
  /** `growReady` was sent. Not read back from a save. */
  asked?: true;
  /** Why it waits (a text code and its numbers): nowhere to put the goods. */
  wait?: { code: string; vars: Record<string, string | number> };
}

/** `Placed.grow`: kept in the save. */
export interface GrowState {
  seed: number;
  /** Level of the start tile: the building stands on it, but for the tiles `relief` says otherwise. */
  level: number;
  /**
   * How far each tile stands above or below `level`: those of `grown`, then those of `closed`, in their order. Absent:
   * all on `level` (a building that does not follow the ground, or a save of before). See quarterHeights.ts.
   */
  relief?: number[];
  /** The flag of the player, a tile of the map: what grows next goes rather that way. */
  flag?: { x: number; y: number };
  /** The side its gate is on (0 to 3: N, E, S, W), for a building that started with its court: the way there stays free. */
  gate?: number;
  /** `Placed.cells` starts with this many cells of the building as placed. */
  base?: number;
  /** Tile names the cells point to. */
  names: string[];
  /** Kept: in the order they were placed, so the generator can take up from here. */
  grown: GrowCell[];
  /** Temporary: what closes `grown` now, drawn on top of it (it never changes nor removes a grown tile; over a part that grows as a block it gives the shape, grow/blocks.ts). Replaced by each growth; never grown from. */
  closed: GrowCell[];
  /** Units to grow again in one go: the graph of the building changed since the save (growRedo.ts). */
  redo?: string[];
  /** `growReady` was sent for `redo`. Not read back from a save. */
  asked?: true;
  /** Times the answer for `redo` met a neighbour that had just grown. Not read back from a save. */
  tries?: number;
  /** The tiles of the plantations (`gives.grove`), x and y from its start tile. */
  grove?: [number, number][];
  /** The tiles where people sit (a kind with `seats`): the kind, x and y from its start tile, one for each unit. Absent: grown before there were any. */
  seats?: [string, number, number][];
  /** What it was before it was turned into this one, until its first unit stands: it comes back when there is no room (growFrom.ts). */
  was?: { build: string; cells: { x: number; y: number }[]; tries: number; paid: Stack[]; back: Stack[] };
  /** Units grown so far, in order. */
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
  /** How many times units were taken out: the tiles changed even when their number did not. */
  cuts?: number;
}

/** What the generator is asked: grow `units` from `from` (absent: a new building), then close a copy. */
export interface GrowAsk {
  config: string;
  seed: number;
  /**
   * `closed`: what is shown now, only so that the growth can go past it and be seen; it is never grown from. `relief`:
   * the levels of `grown` (more numbers are not read).
   */
  from?: Pick<GrowState, "names" | "grown" | "done"> & Partial<Pick<GrowState, "closed" | "relief">>;
  units: { target: string; bias: NonNullable<GrowKind["bias"]>; targetFirst: boolean; steps: number; group?: number; way?: GrowKind["way"] }[];
  /** Tiles it may not use, from its start tile ("x,y"): other buildings, paths, water, too steep, a town. */
  blocked: string[];
  /** For a new building, apart from `blocked`: the way to its door, kept free unless it starts with its own gate. */
  lane?: string[];
  /** For a new building: the tiles it was placed on, from its start tile. */
  footprint?: string[];
  /** Village paths in reach, from its start tile: a building that starts with a court keeps its house walls off them. */
  roads?: string[];
  reach: number;
  /** For a quarter that follows the ground: the land about its start tile, in levels from it (quarterHeights.ts, `quarterLand`). Absent: flat. */
  land?: number[];
  /** Tiles of a deposit ("x,y" from the start tile, in `blocked` too): the block asked for stands on one at least. */
  on?: string[];
  /** Water tiles: the block asked for stands against one. */
  shore?: string[];
  /** The flag of the player, from the start tile. */
  flag?: [x: number, y: number];
  /** Way tiles the quarter may lay at its size now, and at its full size (growLimits.ts, `waysOf`). Absent: no limit. */
  ways?: { now: number; most: number };
  /**
   * Take the units at the places `out` out of `from` (then `units` is empty): `units` are those it has, one by one,
   * `tiles` as in the state. `same`: one unit only, and another of its kind does as well.
   */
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
    /** As `GrowState.relief`. */
    relief?: number[];
    /** To an `undo`: the units taken out, then the tiles of each one left, and which of those left were built again for it. */
    undone?: { out: number[]; tiles: number[]; again: number[] };
  }
  | { ok: false; why: "no_room" | "config" };

/** Is this the target of the yard of a building: "FP", or the square a quarter laid by research.ts takes as its yard. */
export const isCourtTarget = (target: string): boolean => target === "FP" || /^patio\d$/.test(target);
