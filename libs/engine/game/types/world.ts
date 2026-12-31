/** Types of fog, parts and relics, neighbours, towns, links and the launch. All optional: older rules and saves load. */
import type { DealSet, TradeAction, TradeEvent } from "../trade/types.ts";
import type { HarvestRule, Point, Stack } from "../types.ts";


/** Something lying somewhere on the map: `distance` in areas from the camp ([min, max]), `angle` in degrees (else drawn from the seed). */
export interface Spot {
  id: string;
  distance: [number, number];
  angle?: number;
}

/** A piece of the capsule: found broken (`item`), repaired by a recipe or a workshop into `fixed`. */
export interface PartDef extends Spot {
  name: string;
  age: number;
  item: string;
  fixed: string;
  text: string;
}

export interface RelicDef extends Spot {
  name: string;
  age: number;
  kind: "ruin" | "cave";
  text: string;
  gives?: Stack[];
}

/** The outpost of a village (building/grow/outposts/<id of the village>.json): the draw, and how far it has grown. */
export interface OutpostSpec {
  seed: number;
  size: "small" | "medium" | "large";
}

/** One exchange of a village: `give` for `want`. Its name in the state is `dealKey` (trade/deals.ts). */
export interface ExchangeDef {
  want: Stack;
  give: Stack;
  /** The size its outpost must have grown to (absent: 1). */
  size?: OutpostSize;
}

/** Small, medium, large. */
export type OutpostSize = 1 | 2 | 3;

/** A village and its exchanges; every `trust` trades made on foot, someone comes to live with us. */
export interface NeighbourDef extends Spot {
  name: string;
  age: number;
  biome: string;
  text: string;
  exchanges: ExchangeDef[];
  /** The price of opening its trade route: the road is laid with it. */
  road: Stack[];
  trust: number;
  /** What stands at its place (generator/map/lands/villageSite.ts); absent: nothing. */
  outpost?: OutpostSpec;
}

/** A kind of land: what a town there produces each minute at level 1. `world`: another planet (a later extension). */
export interface BiomeDef {
  id: string;
  name: string;
  gives: Stack[];
  /** The land of the camp. */
  home?: true;
  world?: string;
}

/** A way of carrying between two towns. `cost` per 10 tiles, `tripSeconds` per 10 tiles, `load` pieces a trip. */
export interface LinkDef {
  id: string;
  name: string;
  cost: Stack[];
  load: number;
  tripSeconds: number;
  /** A research id. */
  needs?: string;
}

/** Level `id` of a town: what the links must bring to reach it (level 1: paid to found it), its pace and its stock cap. */
export interface TownLevelDef {
  id: number;
  wants: Stack[];
  mult: number;
  cap: number;
}

export interface LaunchDef {
  seconds: number;
  /** What the pad takes, besides every repaired part. */
  needs: Stack[];
}

export interface WorldRules {
  biomes?: BiomeDef[];
  parts?: PartDef[];
  relics?: RelicDef[];
  neighbours?: NeighbourDef[];
  links?: LinkDef[];
  townLevels?: TownLevelDef[];
  launch?: LaunchDef;
  planets?: PlanetDef[];
  travel?: TravelDef;
}

/** Another world, after the rocket (planets.ts). `map`: its folder in iso-config/generator-map. */
export interface PlanetDef {
  id: string;
  name: string;
  text: string;
  map: string;
  noRain?: true;
  coldNights?: true;
  /** Harvest rules of its ground; they replace those of the same sheet and label. */
  harvest?: HarvestRule[];
  /** Builds of the home world that make no sense there. */
  without?: string[];
  /** Where the rocket lands, the middle of its pad: (0, 0) when absent. */
  landing?: { x: number; y: number };
}

/** The rocket between the worlds: the fuel item, what a trip and a cargo flight burn and carry. */
export interface TravelDef {
  item: string;
  fuel: number;
  cargo: number;
  flightFuel: number;
  flightCargo: number;
}

export interface WorldSettings {
  /** Side of a fog area, in tiles (32). */
  areaSize?: number;
  /** How near the player must be to pick a part, a relic, or trade (8). */
  findReach?: number;
  /** Seconds between two trades with a village (240). */
  tradeSeconds?: number;
  /** People who leave together for a village (5), jobless who stay at the camp (3), seconds between two gifts (300). */
  villageGroup?: number;
  villageKeep?: number;
  villageSeconds?: number;
  /** Seconds before a village takes another group (240). */
  villageRest?: number;
  maxTowns?: number;
  /** A new town is at least this many areas from the camp and from the other towns (2). */
  townDistance?: number;
}

export interface WorldBuildDef {
  /** Only on this planet. */
  planet?: string;
  /** The second flag: the end of a planet. */
  flag?: true;
  /** Reveals this many areas around the building. */
  scout?: { areas: number };
  /** Villages can be traded with from anywhere. */
  trader?: true;
}


export interface Town {
  id: number;
  name: string;
  biome: string;
  x: number;
  y: number;
  level: number;
  stock: Stack[];
  /** What the links have brought toward the next level. */
  grows: Stack[];
  /** Production not yet whole. */
  acc: number;
  /** Its life (townLife.ts): inhabitants, houses, what is left of the cart, the next newcomer, speciality not yet whole. */
  people?: number;
  homes?: number;
  larder?: Stack[];
  next?: number;
  made?: number;
  /** When the last group from the camp left for it (settlers.ts). */
  sentAt?: number;
  choice?: Choice;
}

export interface Link {
  /** A bridge closed its way on water: nothing moves. */
  cut?: true;
  /** Its first goods have arrived (said once). */
  fed?: true;
  id: number;
  a: number;
  b: number;
  kind: string;
  item: string;
  back?: string;
  /** Pieces not yet whole. */
  acc: number;
}

export interface Figures {
  ages: Record<string, number>;
  time: number;
  made: number;
  bestPerMin: number;
  people: number;
  buildings: number;
  parts: number;
  relics: number;
  trades: number;
  objectives: number;
  handCrafts: number;
}

/** One picture of the village for the film of the end. */
export interface Snapshot {
  t: number;
  age: number;
  builds: [string, number, number][];
}

export type Choice = "trade" | "craft";

export interface NeighbourState {
  trust: number;
  trades: number;
  nextAt: number;
  /** People sent there (settlers.ts), when the last group left, and when the village next sends its goods. */
  people?: number;
  sentAt?: number;
  gift?: number;
  /** The speciality the player chose once it became a village (settlers.ts). */
  choice?: Choice;
  /** The size its outpost has grown to (absent: 1). */
  size?: OutpostSize;
  /** How its exchanges are set, by `dealKey`; one not there is shut, with the limits of the rules. */
  deals?: Record<string, DealSet>;
  /** What the trains left there and did not trade yet, and what waits for them. */
  dock?: Stack[];
  /** When a train last served its station: from then on the merchants stay home for a while. */
  rail?: number;
}

export interface WorldState {
  home?: Point;
  /** Areas found, "cx,cy" (those of the age around the camp are not listed). */
  seen_areas?: Record<string, true>;
  /** Places of the story moved out of the water (parts.ts). */
  spots?: Record<string, { x: number; y: number }>;
  found?: Record<string, number>;
  neighbours?: Record<string, NeighbourState>;
  /**
   * The trade routes opened, by village: the works that lay the road (0: it was there already), its nodes, where streets may start later,
   * and where the outpost stood then: it never moves again.
   */
  tradeRoads?: Record<string, { work: number; nodes: Point[]; at?: Point }>;
  towns?: Town[];
  links?: Link[];
  launch?: { t: number };
  ended?: { time: number; figures: Figures };
  ageAt?: Record<string, number>;
  bestPerMin?: number;
  film?: Snapshot[];
}


export type WorldAction =
  | { type: "findPart"; id: string }
  | TradeAction // the routes of the trading posts (trade/types.ts)
  /** One exchange made on foot, at the door of the village; `deal`: its `dealKey`, else the first. */
  | { type: "trade"; id: string; deal?: string }
  /** A group without work leaves for the neighbour village `id` (settlers.ts). */
  | { type: "sendPeople"; id: string }
  /** Trade or craft, chosen once for a village or a town that rose. */
  | { type: "choose"; id: string; choice: Choice }
  | { type: "foundTown"; x: number; y: number; biome: string; name: string }
  /** `a`, `b`: town ids, 0 is the camp. `item` goes from a to b, `back` from b to a. */
  | { type: "link"; a: number; b: number; kind: string; item: string; back?: string }
  | { type: "unlink"; id: number }
  | { type: "launch" }
  /** After the rocket (planets.ts): "home" or a planet id, with what the player loads. */
  | { type: "travel"; planet: string; cargo?: Stack[] }
  | { type: "cargoFlight"; planet: string; cargo: Stack[] };

export type WorldEvent =
  | { type: "partFound"; id: string; item?: string }
  | { type: "traded"; id: string; trust: number }
  | { type: "newcomers"; id: string }
  | { type: "peopleSent"; id: string; n: number }
  | { type: "chosen"; id: string; choice: Choice }
  /** The shops of the street (street.ts): an evening at the theatre, and the feast the town asks. */
  | { type: "show"; n: number }
  | { type: "feteAsked"; build: string }
  | TradeEvent
  | { type: "villageGrew"; id: string; rank: number }
  | { type: "villageGift"; id: string; item: string; n: number }
  | { type: "townFounded"; id: number }
  | { type: "townGrew"; id: number; level: number }
  | { type: "townRank"; id: number; rank: number }
  | { type: "linked"; id: number }
  | { type: "linkArrived"; id: number; item: string; n: number; to: number }
  | { type: "unlinked"; id: number }
  | { type: "launching"; seconds: number }
  | { type: "launched"; time: number }
  | { type: "travelled"; from: string; to: string }
  | { type: "cargoSent"; to: string; cargo: Stack[] }
  | { type: "secondFlag"; planet: string };
