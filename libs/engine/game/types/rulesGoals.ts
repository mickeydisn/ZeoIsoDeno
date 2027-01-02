/** Types of the rules file: conditions, objectives, unlocks, orders, settings, belts. */

import type { HistorySettings } from "../history/types.ts";
import type { MayorDef } from "../mayor/config.ts";
import type { MonoSettings } from "../mono/types.ts";
import type { QuarterSettings } from "../quarters/types.ts";
import type { TradeSettings } from "../trade/types.ts";
import type { DayRules } from "../day/rules.ts";
import type { LevelCost, LevelRules } from "../sites/levels.ts";
import type { PathKinds } from "../roads/roads.ts";
import type { DifficultyDef, LifeSettings, SkillDef, WeatherRules } from "./life.ts";
import type { WorldRules, WorldSettings } from "./world.ts";
import type { BuildDef, HarvestRule, ItemDef, Recipe } from "./rules.ts";
import type { Stack } from "./shared.ts";

export type Condition =
  | { type: "produced"; item: string; n: number }
  | { type: "crafted"; recipe: string; n: number }
  | { type: "built"; build: string; n: number }
  /** `n` units are grown on one growing building of this build (of one kind of part, when `kind` says one). */
  | { type: "grown"; build: string; n: number; kind?: string }
  /** Quarters (of `build` when given) that need current and have it. */
  | { type: "lit"; build?: string; n: number }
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
  /** A high bridge stands, with this many tiles over the water (grade.ts). */
  | { type: "highBridge"; n: number }
  /** A beacon stands on `n` other worlds (planets.ts). */
  | { type: "flags"; n: number }
  | { type: "rate"; item: string; perMin: number }
  /** Every item of `items` is brought in by a building at `perMin` or more (the camp works alone). */
  | { type: "automated"; items: string[]; perMin: number };

export type ObjectiveLine = "minute" | "long" | "phase" | "grow";
export const OBJECTIVE_LINES: readonly ObjectiveLine[] = ["minute", "long", "phase", "grow"];

/** The quarters of age `from` or more need current: `need[age]`; lines open with the research `needs` and cost `line` a tile. */
export interface CurrentSettings {
  from: number;
  need: Record<string, number>;
  needs: string;
  line: Stack[];
}

export interface ObjectiveDef {
  /** Only on this planet (absent: home). */
  planet?: string;
  id: string;
  line: ObjectiveLine;
  text: string;
  when: Condition;
  next?: string;
}

export interface UnlockDef {
  id: string;
  /** It waits for the stage `n` (from 1) of this monument to be done. */
  stage?: { build: string; n: number };
  name: string;
  text: string;
  cost: Stack[];
  /** Kept for the editors. The pace comes from `settings.teachSeconds` and from each school's `school.seconds`. */
  seconds: number;
  age?: number;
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
    builders?: number;
  };
  /** Known from the start (no cost, nothing before it): what the player has on arrival. Never researched, no event. */
  start?: true;
  /** Researches that must be done first. */
  needs?: string[];
  /** Builds that must be available (their age reached, their own research done) before this research. */
  needsBuilds?: string[];
  /** One of `needsBuilds` is enough (a group of workshops); everything in `needs` is still asked. */
  needsAny?: boolean;
  /** The researches drawn in its frame that it does not ask for: each one opens its pieces (`GrowKind.unlock`) or brings an upgrade, before or after. */
  group?: string[];
  /** Life: a production milestone. The research is given by itself once this holds. */
  auto?: Condition;
}

/** Keep `perMin` of `item` for `seconds` in a row: one plan of three, drawn from `plans`, is given. */
export interface OrderDef {
  id: string;
  text: string;
  /** The order is offered from this age on. */
  age: number;
  item: string;
  /** What the buildings must bring in, per minute (measured as in the flow view). */
  perMin: number;
  /** How long the pace must hold without falling, in game seconds. */
  seconds: number;
  plans: string[];
}

export interface AgeDef {
  id: number;
  name: string;
  text: string;
  /** Radius in areas of the map revealed around the camp (fog.ts). */
  reveal?: number;
}

/** A quest the ISO game adds to a line, just after the objective `after` (`transport`: only with `townTransport`). */
export interface IsoQuest extends Omit<ObjectiveDef, "next"> {
  after: string;
}

/** What the ISO game adds to the rules (rules/isoGame.ts); the other games never read it. */
export interface IsoGameSettings {
  highBridge: NonNullable<Settings["highBridge"]>;
  quests: IsoQuest[];
}

/** `settings.ageWork`: how far below and above the age of their home people may work, and the share of speed it gives. */
export interface AgeWorkSettings {
  below: number;
  above: number;
  /** `below`: one share for each age under the home. */
  speed: { same: number; above: number; below: number[] };
}

/** `settings.haul`: the cap of a load, and when carriers go (goods/workshopStock.ts, carriers/haul.ts). */
export interface HaulSettings {
  /** No load of a person or a robot is over this. */
  most: number;
  /** The chosen bonus and the bonus of the quarter on the load, together. */
  bonusMost: number;
  /** Outputs wait for half a load; inputs are filled from half empty until full. */
  half: boolean;
  /** Outputs hold as much as inputs. */
  outStock: boolean;
  /** One score for all the trips of a carrier (carriers/scoreChoice.ts). Absent: the fixed order. */
  choice?: HaulChoice;
}

/** The weights of the score of a trip: `fill` for a full (or empty) stock and `wait` a second waited, less `distance` a tile walked. */
export interface HaulChoice {
  distance: number;
  fill: number;
  wait: number;
}

export interface Settings extends WorldSettings, LifeSettings {
  /** Loads and stocks. Absent: as before. */
  haul?: HaulSettings;
  /** The rules of the quarters: places, branches, bonuses and lacks (quarters/types.ts). Absent: none of them. */
  quarters?: QuarterSettings;
  /** Who may work where by age, and what each storage carries (rules/ageBands.ts). Absent: anybody, anything. */
  ageWork?: AgeWorkSettings;
  /** Trade with the villages (trade/types.ts). Absent: they send gifts. */
  trade?: TradeSettings;
  /** Second towns, links between towns (off when absent: what a save holds of them stays frozen, see towns/townTransport.ts). */
  townTransport?: boolean;
  /** The monorail (mono/MONORAIL.md). Absent: none. */
  mono?: MonoSettings;
  /** The electric current of the quarters (current/CURRENT.md). Absent: none, everything works. */
  current?: CurrentSettings;
  /** The habits of the headless mayor, by floor (mayor/know/habits.ts). */
  mayor?: Record<string, Record<string, number | number[]>>;
  /** The named configs of the one mayor (mayor/config.ts). */
  mayors?: Record<string, MayorDef>;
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
  pathKinds: PathKinds;
  carry: number;
  /** A workshop of a quarter holds `inCap * (1 + perWorkshop * workshops of the quarter)` of each input, at most `most` (workshopStock.ts). Absent: `inCap`. */
  workshopStock?: { perWorkshop: number; most: number };
  /** The equipment of the carriers of a storage, step by step: its share of load and its price (carrierGear.ts). */
  carriers?: { name: string; load: number; cost: Stack[] }[];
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
  history: HistorySettings;
  bridgeMax: number;
  /** High bridges, in a game that has them (off when absent): the research asked, the price of a tile. */
  highBridge?: { needs?: string; cost: Stack[] };
  /** What the ISO game alone puts in play (isoRules.ts). Absent: nothing. */
  isoGame?: IsoGameSettings;
  /** Ama takes one vial from the bag every this many seconds, even with no school. */
  teachSeconds: number;
  mealSeconds: number;
  /** Real minutes of one day, days of one month, the hour the game starts at, and how much slower plants grow back in winter (1.6 = 60 % longer). */
  dayMinutes: number;
  monthDays: number;
  /** 1 January to 12 December. */
  startMonth: number;
  startHour: number;
  winterRegrow: number;
  monthNames: string[];
  seasonNames: string[];
  names: string[];
  /** An upgrade or a reconversion gives back this share of the old cost. */
  upgradeBack: number;
  /** Pieces of fuel a generator holds; pieces a minute of a belt. */
  fuelCap: number;
  beltPerMin: number;
  /** An underground belt hides at most this many tiles. */
  underMax: number;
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
  difficulties?: DifficultyDef[];
  skills?: SkillDef[];
  levels?: LevelRules;
  levelCosts?: LevelCost[];
  weather?: WeatherRules;
  orders?: OrderDef[];
  version: number;
  description: string;
  age: number;
  ages: AgeDef[];
  settings: Settings;
  items: ItemDef[];
  recipes: Recipe[];
  harvest: HarvestRule[];
  builds: BuildDef[];
  objectives: ObjectiveDef[];
  unlocks: UnlockDef[];
  texts: Record<string, string>;
  /** How a new game starts: a wreck beside the player (see `BuildDef.salvage`). Absent: nothing around. */
  start?: { wreck?: { build: string; dx: number; dy: number } };
}
