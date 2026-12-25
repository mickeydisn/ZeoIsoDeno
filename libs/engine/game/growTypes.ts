/**
 * Growing buildings: a wave-collapse building the player makes larger, order by order. Types only, shared by the
 * generator (generator/building/grow/), the rules (game/growing.ts) and the page.
 *
 * What was GROWN is kept for ever, open edges included. What CLOSES it (walls, fences, corners at the edge) is
 * temporary: made again on a copy after each growth, only to show the building whole. The next growth starts from
 * `grown`, never from `closed`.
 *
 *   order (kinds and counts, in the player's order) -> its cost is brought by the carriers, as to a workshop
 *   -> all there: `growing` -> the page runs the generator off the page and dispatches `grown` -> shown, closed again
 */
import type { Stack } from "./types.ts";

/**
 * What a kind of growth DOES in the building: the work of an existing build (a post, a workshop, a table, a school...).
 * The first unit opens a part that works as `build` does; each further unit of the kind adds to that same part.
 */
export interface GrowWork {
  /** Id of the build whose work it does (its extractor, workshop, recipes, places...). */
  build: string;
  /** Per further unit: tiles added to the radius of a post. */
  radius?: number;
  /** Per further unit: 0.25 = 25 % faster. */
  speed?: number;
  /**
   * `build` is a craft table: workers run its recipes in the part, at this share of the speed of the player's hands
   * (0.5: half as fast). The player picks the recipe (conf.recipe). Absent: worked by hand only. See tableWork.ts.
   */
  worked?: number;
  /** The carriers each unit adds to the part: they do not come out of the building's workers. */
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
  speed?: number;
  /** People the whole building may have at work, over all its parts (1, and one per worker unit). */
  crew?: number;
  /** Its carriers, for a part that brings its own (`gives.work.porters` × units). */
  porters?: number;
}

/** One kind of growth offered by a build: a grow phase of its config, with a price. In the rules, `BuildDef.grows.kinds`. */
export interface GrowKind {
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
  /** The research that opens it (absent: open with the build). */
  unlock?: string;
  /** What one unit gives. */
  gives?: { beds?: number; capacity?: number; storeAge?: number; work?: GrowWork; workers?: number; grove?: true };
  /** At most this many units for each yard grown (the kind whose target is "FP"), and this many without one. */
  perYard?: number;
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
  /** Units in all, at most. */
  max: number;
  /** Units in all at level 1, 2, 3 of the building (the last one is `max`). Absent: `max` at every level. */
  sizes?: number[];
  /** Smallest `upTo` first, the last one reaching `max`. Absent: no ratio between the kinds. */
  tiers?: GrowTier[];
  /** Tiles from the start tile the building never passes, closed part included. */
  reach: number;
}

/** A tile of a building: x and y from its start tile, index in `names`, quarter turns, variant (-1: none). */
export type GrowCell = [x: number, y: number, name: number, turn: number, variant: number];

export interface GrowOrder {
  /** In the player's order; the first one grows first. */
  units: { kind: string; n: number }[];
  /** Brought so far. */
  got: Stack[];
  /** Everything is there: seconds of growth done. */
  since?: number;
  /** `growReady` was sent. Not read back from a save: it is sent again. */
  asked?: true;
}

/** `Placed.grow`: kept in the save. */
export interface GrowState {
  seed: number;
  /** Level of the start tile: the whole building stands on it. */
  level: number;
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
  /** The tiles of the plantations (`gives.grove`), x and y from its start tile. */
  grove?: [number, number][];
  /** Units grown so far, in order. */
  done: { kind: string; n: number }[];
  order?: GrowOrder;
}

/** What the generator is asked: grow `units` from `from` (absent: a new building), then close a copy. */
export interface GrowAsk {
  config: string;
  seed: number;
  /** `closed`: what is shown now, only so that the growth can go past it and be seen; it is never grown from. */
  from?: Pick<GrowState, "names" | "grown" | "done"> & Partial<Pick<GrowState, "closed">>;
  units: { target: string; bias: NonNullable<GrowKind["bias"]>; targetFirst: boolean; steps: number }[];
  /** Tiles it may not use, from its start tile ("x,y"): other buildings, paths, water, too steep, a town. */
  blocked: string[];
  /** For a new building, apart from `blocked`: the way to its door, kept free unless it starts with its own gate. */
  lane?: string[];
  /** For a new building: the tiles it was placed on, from its start tile. */
  footprint?: string[];
  /** Village paths in reach, from its start tile: a building that starts with a court keeps its house walls off them. */
  roads?: string[];
  reach: number;
}

/** `ok` false: nothing could be grown (no room); the building stays as it was. */
export type GrowAnswer =
  | { ok: true; names: string[]; grown: GrowCell[]; closed: GrowCell[]; steps: { cell: GrowCell; unit: number }[]; unresolved: number; gate?: number }
  | { ok: false; why: "no_room" | "config" };
