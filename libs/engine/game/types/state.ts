/** Types of the game state, and the world view the page gives the rules (moved from types.ts). */

import type { Mono } from "../mono/types.ts";
import type { Past } from "../people/memory.ts";
import type { GroundPlan } from "../land/terraform.ts";
import type { GrowPart, GrowState } from "../growing/types.ts";
import type { GrowGround } from "../growing/land.ts";
import type { CanalPlan } from "../water/canal.ts";
import type { Grade, GradeOptions } from "../land/gradeTypes.ts";
import type { Plot } from "../land/plot.ts";
import type { MayorState } from "../cityMayor/types.ts";
import type { RoadWorks } from "../roads/works.ts";
import type { Sailing } from "../water/sailing.ts";
// life systems (difficulty, weather, night, needs, ghosts)
import type { TradeRoute } from "../trade/types.ts";
import type { CitizenDay, LifePlaced, LifeState } from "./life.ts";
import type { WorldState } from "./world.ts";
import type { Belt } from "./rulesGoals.ts";
import type { PathKind, PathTile, Point, Stack } from "./shared.ts";
import type { GroundTool } from "../work/toolKinds.ts";

// ---------- the state ----------

export interface Inventory {
  /** Number of slots. */
  size: number;
  /** At most `size` stacks, each no larger than its item's `stack`. */
  slots: Stack[];
}

/** Why something does not work now: a code of `texts` and the numbers it names. */
export interface Why {
  code: string;
  vars?: Record<string, string | number>;
}

/**
 * What the player set on a building (`configure`). Only what differs from the normal is kept:
 * a building with nothing set has no `conf`.
 *   off       the building stops: its citizen is freed, the carriers forget it
 *   priority  0 or 2 (1 is normal): citizens without a job and carriers serve 2 first, then 1, then 0
 *   only      reserve: the items it accepts (the others go to another linked reserve; the hands may always put anything)
 *   keep      reserve: the carriers do not take an item from it below this number
 *   stopAt    workshop: stops when the linked reserves hold this many of its product, and starts again 10 % lower
 */
export interface BuildConf {
  off?: true;
  priority?: 0 | 2;
  /** A storage: "in" fetches from the others, "out" sends to them; absent: it starts nothing (storeFlow.ts). */
  flow?: "in" | "out";
  only?: string[];
  keep?: Record<string, number>;
  /** A storage: the stacks of 60 it keeps of each item, in the chosen order (stacks.ts). */
  stacks?: Record<string, number>;
  stopAt?: number;
  /** The player chose "none" or one stack: the automatic limit does not replace it. */
  hand?: true;
  /** A worked table part: the limit of each product (limits.ts). */
  stopAts?: Record<string, number>;
  /** How many people are wanted here, from 0 to the places (normally 1; a relay: all its places). */
  crew?: number;
  /** A building with beds: the places the player leaves open, from 0 (absent: all). Those above it move out (homes.ts). */
  beds?: number;
  /** A worked table part: the recipes ticked (absent: the one of its build). */
  recipes?: string[];
}

/** What `configure` asks for: only what is given changes; null or the normal value clears it. */
export interface BuildConfSet {
  /** A worked table part: the recipes it makes in turn, at least one (tableWork.ts, `tableRecipes`). */
  recipes?: string[];
  off?: boolean;
  priority?: 0 | 1 | 2;
  /** A storage; null: normal again. */
  flow?: "in" | "out" | null;
  only?: string[] | null;
  keep?: Record<string, number> | null;
  /** A storage: the whole choice anew (null or empty: it takes anything again). */
  stacks?: Record<string, number> | null;
  stopAt?: number | null;
  /** Only the items named change. */
  stopAts?: Record<string, number | null>;
  crew?: number | null;
  /** The beds left open; null: all of them. */
  beds?: number | null;
}

/** A building put on the map. `built` stays false until the player has held E long enough. */
export interface Placed extends LifePlaced {
  /** The quarter plan it follows (quarters/plans.ts). */
  plan?: number;
  /** The part of a piece the yield bonus of its quarter has not given yet (quarters/bonus.ts). */
  bits?: number;
  /** A growing building: what it has grown, and its order (growing.ts). */
  grow?: GrowState;
  /** A working part of a growing building. */
  part?: GrowPart;
  /** A trading post: its routes (trade/routes.ts). */
  trade?: TradeRoute[];
  /** The river tiles under a viaduct, with their level: nothing stands on them. */
  over?: Record<string, number>;
  /** Built beside water: its quarter is the water side (quarters.ts). */
  shore?: true;
  /** The tool (item id) the workers of this post were given (see tools.ts). */
  gear?: string;
  /** A worked table part: its products held back by their limit (limits.ts). */
  stopped?: string[];
  /** 2 or 3 once it rose (levels.ts). */
  level?: number;
  /** A storage: the equipment of its carriers, 1 to 3 (carrierGear.ts). */
  equip?: number;
  id: number;
  build: string;
  x: number;
  y: number;
  r: number;
  cells: Point[];
  /** The age it was placed in: its look stays that one (absent: an old save). */
  age?: number;
  /** 0..1, the hand work done. */
  progress: number;
  built: boolean;
  /** Depot: what it holds. Workshop: the output. */
  store: Stack[];
  /** Workshop: the input waiting. */
  input: Stack[];
  /** The by-product heaps of a workshop with `byCap`. */
  by?: Stack[];
  /** Post: the citizen that works there. */
  worker: number | null;
  /** What the player set (see BuildConf). */
  conf?: BuildConf;
  /** Workshop with `stopAt`: it has stopped because the reserves hold enough of its product. */
  enough?: true;
  /** Workshop: seconds done of the batch being made (0: none running). */
  cycle?: number;
  /** Workshop: the player's hands are at it until this game time (handHelp.ts). */
  helped?: number;
  /** A monument in stages: how many stages are paid (absent: an old save or a building without stages, all paid). */
  stage?: number;
  /** A house that just grew wears its scaffold until this game time. */
  scaffoldUntil?: number;
  /** Post: how many plants were around when it was placed (null: the page did not say). */
  supply: number | null;
  /**
   * Post: why no plant can be taken now, a text code ("plants_regrow": waiting for them to grow
   * back; "plants_gone": none will ever come back, move the post). Absent: it can work.
   */
  empty?: string;
  /** Generator: seconds left of the piece of fuel that burns. */
  burn?: number;
  /** An arm: where its claw is (0 behind, 1 in front) and the piece it holds. */
  arm?: { k: number; item?: string };
  /** A pen or a stable: its beasts, and the batches eaten towards the next birth. */
  heads?: number;
  fed?: number;
}

export type CitizenPhase =
  | "arriving" // walking in from the edge of the map
  | "idle" // at home, looking for a job
  | "home" // walking back home
  | "toPost"
  | "gather" // at the post: starts the next piece, or looks for a depot when the load is full
  | "toPlant" // walking from the post to the plant it will cut
  | "cut" // at the plant: the cutting gesture, for the real time of a piece
  | "fromPlant" // walking back to the post with the piece
  | "toDepot"
  | "drop"
  | "work" // a workshop's worker, at the workshop
  // the carriers of a relay
  | "wait" // at its station, looking for a trip
  | "toSource" // walking, empty, to the reserve it loads at
  | "toWork" // walking to a workshop (loaded with its input, or empty to collect)
  | "toStore" // walking to a reserve with what the workshop made
  | "handle" // loading or unloading at the building `at`
  // a citizen without a job who helps to finish the building site `at`
  | "toSite"
  | "build"
  // a builder who carries pieces from a reserve to a ghost site
  | "fetch"
  | "haul"
  // the daily life (dailyLife.ts): the job is kept meanwhile
  | "toFood" // walking to a building that holds food
  | "take" // taking its piece there
  | "toSeat" // walking to a decoration
  | "seat" // sitting, eating, resting there
  | "toBed"
  | "sleep";

/** What a carrier is doing: feed `work` with `item` from the reserve `source`, or only collect. */
export interface Trip {
  work: number;
  source: number | null;
  item: string | null;
  /** An exchange between storages: `work` is the one that receives. */
  store?: true;
}

/** The three kinds of inhabitants. */
export const DWELLERS = ["villager", "craftsman", "townsman"] as const;
export type Dweller = typeof DWELLERS[number];

/** The bed of an inhabitant. */
export interface Lives {
  home: number;
  /** The kind of growth it is in, "" for the building itself. */
  piece: string;
  kind: Dweller;
  age: number;
}

export interface Citizen {
  /** Its bed: the piece of its home, who lives there and of what age (dwellers.ts). Replaced, never changed in place. */
  lives?: Lives;
  /** Seconds worked in each trade (a build id): its grade (skills.ts). */
  xp?: Record<string, number>;
  id: number;
  name: string;
  /** The id of its hut. */
  home: number;
  /** The id of its post, or null. */
  job: number | null;
  depot: number | null;
  phase: CitizenPhase;
  x: number;
  y: number;
  carry: Stack | null;
  /** Points to walk through, and the index of the next one. */
  route: Point[];
  leg: number;
  /** Seconds in the current phase (gathering: toward the next piece). */
  timer: number;
  /** Why the citizen is not working, or null. */
  why: Why | null;
  /** Carrier: the building it stands at (or last reached), and the trip it is on. */
  at?: number | null;
  trip?: Trip | null;
  /** The player sent this one to its job: the automatic choice does not move it any more. */
  pinned?: true;
  /** It took a free place beside others by itself: it leaves it for a building that has nobody (lively.ts). */
  helps?: true;
  /** The crew was cut: it finishes what it carries, then leaves its job. */
  quit?: true;
  /** Game time it took its job (the last one to come is the first to go when the crew is cut). */
  since?: number;
  /** Extractor: the plant (a tile) it walks to, cuts and brings back from. No other one takes the same. */
  target?: Point;
  /** Carrier: the building it took its load from (a reserve, or a workshop's output). */
  from?: number;
  /** Carrier: its load fits nowhere for now. It still waits with it, but its place at the relay is open to another. */
  stuck?: true;
  /** A carrier of a robot relay (it lives in `state.robots`, not in `citizens`). */
  robot?: true;
  /** Life: far from the player, computed by rate (see far.ts). */
  far?: true;
  /** Without a bed since this game time: it leaves the village after `HOMELESS` seconds (homes.ts). */
  homeless?: number;
  /** Its meals, its night and where it sits (dailyLife.ts). Replaced, never changed in place. */
  day?: CitizenDay;
  /** What it remembers, for the player only (memory.ts). Replaced, never changed in place. */
  past?: Past;
}

/** One thing made or used, for the "last minute" numbers. */
export interface LogEntry {
  t: number;
  item: string;
  n: number;
  kind: "in" | "out";
  /** The id of the building it came from, if one. */
  from?: number;
}

export interface Stats {
  produced: Record<string, number>;
  consumed: Record<string, number>;
  crafted: Record<string, number>;
  /** The last `windowSeconds` seconds. */
  recent: LogEntry[];
}

/**
 * A hand craft waiting or running. `paid`: the ingredients taken from the bag when it was queued
 * (given back if it is cancelled). `owed`: ingredients that an earlier craft of the queue makes;
 * they are taken from the bag when this craft starts.
 */
export interface Job {
  recipe: string;
  /** Seconds done. */
  t: number;
  paid: Stack[];
  owed: Stack[];
}

export interface ResearchRun {
  unlock: string;
  /** Vials used so far, by item. */
  fed: Record<string, number>;
  /** How far the vial being taught is (0 to 1; teachers add up). */
  acc: number;
}

/** The blocks of a quarter, in order, to fill others of its family. */
export interface QuarterPlan {
  id: number;
  name: string;
  family: string;
  blocks: string[];
}

export interface GameState extends WorldState, LifeState {
  /** The bonus chosen at each monument: the build, the id of its option (choices.ts). */
  choices?: Record<string, string>;
  /** People a finished stage of a monument brought, who still wait for a bed (arrivals.ts). */
  families?: number;
  /** The quarter plans kept by the player (quarters/plans.ts). */
  plans?: QuarterPlan[];
  /** A game without wolves (chosen at its start). */
  calm?: boolean;
  /** The pack of the evening (wolves.ts): the day, the pen it is heard near, `done` once the night has fallen. */
  wolves?: { day: number; pen: number; done?: boolean };
  /** Number of the last visit answered (visits.ts). */
  visited?: number;
  /** Progress of the current outing, and the last age a plan was found in one (outings.ts). */
  outing?: { n: number; done: number };
  plansFound?: number;
  /** Save format. */
  version: number;
  world: { id: string; arrival: Point };
  /** Randomness: a seed and how many draws were made (see `random`). */
  seed: number;
  draws: number;
  /** Game seconds since the start. Moves only by `tick`. */
  time: number;
  /** Day of the calendar at time 0: only on saves made before the calendar (they keep their hour). */
  clockStart?: number;
  age: number;
  /** Where the player stands (sent by `move`), or null when unknown: distances are then not checked. */
  player: Point | null;
  inventory: Inventory;
  /** Tools owned (items with `tool`). */
  tools: string[];
  placed: Placed[];
  nextId: number;
  /** Plants taken: "x,y" -> the game time they are back, or null: never. */
  harvested: Record<string, number | null>;
  /** Pieces already taken from a plant not finished: "x,y" -> pieces. */
  hits: Record<string, number>;
  /** Path tiles: "x,y" -> true. */
  paths: Record<string, PathTile>;
  /** The path tiles that are on water (a bridge was paid for them): "x,y" -> true. */
  bridges: Record<string, true>;
  citizens: Citizen[];
  /** The next arrival, in game time, or null. */
  arrivalAt: number | null;
  /** The next one to go out of a home that has too few beds, in game time (homes.ts). */
  moveAt?: number;
  /** There are free beds and no fire since this game time (arrivals.ts). */
  noFire?: number;
  /** The hand craft queue; the first is running. */
  queue: Job[];
  research: ResearchRun | null;
  /** Researches put aside for another one: the pieces they had already used, by research. Nothing is lost. */
  kept?: Record<string, Record<string, number>>;
  stats: Stats;
  /** Objectives done. */
  done: string[];
  // The orders of the capsule: these fields are absent until the player takes a first order.
  /** The order taken: how many seconds its pace has held in a row. */
  order?: { id: string; held: number };
  /** The plans (research ids) waiting for the player to choose one. */
  offer?: string[];
  /** Orders fulfilled: none of them is offered twice. */
  ordersDone?: string[];
  /** Plans turned down (three for each offer refused): kept for a later "no plan at all" challenge. */
  plansRefused?: number;
  /** Researches done. */
  unlocks: string[];
  /** Game time of the last gesture on a plant. */
  lastGesture: number;
  /** The researches waiting after the one running (at most 5), in the order they will start. */
  studies: string[];
  /** Ores the player touched without knowing how to work them (see the condition "seen"). */
  seen: string[];
  /** The village is fed until this game time (see the effect `fed`). */
  fedUntil?: number;
  /** Pieces eaten one by one that the next meal of the village has not counted yet (dailyLife.ts). */
  lunches?: number;
  /** The player stopped the houses from growing by themselves (growth.ts). */
  noGrowth?: boolean;
  /** The last meal had to take food that a workshop or the rocket was waiting for. */
  famine?: true;
  /** After the rocket (planets.ts): the planet played (absent: home) and the other worlds, frozen. */
  planet?: string;
  worlds?: Record<string, GameState>;
  /** The second flag is planted on this world. */
  flag?: true;
  /** The boats the player built, and the one he is in (sailing.ts). */
  sail?: Sailing;
  /** Plants a nursery put in the ground: "x,y" -> { game time they are grown, what they are }. Wild plants are not here. */
  planted?: Record<string, { t: number; sheet: string; label: string }>;
  /**
   * Pieces carried over each path tile, for the flow view: "x,y" -> [pieces, game time], the pieces
   * fading out with a time constant of `windowSeconds` (so the number is about "the last minute").
   * Only the tiles used in the last minutes are kept (the others fade out and go), so it stays small.
   */
  traffic?: Record<string, [number, number]>;
  /** The deliveries of the carriers in the last minute: which relay, how many pieces. */
  trips?: { t: number; relay: number; n: number }[];
  // machines: all absent until the game has one
  belts?: Belt[];
  /** The monorail: track, signals, stations, trains (mono/MONORAIL.md). */
  mono?: Mono;
  /** Tiles "x,y" painted by the player: a number of COATS (terraform.ts). Looks only. */
  paint?: Record<string, number>;
  /** Ground moved under paths and rails (game version 2, grade.ts): "x,y" -> whole level. Absent: the map as it is. */
  earth?: Record<string, number>;
  /** The rail ramps: "x,y" -> "l" (low half) or "h" and the way up ("lNE"). */
  ramps?: Record<string, string>;
  /** The bridge tiles that stand high (boats pass under): "x,y" -> level of the deck. A bridge without it is low. */
  decks?: Record<string, number>;
  /** The tiles dug into a canal (canal.ts): "x,y" -> level of the water. They are water for every rule. */
  canals?: Record<string, number>;
  /** The ground eased along the canals: "x,y" -> its level in `earth` before, or null: the map's. */
  banks?: Record<string, number | null>;
  /** Times each tile without a path was walked (with `settings.trailSteps`). */
  wear?: Record<string, number>;
  robots?: Citizen[];
  /** The mayor who lays the streets (cityMayor/); absent: never called. */
  mayor?: MayorState;
  /** The roads being laid tile after tile (roads/works.ts); absent: none. */
  roadWorks?: RoadWorks;
}

// ---------- the world, as the page sees it ----------

/** What the rules may ask the page's world. Optional: without it, the checks that need it pass. */
export interface WorldView {
  /** The plants within `radius` tiles of (x, y), alive or not (the rules skip the ones taken). */
  near?(x: number, y: number, radius: number): { x: number; y: number; sheet: string; label: string; n?: number }[];
  /** The view this one was made from (`withFarm`), the same from one step to the next: for who keeps what the map says. */
  readonly map?: WorldView;
  /** The pieces a plant of the map holds when it has its own number (an ore tile), or undefined: the rule's. */
  amount?(x: number, y: number): number | undefined;
  /** A reason (a text) when the cells cannot be built on (water, slope...), or null. */
  blocked?(cells: Point[]): string | null;
  /** The tiles among `tiles` that are water (a path there needs the bridge research). */
  water?(tiles: Point[]): Point[];
  /** Snow lies round this point: a page that gives it starts no new game there (startSpot.ts). */
  cold?(p: Point): boolean;
  /** The tiles among `tiles` a boat can sail, anywhere on the map (waterway.ts). */
  navigable?(tiles: Point[]): Point[];
  /**
   * The earthwork a line of `kind` needs along `tiles` (grade.ts). Only a page that grades its land gives it:
   * without it a path follows the ground as it is.
   */
  grade?(kind: PathKind, tiles: Point[], s: GameState, opts?: GradeOptions): Grade;
  /** The land as a growing building reads it (growing.ts). */
  growLand?(s: GameState): GrowGround;
  /** What a ground tool does on `tiles` (terraform.ts). `level`: a flattening's aim. `keep`: more tiles that never move. */
  ground?(tool: GroundTool, tiles: Point[], s: GameState, level?: number, keep?: (x: number, y: number) => boolean): GroundPlan;
  /** The flat plot of a building on `cells`, turned `r` (plot.ts). With it, the slope is judged here, not by `blocked`. */
  plot?(cells: Point[], s: GameState, r?: number): Plot;
  /** Why no village can stand at this place, or null (plot.ts `gradeTown`). */
  town?(site: Point, s: GameState): string | null;
  /** Where one trades with this village, when its buildings stand (generator/map/lands/villageSite.ts). */
  tradeAt?(id: string): Point | null;
  /** The canal dug (`on`) or filled along `tiles` (canal.ts). Only a page that grades its land gives it. */
  canal?(tiles: Point[], s: GameState, on: boolean): CanalPlan;
}
