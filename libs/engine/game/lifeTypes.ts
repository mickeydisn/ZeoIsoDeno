/**
 * The types of the "life" systems: difficulty, weather, night, needs, ghosts and haulers,
 * prefabs and saved quarter plans. `types.ts` adds them to Rules, GameState, Action and GameEvent.
 */
import type { PathKind, Point, Stack, Rise } from "./types.ts";

export type DifficultyId = "easy" | "normal" | "hard" | "expert";

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  text: string;
  /** Building costs are multiplied by this. */
  cost: number;
  /** What the village eats, and how much a lack of needs slows the work (1 = normal). */
  hunger: number;
  /** How hard the winter is (1 = normal, 0 = none). */
  winter: number;
  /** Citizens leave a village that lacks too much. */
  leave: boolean;
}

export type WeatherKind = "clear" | "rain" | "fog" | "snow";
export interface WeatherEffect {
  /** Factor on the fields (planters with `winterStop`). */
  field: number;
  /** Factor on the walking speed. */
  walk: number;
  /** Share of the time slots with this weather (0 to 1). */
  chance: number;
}
export type WeatherRules = Partial<Record<Exclude<WeatherKind, "clear">, WeatherEffect>>;

/** Settings of these systems: all optional, a file without them plays as before. */
export interface LifeSettings {
  /** From this age the night slows the work out of the light. */
  nightFrom?: number;
  nightWork?: number;
  weatherFrom?: number;
  /** Game hours one weather lasts. */
  weatherHours?: number;
  /** From this age the village has needs (food, sleep, warmth). */
  needsFrom?: number;
  /** The items that count as food. */
  foods?: string[];
  winterFood?: number;
  /** Tiles from home to work beyond which one sleeps badly. */
  sleepReach?: number;
  /** Seconds between two departures (hard difficulties). */
  leaveEvery?: number;
  /** Above this many citizens, the posts far from the player are computed by rate. */
  nearCitizens?: number;
  nearRadius?: number;
}

/** What people do at a decoration. */
export type SeatUse = "sit" | "eat" | "drink" | "chat" | "rest" | "warm";
export const SEAT_USES: readonly SeatUse[] = ["sit", "eat", "drink", "chat", "rest", "warm"];
/** A thing people come to: how many at once, and what they do there. */
export interface Seats {
  n: number;
  does: SeatUse[];
}

/** The day of one inhabitant (dailyLife.ts). */
export interface CitizenDay {
  /** The building it is at, or last was: the ways start from there. */
  at?: number;
  /** The seat it holds (phases `toSeat` and `seat`): the building, its place in the list, where it sits, what it does. */
  seat?: { id: number; spot: string; i: number; use: SeatUse; x: number; y: number };
  /** The piece of food in its hands. */
  food?: string;
  /** The day it last ate, and what it ate lately (the last one first). */
  ate?: number;
  last?: string[];
  /** Looked for food today and found none. */
  hungry?: true;
  /** Ate beside this building: no free seat near it. */
  stood?: number;
  /** Sat at a decoration for its last meal. */
  cosy?: true;
  /** Not before this game time: the next look for a meal or a seat. */
  next?: number;
  /** The evening it last went out. */
  eve?: number;
  /** The night it went to bed (or stayed up for), when it lay down, when it gets up. */
  night?: number;
  bed?: number;
  wake?: number;
  /** How well it slept, 0 to 1 (absent: well). */
  rest?: number;
}

export interface Needs {
  food: number;
  sleep: number;
  warmth: number;
  /** Game time of the next count, and of the next departure. */
  at: number;
  leaveAt?: number;
}

export interface PathPoint extends Point {
  kind?: PathKind;
}
/** One building of a prefab, relative to the point chosen. `w`, `h`: its footprint (1 by default). */
export interface PrefabBuild {
  build: string;
  dx: number;
  dy: number;
  r?: number;
  w?: number;
  h?: number;
}
export interface PrefabDef {
  id: string;
  name: string;
  /** The age the prefab is offered from, and a research it may need. */
  age?: number;
  needs?: string;
  builds: PrefabBuild[];
  paths: PathPoint[];
}
export interface QuarterPlan {
  name: string;
  builds: { build: string; r: number; dx: number; dy: number; cells: Point[] }[];
  paths: PathPoint[];
}

export type LifeAction =
  | { type: "difficulty"; id: string }
  | { type: "skill"; id: string }
  | { type: "prefab"; id: string; x: number; y: number }
  | { type: "savePlan"; name: string; ids: number[] }
  | { type: "deletePlan"; name: string }
  | { type: "usePlan"; name: string; x: number; y: number };

export type LifeEvent =
  /** A citizen left the village: `why` is a text code. */
  | { type: "citizenLeft"; id: number; why: string }
  /** It has another home / none any more (homes.ts). */
  | { type: "citizenMoved"; id: number; home: number }
  | { type: "homeless"; id: number }
  /** The last fire was taken down: nobody comes any more. */
  | { type: "lastFire" }
  /** A builder took pieces from a reserve / brought them to a site. */
  | { type: "hauled"; id: number; site: number; item: string; n: number };

/** Fields the state gets (all optional). */
/** A starting skill: `build` speeds the hands, `harvest` adds pieces a gesture, `start` fills the bag. */
export interface SkillDef {
  id: string;
  name: string;
  text: string;
  build?: number;
  harvest?: number;
  start?: Stack[];
}

export interface CityState {
  /** Index in `RANKS`; never goes down. */
  rank: number;
  /** The kinds of inhabitants that lack nothing now. */
  content?: ("villager" | "craftsman" | "townsman")[];
  /** Free lessons not yet used. */
  know: number;
  /** The order asked now (index in `CITY_ORDERS`), the orders answered, the game time of the next one. */
  order?: number;
  done: number;
  next: number;
  /** The shops of the street (street.ts): the next evening at the theatre, the points of the feast. */
  show?: number;
  fete?: number;
}

export interface LifeState {
  calm?: boolean;
  wolves?: { day: number; pen: number; done?: boolean };
  difficulty?: DifficultyId;
  skill?: string;
  needs?: Needs;
  /** The living city (city.ts); absent: still a camp. */
  city?: CityState;
  /** Saved quarter plans. */
  plans?: QuarterPlan[];
}
/** Fields a building gets: the pieces still to bring to a ghost site, the cost factor paid. */
export interface LifePlaced {
  due?: Stack[];
  /** A site the player put first: those without a job bring to it and build it before the others (workers.ts). */
  first?: true;
  /** An improvement ordered, waiting for its materials (rise.ts). */
  rise?: Rise;
  costFactor?: number;
}
