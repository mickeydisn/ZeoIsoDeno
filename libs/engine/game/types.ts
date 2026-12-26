/**
 * The types of the game rules: what a rules file says (Rules), what a game
 * is at one moment (GameState), what the player asks (Action) and what the
 * rules answer (GameEvent).
 *
 * Pure and browser-safe: no DOM, no Deno, nothing but data. Every type here
 * is plain JSON, so a state can be saved and an action sent to a worker.
 *
 * Positions use the tile coordinates of the map (x, y). A citizen's position
 * is continuous (a tile and a fraction): the page only draws it.
 * Text shown to the player lives in the rules file (`texts`, item names),
 * in French; the code only knows codes like "bag_full".
 */

import type { GroundBack, GroundPlan, GroundTool } from "./terraform.ts";
import type { GrowAnswer, GrowAsk, GrowPart, GrowsDef, GrowState } from "./growTypes.ts";
import type { GrowGround } from "./growing.ts";
import type { CanalPlan } from "./canal.ts";
import type { DayRules } from "./dailyLife.ts";
import type { Grade, GradeOptions } from "./grade.ts";
import type { Plot } from "./plot.ts";
import type { BuildLevel, LevelCost, LevelRules } from "./levels.ts";
import type { Rail, RailOp } from "./trainTypes.ts";
import type { Sailing } from "./sailing.ts";
import type { PATH_KINDS } from "./roads.ts";
// life systems (difficulty, weather, night, needs, ghosts, prefabs)
import type { CitizenDay, DifficultyDef, LifeAction, LifeEvent, LifePlaced, LifeSettings, LifeState, PrefabDef, Seats, SkillDef, WeatherRules } from "./lifeTypes.ts";

/** A path tile in the state: `true` is planks (every path of an older save). */
import type { WorldAction, WorldBuildDef, WorldEvent, WorldRules, WorldSettings, WorldState } from "./worldTypes.ts";
export type PathTile = true | "earth" | "gravel" | "stone" | "flagstone" | "asphalt" | "rail" | "erail" | "strap" | "belt";
export type PathKind = "earth" | "planks" | "gravel" | "stone" | "flagstone" | "asphalt" | "rail" | "erail" | "strap" | "belt";

export interface Point {
  x: number;
  y: number;
}

/** `n` pieces of the item `id`. */
export interface Stack {
  id: string;
  n: number;
}

// ---------- the rules file ----------

/** A thing the player can carry. A tool is owned, not stacked: it takes no slot of the bag. */
export interface ItemDef {
  /** Its age, when the file says it: it wins over the worked out one (`itemAge`). */
  age?: number;
  /** The age of the phase file that first defines it: set when the files are merged, never written. */
  fileAge?: number;
  /** The work this tool does on the ground (terraform.ts). */
  ground?: GroundTool[];
  id: string;
  /** Shown to the player. */
  name: string;
  /** Pieces per slot of the bag. */
  stack: number;
  tool?: boolean;
  /** A tool's work: its family, its tier, how much faster, and its extra (see tools.ts). */
  use?: { family: ToolFamily; tier: number; speed: number; more?: number; reach?: number };
  /** Colour of the item on screen (#RRGGBB): the load, the pile, the icon, the counter. */
  color?: string;
}

export type ToolFamily = "axe" | "pickaxe" | "knife" | "hammer" | "shovel";

/** "hand" (anywhere) or the id of a build with role "table" (the player stands near it). */
export type CraftPlace = string;

export interface Recipe {
  id: string;
  name: string;
  at: CraftPlace;
  in: Stack[];
  out: Stack;
  /** Time to make one, in game seconds. */
  seconds: number;
  /** A research (unlock id) that opens this recipe. */
  needs?: string;
  /** Another way to get an item of the main chain: never made by itself as an ingredient. */
  optional?: true;
}

/**
 * What a gesture on a plant gives. A rule matches a Voxel Environment sheet
 * (VoxTree, VoxRock, VoxFlower) and, when `label` is set, one asset label. A
 * label ending with `*` matches every label that starts the same way. The most
 * precise rule wins: exact label, then the longest `prefix*`, then the sheet.
 */
export interface HarvestRule {
  sheet: string;
  label?: string;
  /** What the whole plant gives, over all its gestures. null: nothing to take here (cactus). */
  gives: Stack | null;
  /**
   * A second thing the same plant holds (the resin of a pine): the hand gets it too when the plant falls. A post of
   * this item takes it instead of `gives`, `n` pieces a plant, and with `regrow` the plant is back after that for
   * such a post, a wild one too (a tap does not fell the tree).
   */
  also?: { id: string; n: number; regrow?: number };
  /** Gestures needed with the bare hand. */
  hits: number;
  /** Seconds before the plant is back. null: it never comes back. */
  regrow: number | null;
  /**
   * Seconds before the plant is back when it is a WILD one (not planted by a nursery), or null: a wild plant
   * cut never comes back; only the ones a nursery planted do (`regrow`). Absent: `regrow` for both.
   */
  wild?: number | null;
  /** Something more the last gesture gives once the research `needs` is done (the seeds of a cut tree), while the village holds fewer than `most`. */
  bonus?: { id: string; n: number; needs: string; most?: number };
  /** A small surprise: one plant in `every` also gives this. */
  find?: { id: string; n: number; every: number };
  /**
   * The family of tools (named by one of its items) that makes it faster. With `tier`, only tools
   * of that tier or more count. An item without `use`: own it, gestures divided by `speed`.
   */
  tool?: { item: string; speed: number; tier?: number };
}

export type BuildRole =
  | "decor" // gives appeal: citizens arrive sooner
  | "table" // a craft station
  | "fire" // light, attracts citizens
  | "home" // houses citizens
  | "depot" // stock where carriers drop
  | "post" // an extractor: a citizen works there
  | "totem" // the end of an age
  | "house" // a later house (age 2): houses citizens
  | "workshop" // turns inputs into outputs; a citizen works there, carriers feed it
  | "relay" // the base of the carriers: `porters` citizens take their job here
  | "school" // a master teaches: it eats the vials of the research in progress
  | "nursery" // its people plant `planter.item` seeds in the free cells around it (trees, wheat)
  | "launchpad" | "other";

/** A nursery: it eats one `item` (taken from the reserves) per plant and plants it in the free cells of its zone. */
export interface PlanterDef {
  /** The seed eaten (an item). */
  item: string;
  /** The plant that grows: a harvest rule is found with this sheet and label. */
  sheet: string;
  label: string;
  /** Plants put in the ground per minute. */
  perMin: number;
  radius: number;
  /** Seconds a seed takes to become a plant that can be cut (the seasons will change it later). */
  grow: number;
  /** A field: it follows the weather and stops in winter (from `settings.needsFrom`). */
  winterStop?: boolean;
}

/** A post that a citizen works at: picks `item` from the plants around it. */
export interface ExtractorDef {
  /** The plants that count: those whose harvest rule gives `item`. */
  item: string;
  /** Nominal speed while gathering, items per minute. */
  perMin: number;
  /** Pieces a minute that wild plants give back by themselves once none is left in reach (absent: never). */
  regrowPerMin?: number;
  /** Ore: pieces a minute that a worked-out seam still gives, for ever, in small pockets (absent: the mine is dead). */
  restPerMin?: number;
  /** How many plants of that kind must be alive within `radius` tiles. */
  need: number;
  radius: number;
  /** Only the plants whose label starts with this count (a quarry: the tiles of a stone vein, not the loose rocks). */
  vein?: string;
  /** Text code of the refusal when too few plants stand around (default "few_trees"). */
  fewCode?: string;
}

/**
 * A workshop turns inputs into outputs. One citizen works there (`Placed.worker`); the carriers
 * of a relay bring the inputs from a reserve and take the outputs back to a reserve (the player
 * can also do it by hand with `deposit` and `take`). It starts a batch only when every input is
 * there and the output stock has room; the inputs are used at the start of the batch.
 */
export interface WorkshopDef {
  in: Stack[];
  out: Stack[];
  seconds: number;
  /** Max pieces waiting: of each input item (`inCap`), and in the whole output stock (`outCap`). */
  inCap: number;
  outCap: number;
  /** A worked table part: `outCap` counts for each product apart (tableWork.ts). */
  each?: true;
  /** By-products: when set, the outputs after the first have their own heap, `byCap` pieces of each at most. */
  byCap?: number;
  /** An extra input, never required: `n` of `item` (a by-product) replace one piece of the input `saves`. */
  aux?: { item: string; n: number; saves: string };
}

/**
 * A school: one master works there (like a workshop). It holds up to `inCap` vials of each colour
 * (the player or the carriers of a relay bring them) and uses one every `seconds` for the research
 * in progress.
 */
export interface SchoolDef {
  seconds: number;
  inCap: number;
}

/** A building that makes the workshops around it faster (a water wheel): `bonus` 0.5 = 50 % faster, within `radius` tiles. */
export interface BoostDef {
  radius: number;
  bonus: number;
  /** Only these builds are made faster (a fence helps the animal pen); absent: every workshop. */
  only?: string[];
}

/** A pen or a stable: what beasts live in it, how many, and how they come (herds.ts). */
export interface HerdDef {
  /** The kind, as the wild herds and the drawing call it. */
  kind: string;
  name: string;
  max: number;
  /** Batches of its workshop before a beast is born (0: they do not multiply). */
  every: number;
  /** The price of a pair, and how far around a wild one can be caught. */
  buy: Stack[];
  radius: number;
}

/** A stable: the carriers of the relays within `radius` tiles carry `load` more and go `speed` faster (0.5 = 50 %). */
export interface HaulDef {
  radius: number;
  load: number;
  speed: number;
}

/** A sign the town totem shows (totem.ts): a banner of this colour once one of these builds is open. */
export interface TotemSign {
  id: string;
  banner: string;
  builds: string[];
}

export interface BuildDef extends WorldBuildDef {
  /** Made by tableWork.ts, never written: the workshop of this craft table as a worked part of a growing building. */
  tableOf?: string;
  /** Never offered to place: a build of before kept for the saves, or one that only works as a part of a growing building. */
  hidden?: true;
  /** A build of before: the one that took its place. What asks for that one (a quest, the tutorial) is done with this one too. */
  countsAs?: string;
  /** A growing building (growing.ts): what the player may order to make it larger. */
  grows?: GrowsDef;
  id: string;
  name: string;
  /** The id of its generator-building config, and of its Voxel Building look (for the page). */
  building: string;
  look: string;
  cost: Stack[];
  role: BuildRole;
  /** Shown in the build menu from this age on. */
  age: number;
  /** Seconds the player holds E to build it by hand. */
  seconds: number;
  houses?: number;
  /** Who lives in its own beds (absent: villagers), and of what age (absent: its `age`). See dwellers.ts. */
  dweller?: Dweller;
  dwellerAge?: number;
  /** Relay: how many citizens work as carriers from it. */
  porters?: number;
  /** How many citizens can work here at once (a post, a workshop, a school; a relay: its `porters`). Default 1. */
  places?: number;
  extractor?: ExtractorDef;
  planter?: PlanterDef;
  workshop?: WorkshopDef;
  school?: SchoolDef;
  herd?: HerdDef;
  haul?: HaulDef;
  /** Makes the workshops near it faster. */
  boost?: BoostDef;
  /** Once built, the camp is this many % more attractive: the next citizens arrive that much sooner. */
  appeal?: number;
  /** Only beside water (the page says which tiles are water). */
  needWater?: boolean;
  /** Total pieces the depot holds. */
  capacity?: number;
  /** A storage whose base places only hold items of this age (`itemAge`). Absent: any item. */
  storeAge?: number;
  /** A research building: its reserve is an archive that takes these things only. */
  archive?: string[];
  /** A shop of the paved street: it takes people without work (street.ts). */
  shop?: "cafe" | "news" | "theatre";
  /** A great work that opens only after the feast of the town: its points (street.ts). */
  fete?: number;
  /** At most this many may be placed. */
  max?: number;
  /** Once built, the age becomes this. */
  ageUp?: number;
  /** The town hall: a click on it, built, opens the window of the town. It changes nothing in the game. */
  townHall?: boolean;
  /** People gather round it: newcomers come while one stands. The role "fire" is one by itself (arrivals.ts). */
  fire?: boolean;
  /** People sit, eat or rest there (dailyLife.ts). A part of a growing building: `n` for each unit grown. */
  seats?: Seats;
  /** Built, it can be set elsewhere for free (move.ts). */
  movable?: boolean;
  /** A monument of an age that may still be taken down once built: the age stays (move.ts). */
  removable?: boolean;
  /** A monument: the work is cut in stages. Only the first stage is paid at the placing; the next ones when the work reaches them (`cost` is the total). */
  stages?: { name: string; cost: Stack[] }[];
  /** A monument goes near the camp: a built `of` (a build id) within `radius` tiles. */
  near?: { of: string; radius: number };
  /** The town totem: the signs it wins with the town (totem.ts). */
  signs?: TotemSign[];
  /** A monument lasts: the posts and the workshops within `radius` tiles work `bonus` faster (0.15 = 15 %). It adds up with the other monuments. */
  aura?: { radius: number; bonus: number };
  /** A rite every `every` seconds once built (an event for the page: bell, smoke, gathering). */
  rite?: { every: number };
  /**
   * A wreck (the capsule): placed at the start of a game, free. The player works on it like on a site,
   * and when the work is done it goes away and the bag takes these pieces.
   */
  salvage?: Stack[];
  // machines
  /** Gives or needs power on a grid; a generator may burn `fuel` or work with the `sun` (see power.ts). */
  power?: { gives?: number; needs?: number; grid: "steam" | "electric"; fuel?: { item: string; perMin: number }; radius?: number; sun?: true };
  /** An electric pole: the buildings within `radius` of it are on its network. */
  pole?: { radius: number };
  /** An arm the player places: it moves pieces from the tile behind to the tile in front (see arms.ts). */
  arm?: true;
  /** A relay whose carriers are robots, not citizens (see robots.ts). */
  robots?: true;
  /** The builds this one may become, and those it may become once its vein is empty (see upgrade.ts). */
  upgrades?: string[];
  /** Levels 2 and 3, written by the reader (levels.ts). */
  levels?: BuildLevel[];
  reconvert?: string[];
  /** Life: gives light at night to the posts and workshops within `radius` tiles. */
  light?: { radius: number };
}

export type Condition =
  | { type: "produced"; item: string; n: number }
  | { type: "crafted"; recipe: string; n: number }
  | { type: "built"; build: string; n: number }
  /** `n` units are grown on one growing building of this build (of one kind of part, when `kind` says one). */
  | { type: "grown"; build: string; n: number; kind?: string }
  | { type: "population"; n: number }
  | { type: "employed"; n: number }
  | { type: "unlocked"; unlock: string }
  /** A hand harvest of this ore was refused once: the player touched it and learned it exists. */
  | { type: "seen"; item: string }
  | { type: "age"; n: number }
  /** No wreck of this build is left to search (also true in a game that never had one: an old save). */
  | { type: "salvaged"; build: string }
  /** `n` stages of a monument in stages are finished (all of them once it is built): a goal on the way to a great work. */
  | { type: "stage"; build: string; n: number }
  /** `n` tiles of canal are dug; a high bridge stands, with this many tiles over the water (canal.ts, grade.ts). */
  | { type: "canal"; n: number }
  | { type: "highBridge"; n: number }
  /** A beacon stands on `n` other worlds (planets.ts). */
  | { type: "flags"; n: number }
  /** A train passes over the great viaduct. Nobody waits for it: true too from `age` on, or once the objective `past` is done (an older save). */
  | { type: "viaductTrain"; age: number; past?: string }
  | { type: "rate"; item: string; perMin: number }
  /** Every item of `items` is brought in by a building at `perMin` or more (the camp works alone). */
  | { type: "automated"; items: string[]; perMin: number };

/** The three lines of objectives. */
export type ObjectiveLine = "minute" | "long" | "phase" | "grow";
export const OBJECTIVE_LINES: readonly ObjectiveLine[] = ["minute", "long", "phase", "grow"];

export interface ObjectiveDef {
  /** Only on this planet (absent: home). */
  planet?: string;
  id: string;
  line: ObjectiveLine;
  /** Shown to the player. */
  text: string;
  when: Condition;
  /** The objective shown after this one, in the same line. */
  next?: string;
}

export interface UnlockDef {
  id: string;
  name: string;
  text: string;
  /** The vials of the research: used one at a time while it runs (Ama takes them from the bag, a school from its stock). */
  cost: Stack[];
  /** Kept for the editors. The pace comes from `settings.teachSeconds` and from each school's `school.seconds`. */
  seconds: number;
  /** The research may be started from this age on. */
  age?: number;
  /** What it changes: the carrier's load, the player's bag, builds that become available. */
  effects: {
    /** The brush of the ground tools reaches this many tiles across. */
    brush?: number;
    /** These tools are owned as soon as it is known: nothing to make. */
    tools?: string[];
    /** Second towns may be founded (towns.ts). */
    towns?: boolean;
    carry?: number;
    bag?: number;
    builds?: string[];
    /** Citizens walk this much faster (0.4 = 40 % more). */
    walk?: number;
    /** Posts work this much faster (0.5 = 50 % more). */
    posts?: number;
    /** Paths may cross water: this many wood per tile of water (given back when the tile is erased). */
    bridge?: number;
    /** These items (ores) cannot be picked, nor mined, before this research is done. */
    ores?: string[];
    /** Every home and house holds this many more citizens. */
    houses?: number;
    /** A fed village (one `item` per citizen eaten each `settings.mealSeconds`) works `bonus` faster (0.25 = 25 %). */
    fed?: { item: string; bonus: number; slow?: number };
    /** A path crosses at most this many tiles of water in one go (replaces `settings.bridgeMax` when larger). */
    bridgeMax?: number;
    /** The citizens who help on the building sites work this many times faster (2 = twice) and come from farther. */
    builders?: number;
    /** The quarter plan: the action `stamp` copies buildings and their paths elsewhere. */
    stamp?: boolean;
  };
  /** Researches that must be done first. */
  needs?: string[];
  /** Builds that must be available (their age reached, their own research done) before this research. */
  needsBuilds?: string[];
  /** One of `needsBuilds` is enough (a group of workshops); everything in `needs` is still asked. */
  needsAny?: boolean;
  /**
   * The researches drawn in its frame that it does not ask for: each one opens its pieces (`GrowKind.unlock`) or brings
   * an upgrade, before or after. No rule waits for them.
   */
  group?: string[];
  /** Life: a production milestone. The research is given by itself once this holds. */
  auto?: Condition;
}

/**
 * An order of the capsule, optional: keep making `perMin` of `item` a minute for `seconds` in a row.
 * The reward is one "plan of the future" out of three: a research given at once, drawn from `plans`.
 */
export interface OrderDef {
  id: string;
  /** Shown to the player. */
  text: string;
  /** The order is offered from this age on. */
  age: number;
  item: string;
  /** What the buildings must bring in, per minute (measured as in the flow view). */
  perMin: number;
  /** How long the pace must hold without falling, in game seconds. */
  seconds: number;
  /** The researches the three plans are drawn from. */
  plans: string[];
}

export interface AgeDef {
  id: number;
  name: string;
  /** Shown when the age starts. */
  text: string;
  /** Radius in areas of the map revealed around the camp (fog.ts). */
  reveal?: number;
}

/** The numbers that are not about one item or one build. */
export interface Settings extends WorldSettings, LifeSettings {
  /** Tiles of one car of a train (2 by default): a game that draws its trains bigger passes more. */
  carTiles?: number;
  /** People without work help by themselves, in a game that has it (off when absent, see lively.ts). */
  lively?: { sites: number; reach: number; walk: number; day?: DayRules };
  /** The button held on a workshop makes it go faster (off when absent, see handHelp.ts). */
  handHelp?: { times: number; hold: number };
  bagSize: number;
  /** Tiles from the player to a plant, to a depot, to a build site. */
  harvestReach: number;
  placeReach: number;
  tableReach: number;
  workReach: number;
  /** Seconds of a gesture on a plant. */
  gestureSeconds: number;
  /** Citizens: tiles per second, load carried, seconds of the drop. */
  citizenSpeed: number;
  /** The kinds of path: walking speed, cost per tile, age (see roads.ts). */
  pathKinds: typeof PATH_KINDS;
  carry: number;
  dropSeconds: number;
  /** A citizen arrives this long after a fire and a free bed exist (the first), then every ...(the next). */
  arrivalFirst: number;
  arrivalEvery: number;
  /** The most the appeal of the camp may take off `arrivalEvery` (0.3 = 30 %). */
  appealCap: number;
  /** A citizen appears at most this far from its home, on the line to the map edge. */
  arrivalDistance: number;
  /** The "last minute" of the statistics. */
  windowSeconds: number;
  /** A path laid in one go crosses at most this many tiles of water. */
  bridgeMax: number;
  /** High bridges and canals, in a game that has them (off when absent): the research or age asked, the price of a tile. */
  highBridge?: { needs?: string; cost: Stack[] };
  /** The building whose middle row is a rail bridge, this many levels over its plot; a train whose way goes over it runs faster by the share `trains` (viaduct.ts). */
  viaduct?: { build: string; deck: number; trains?: number };
  canal?: {
    age: number;
    /** From this age a canal may be 2 or 3 tiles wide. */
    wideAge: number;
    cost: Stack[];
    /** Asked besides for each level dug below the first. */
    deep: Stack[];
  };
  /** Ama takes one vial from the bag every this many seconds, even with no school. */
  teachSeconds: number;
  /** A fed village eats once every this many seconds. */
  mealSeconds: number;
  /** Real minutes of one day, days of one month, the hour the game starts at, and how much slower plants grow back in winter (1.6 = 60 % longer). */
  dayMinutes: number;
  monthDays: number;
  /** 1 January to 12 December. */
  startMonth: number;
  startHour: number;
  winterRegrow: number;
  monthNames: string[];
  /** Spring, summer, autumn, winter. */
  seasonNames: string[];
  names: string[];
  // machines
  /** An upgrade or a reconversion gives back this share of the old cost. */
  upgradeBack: number;
  /** Pieces of fuel a generator holds; pieces a minute of a belt; the power a belt takes from its grid. */
  fuelCap: number;
  beltPerMin: number;
  /** An underground belt hides at most this many tiles. */
  underMax: number;
  beltPower: number;
  /** A tile walked this many times without a path becomes a dirt path (absent: never). */
  trailSteps?: number;
}

/** A line of belt, from the first tile drawn to the last; `acc`: the part of a piece not moved yet. */
export interface Belt {
  tiles: string[];
  /** The tiles of the line that go under a building, a path or a rail (tunnels.ts). */
  under?: string[];
  acc: number;
  /** What it carries now, or last carried. */
  item?: string;
  /** The pieces riding it, the front one first (beltLine.ts). */
  line?: BeltPiece[];
  /** A line with a branch: the next piece goes straight on. */
  turn?: boolean;
}

/** One piece on a belt: the item, and its position in tiles from the start of the line. */
export type BeltPiece = [item: string, at: number];

export interface Rules extends WorldRules {
  // life systems
  difficulties?: DifficultyDef[];
  skills?: SkillDef[];
  levels?: LevelRules;
  levelCosts?: LevelCost[];
  weather?: WeatherRules;
  prefabs?: PrefabDef[];
  /** The orders of the capsule (a file without them has none). */
  orders?: OrderDef[];
  version: number;
  description: string;
  /** The age a new game starts in. */
  age: number;
  ages: AgeDef[];
  settings: Settings;
  items: ItemDef[];
  recipes: Recipe[];
  harvest: HarvestRule[];
  builds: BuildDef[];
  objectives: ObjectiveDef[];
  unlocks: UnlockDef[];
  /** Text shown to the player, by code. `{item}`, `{need}`... are replaced. */
  texts: Record<string, string>;
  /** How a new game starts: a wreck beside the player (see `BuildDef.salvage`). Absent: nothing around. */
  start?: { wreck?: { build: string; dx: number; dy: number } };
}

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
  /** A growing building: what it has grown, and its order (growing.ts). */
  grow?: GrowState;
  /** A working part of a growing building. */
  part?: GrowPart;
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

export interface GameState extends WorldState, LifeState {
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
  /** Stations and trains. */
  rail?: Rail;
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
}

// ---------- the world, as the page sees it ----------

/** What the rules may ask the page's world. Optional: without it, the checks that need it pass. */
export interface WorldView {
  /** The plants within `radius` tiles of (x, y), alive or not (the rules skip the ones taken). */
  near?(x: number, y: number, radius: number): { x: number; y: number; sheet: string; label: string; n?: number }[];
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
  /** Where one trades with this village, when its buildings stand (generator/map/villageSite.ts). */
  tradeAt?(id: string): Point | null;
  /** The canal dug (`on`) or filled along `tiles` (canal.ts). Only a page that grades its land gives it. */
  canal?(tiles: Point[], s: GameState, on: boolean): CanalPlan;
}

// ---------- actions and events ----------

export type Action =
  | { type: "calm"; on: boolean }
  | { type: "stock"; id: number; how: "catch" | "buy" }
  | { type: "search"; n: number } // on the spot of an outing (outings.ts)
  | { type: "visit"; n: number } // says yes to a visitor (visits.ts)
  | { type: "declineVisit"; n: number } // says no: the visitor goes at once
  /** Take a boat at the shore, leave it (sailing.ts). */
  | { type: "embark" }
  | { type: "land" }
  | WorldAction // fog, parts, villages, towns, launch (worldTypes.ts)
  | LifeAction
  | { type: "move"; x: number; y: number }
  /** A growing building: its whole order anew, and the generator's answer to `growReady` (growing.ts). */
  | { type: "growOrder"; id: number; units: { kind: string; n: number }[] }
  | { type: "grown"; id: number; answer: GrowAnswer }
  /** The units to take back together, by their places in the list of units grown (none: those not taken out yet stay). */
  | { type: "growRemove"; id: number; units: number[] }
  /** One gesture of a ground tool (terraform.ts), and its undo. */
  | { type: "ground"; tool: GroundTool; tiles: Point[]; level?: number; coat?: number }
  | ({ type: "groundBack" } & GroundBack)
  | { type: "harvest"; x: number; y: number; sheet: string; label: string; near?: { x: number; y: number; sheet: string; label: string }[] }
  | { type: "equip"; id: number }
  /** The bag gives what it can to a building site (siteStatus.ts). */
  | { type: "siteBring"; id: number }
  /** The site comes before the others, or no more (`Placed.first`). */
  | { type: "siteFirst"; id: number; on: boolean }
  /** An improvement that waits for its materials (rise.ts): the bag gives, or it is taken back. */
  | { type: "riseBring"; id: number }
  | { type: "riseCancel"; id: number }
  | { type: "levelUp"; id: number }
  | { type: "levelUpAll"; build: string }
  | { type: "craft"; recipe: string; n?: number }
  | { type: "cancel"; index: number }
  | { type: "place"; build: string; x: number; y: number; r: number; cells: Point[]; plan?: boolean }
  | { type: "work"; id: number; dt: number }
  /** Sets a building: see BuildConfSet. A setting that does not fit the building is refused. */
  | { type: "configure"; id: number; set: BuildConfSet }
  /** Sends this citizen to work at `post` (a post, a workshop, a school, a relay): it keeps that job (`pinned`). */
  | { type: "assign"; citizen: number; post: number }
  /** Takes the citizen off its job; it goes home and the automatic choice may give it another. */
  | { type: "free"; citizen: number }
  /** `n` (1) inhabitants of the home `id`, of this kind or any, move elsewhere or leave; their beds close (homes.ts). */
  | { type: "sendAway"; id: number; kind?: Dweller; n?: number }
  /** Takes a building back: its cost and what it holds return to the bag. */
  | { type: "dismantle"; id: number; earth?: [number, number, number | null][]; remote?: boolean; lose?: boolean } // earth: ground given back (undo); remote, lose: takeDown.ts
  /** `kind` (when laying): the dirt track by default; a better one improves the tiles that are worse. */
  | ({ type: "rail" } & RailOp)
  | { type: "path"; tiles: Point[]; on: boolean; kind?: PathKind; high?: boolean; earth?: [number, number, number | null][] } // high: on a high bridge; earth: ground given back (undo)
  | { type: "canal"; tiles: Point[]; on: boolean; high?: boolean } // digs or fills; high: the lines crossed rise on high bridges
  /** The quarter plan: copies these buildings (and the path tiles around them) `dx`, `dy` tiles away, as building sites. */
  | { type: "stamp"; ids: number[]; dx: number; dy: number }
  | { type: "research"; unlock: string }
  /** Puts a research in the line of the next ones (at most 5). */
  | { type: "study"; unlock: string }
  /** Takes the research at `index` out of the line (nothing is lost: it had used nothing). */
  | { type: "unstudy"; index: number }
  /** Moves a research of the line to another place of the line. */
  | { type: "restudy"; from: number; to: number }
  /** Stops the research running: the vials it had used come back to the bag. */
  | { type: "stopResearch" }
  | { type: "deposit"; id: number; item: string; n: number }
  | { type: "take"; id: number; item: string; n: number }
  | { type: "tick"; dt: number }
  /** Takes an order of the capsule (one at a time). */
  | { type: "takeOrder"; order: string }
  /** Puts the order aside: the time held is lost, nothing else. */
  | { type: "dropOrder" }
  /** Keeps one of the plans offered. */
  | { type: "choosePlan"; plan: string }
  /** Turns down all the plans offered: the order stays fulfilled, nothing is given. */
  | { type: "refusePlans" }
  // machines (`cells`: the new footprint, when the building needs another one)
  | { type: "growth"; on: boolean }
  | { type: "city"; give: boolean }
  /** Exchanges people of `id` with others whose home is of the age of its trade: no place is left empty, and those the player sent stay (jobs.ts). */
  | { type: "bestCrew"; id: number }
  | { type: "upgrade"; id: number; build: string; cells?: Point[] }
  /** A movable monument, set elsewhere. `back`: undone, with the earth to give back. */
  | { type: "moveMonument"; id: number; x: number; y: number; r: number; cells: Point[]; back?: boolean; earth?: [number, number, number | null][] }
  | { type: "reconvert"; id: number; into: string; cells?: Point[] };

export type GameEvent =
  | { type: "wolvesNear"; id: number }
  | { type: "wolvesCame"; id: number; lost: boolean }
  | { type: "beastsIn" | "beastBorn"; id: number; heads: number }
  | { type: "outingDone"; kind: "wreck" | "hunt" | "lost" | "storm" | "seam" | "star"; item: string; n: number; plan?: string }
  | { type: "visitDone"; kind: "wish" | "trade" | "gift"; item: string; n: number }
  | WorldEvent // worldTypes.ts
  | LifeEvent
  | { type: "refused"; action: Action["type"]; reason: string; text: string }
  /** One gesture on a plant: what it gave, and whether the plant is now gone. */
  | { type: "found"; item: string }
  | { type: "gesture"; x: number; y: number; item: string; n: number; done: boolean; regrow: number | null }
  /** Plants that came back. */
  | { type: "regrown"; tiles: Point[] }
  /** A nursery put a seed in the ground at (x, y): the plant can be cut from the game time `t`. */
  | { type: "planted"; x: number; y: number; sheet: string; label: string; t: number }
  /** A post took one piece from a plant (the plant is `done`: gone until `regrow`). */
  | { type: "plantTaken"; post: number; x: number; y: number; item: string; done: boolean; regrow: number | null }
  | { type: "gain"; item: string; n: number }
  /** The place rose to a new rank (city.ts). */
  | { type: "rankUp"; rank: number }
  | { type: "queued"; recipe: string; n: number }
  | { type: "crafted"; recipe: string; item: string; n: number }
  | { type: "cancelled"; recipe: string }
  | { type: "placed"; id: number; build: string }
  | { type: "built"; id: number; build: string }
  | { type: "dismantled"; id: number; build: string }
  | { type: "moved"; id: number; build: string }
  | { type: "groundChanged"; n: number }
  | { type: "partOpened"; id: number; of: number; kind: string }
  | { type: "partGrown"; id: number; of: number; kind: string; n: number }
  | { type: "growOrdered"; id: number }
  | { type: "growReady"; id: number; ask: GrowAsk }
  | { type: "grown"; id: number; refunded: { kind: string; n: number }[] }
  /** `units`: taken off the order, their price given back; the others go on. */
  | { type: "growFailed"; id: number; why: "no_room" | "config"; units: { kind: string; n: number }[] }
  /** Units were taken out (`moved`: how many were built again for it), or could not be (a text code). */
  | { type: "growCut"; id: number; kinds: string[]; moved: number }
  | { type: "growCutFailed"; id: number; code: string; vars?: Record<string, string | number> }
  | { type: "pathChanged"; on: boolean; n: number; water?: number }
  | { type: "canalChanged"; on: boolean; n: number }
  | { type: "deposited"; id: number; item: string; n: number }
  | { type: "taken"; id: number; item: string; n: number }
  | { type: "citizenArrived"; id: number; x: number; y: number }
  | { type: "citizenWorks"; id: number; post: number }
  | { type: "delivered"; id: number; item: string; n: number; depot: number }
  /** A workshop finished a batch: `n` of `item` are in its output stock. */
  | { type: "workshopMade"; id: number; item: string; n: number }
  | { type: "byproductNear"; id: number; item: string }
  /** A carrier put `n` of `item` in the input stock of a workshop. */
  | { type: "fed"; id: number; workshop: number; item: string; n: number }
  /** A carrier brought `n` of `item` made by a workshop to a reserve. */
  | { type: "stored"; id: number; depot: number; item: string; n: number }
  | { type: "researchStarted"; unlock: string }
  | { type: "unlocked"; unlock: string; builds: string[] }
  | { type: "objectiveDone"; id: string; line: string; next: string | null }
  | { type: "ageUp"; age: number; builds: string[] }
  /** A stage of a monument is paid and the work goes on (`stage` of `of`). */
  | { type: "stage"; id: number; build: string; stage: number; of: number }
  /** A monument holds its rite. */
  | { type: "rite"; id: number; build: string }
  /** An order is fulfilled; `plans`: the choice now waiting (empty: there was no plan left to give). */
  | { type: "orderDone"; order: string; plans: string[] }
  /** A quarter was copied: the ids of the new building sites. */
  | { type: "stamped"; ids: number[] }
  /** The village ate: `n` of `item`. */
  | { type: "ate"; item: string; n: number }
  /** The settings of a building changed. */
  | { type: "configured"; id: number }
  | { type: "assigned"; citizen: number; post: number }
  | { type: "upgraded"; id: number; build: string }
  | { type: "leveled"; id: number; level: number }
  | { type: "graded"; id: number; grade: number; build: string }
  | { type: "reconverted"; id: number; build: string }
  /** The grass wore into a dirt path. */
  | { type: "trail"; x: number; y: number }
  | { type: "freed"; citizen: number };

/** An improvement that waits for its materials: what is still due, and what was brought, held apart (rise.ts). */
export interface Rise {
  kind: "level" | "upgrade" | "reconvert" | "equip";
  level?: number;
  into?: string;
  /** A change on other tiles. */
  cells?: Point[];
  tool?: string;
  /** What the old building gives back once changed. */
  back?: Stack[];
  due: Stack[];
  got: Stack[];
  /** All is there and it still waits. */
  why?: Why;
}
