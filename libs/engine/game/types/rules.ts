/** Types of the rules file: items, recipes, harvests, builds (moved from types.ts). */

import type { GroundTool } from "../work/toolKinds.ts";
import type { GrowsDef } from "../growing/types.ts";
import type { ChoiceDef } from "../quarters/types.ts";
import type { BuildLevel } from "../sites/levels.ts";
// life systems (difficulty, weather, night, needs, ghosts)
import type { Seats } from "./life.ts";
import type { WorldBuildDef } from "./world.ts";
import type { Stack } from "./shared.ts";
import type { Dweller } from "./state.ts";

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

/** The headings of the decor sold by the unit in the build menu (BuildDef.deco). */
export const DECO_KINDS = ["light", "seat", "plant", "statue", "thing"] as const;
export type DecoKind = typeof DECO_KINDS[number];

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
  | "nursery" // its people plant `planter.item` seeds on the free tiles around it (trees, wheat)
  | "launchpad"
  | "trade" // the trading post of a storage quarter (trade/routes.ts)
  | "other";

/** A nursery: its people take one `item` from the reserves per plant and plant it on a free tile of its zone (planting.ts). */
export interface PlanterDef {
  /** The seed eaten (an item). */
  item: string;
  /** The plant that grows: a harvest rule is found with this sheet and label. */
  sheet: string;
  label: string;
  /** Plants put in the ground per minute. */
  perMin: number;
  radius: number;
  /** A research that sends its people farther, and by how many tiles. */
  more?: { needs: string; radius: number };
  /** Seconds a seed takes to become a plant that can be cut, before the pace of planted plants (`plantedPace`). */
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

/**
 * A transporter: a relay part of a growing building whose carrier only takes what the posts of that building got out
 * to the nearest reserve. Both are times what a carrier of that reserve does (2 = twice as fast). See transport.ts.
 */
export interface CarryDef {
  speed: number;
  load: number;
}

/** A sign the town totem shows (totem.ts): a banner of this colour once one of these builds is open. */
export interface TotemSign {
  id: string;
  banner: string;
  builds: string[];
}

/** `smoke`, `market`, `shore`, `garden`, `workshop`: the quarter it makes round it. `fountain`, `lamp`: what the townsfolk ask. `opener`: opens a chain (pace.ts). */
export const BUILD_TAGS = ["smoke", "market", "shore", "garden", "workshop", "fountain", "lamp", "opener"] as const;
export type BuildTag = typeof BUILD_TAGS[number];

export interface BuildDef extends WorldBuildDef {
  /** What the engine counts it as, beside its role (BUILD_TAGS). */
  tags?: BuildTag[];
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
  /** A relay that is a transporter (see CarryDef). */
  carry?: CarryDef;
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
  /** `people`: those the town must have before the stage is paid; `families`: how many come when it is done (choices.ts, monuments.ts). */
  stages?: { name: string; cost: Stack[]; people?: number; families?: number }[];
  /** A monument: the bonuses to choose one of once it stands, kept for the whole game. */
  choice?: ChoiceDef[];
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
  light?: { radius: number; /** `#rrggbb` of the light it throws: orange for a fire, white for a modern lamp. Absent: a warm lamp. */ color?: string };
  /** A decor of the build menu, sold by the unit: the heading it is under. */
  deco?: DecoKind;
}
