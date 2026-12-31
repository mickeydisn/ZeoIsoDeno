/** Types of the game state, and of the world view the page gives the rules. */

import type { History } from "../history/types.ts";
import type { Atlas } from "../mayor/see/atlas.ts";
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
import type { OutpostPlace, TradeRoute } from "../trade/types.ts";
import type { CitizenDay, LifePlaced, LifeState } from "./life.ts";
import type { WorldState } from "./world.ts";
import type { Belt } from "./rulesGoals.ts";
import type { PathKind, PathTile, Point, Stack } from "./shared.ts";
import type { GroundTool } from "../work/toolKinds.ts";


export interface Inventory {
  size: number;
  slots: Stack[];
}

/** Why something does not work now: a code of `texts` and the numbers it names. */
export interface Why {
  code: string;
  vars?: Record<string, string | number>;
}

/** Only what differs from the normal is kept. priority 2 is served first; stopAt starts again 10 % lower. */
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
  recipes?: string[];
}

/** What `configure` asks for: only what is given changes; null or the normal value clears it. */
export interface BuildConfSet {
  recipes?: string[];
  off?: boolean;
  priority?: 0 | 1 | 2;
  /** A storage; null: normal again. */
  flow?: "in" | "out" | null;
  only?: string[] | null;
  keep?: Record<string, number> | null;
  stacks?: Record<string, number> | null;
  stopAt?: number | null;
  stopAts?: Record<string, number | null>;
  crew?: number | null;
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
  /** Built beside water: its quarter is the water side (quarters.ts). */
  shore?: true;
  /** The tool (item id) the workers of this post were given (see tools.ts). */
  gear?: string;
  stopped?: string[];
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
  progress: number;
  built: boolean;
  /** Depot: what it holds. Workshop: the output. */
  store: Stack[];
  input: Stack[];
  /** The by-product heaps of a workshop with `byCap`. */
  by?: Stack[];
  worker: number | null;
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
  supply: number | null;
  /** Post: why no plant can be taken now ("plants_regrow" or "plants_gone"). Absent: it can work. */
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
  | "work"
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
  route: Point[];
  leg: number;
  timer: number;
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
  /** Of `produced`, what the villages gave: nobody here made it. */
  traded?: Record<string, number>;
  recent: LogEntry[];
}

/** `paid`: taken when queued, given back on cancel. `owed`: made by an earlier craft, taken when this one starts. */
export interface Job {
  recipe: string;
  t: number;
  paid: Stack[];
  owed: Stack[];
}

export interface ResearchRun {
  unlock: string;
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
  /** The quarter plans kept by the player (quarters/plans.ts). */
  plans?: QuarterPlan[];
  calm?: boolean;
  /** The pack of the evening (wolves.ts): the day, the pen it is heard near, `done` once the night has fallen. */
  wolves?: { day: number; pen: number; done?: boolean };
  /** Number of the last visit answered (visits.ts). */
  visited?: number;
  /** Progress of the current outing, and the last age a plan was found in one (outings.ts). */
  outing?: { n: number; done: number };
  plansFound?: number;
  version: number;
  world: { id: string; arrival: Point };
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
  tools: string[];
  placed: Placed[];
  nextId: number;
  /** Plants taken: "x,y" -> the game time they are back, or null: never. */
  harvested: Record<string, number | null>;
  hits: Record<string, number>;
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
  queue: Job[];
  research: ResearchRun | null;
  /** Researches put aside for another one: the pieces they had already used, by research. Nothing is lost. */
  kept?: Record<string, Record<string, number>>;
  stats: Stats;
  /** What was done and made since the start (history/). Absent until the first step of an older save. */
  history?: History;
  done: string[];
  // The orders of the capsule: these fields are absent until the player takes a first order.
  /** The order taken: how many seconds its pace has held in a row. */
  order?: { id: string; held: number };
  offer?: string[];
  ordersDone?: string[];
  /** Plans turned down (three for each offer refused): kept for a later "no plan at all" challenge. */
  plansRefused?: number;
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
  noGrowth?: boolean;
  /** The last meal had to take food that a workshop or the rocket was waiting for. */
  famine?: true;
  /** After the rocket (planets.ts): the planet played (absent: home) and the other worlds, frozen. */
  planet?: string;
  worlds?: Record<string, GameState>;
  /** The second flag is planted on this world. */
  flag?: true;
  /** Plants a nursery put in the ground: "x,y" -> { game time they are grown, what they are }. Wild plants are not here. */
  planted?: Record<string, { t: number; sheet: string; label: string }>;
  /** Pieces over each path tile, "x,y" -> [pieces, time], fading out over `windowSeconds`. */
  traffic?: Record<string, [number, number]>;
  /** The deliveries of the carriers in the last minute: which relay, how many pieces. */
  trips?: { t: number; relay: number; n: number }[];
  // machines: all absent until the game has one
  belts?: Belt[];
  mono?: Mono;
  /** Tiles "x,y" painted by the player: a number of COATS (terraform.ts). Looks only. */
  paint?: Record<string, number>;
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
  /** The land explored once (mayor/see/atlas.ts); absent: not yet. Replaced, never changed in place. */
  atlas?: Atlas;
  /** The roads being laid tile after tile (roads/works.ts); absent: none. */
  roadWorks?: RoadWorks;
}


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
  /** Only a page that grades its land gives it (grade.ts). */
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
  /** The outpost of a village once it stands (generator/map/lands/villageSite.ts): null before. */
  outpostAt?(id: string): OutpostPlace | null;
  /** The canal dug (`on`) or filled along `tiles` (canal.ts). Only a page that grades its land gives it. */
  canal?(tiles: Point[], s: GameState, on: boolean): CanalPlan;
}
