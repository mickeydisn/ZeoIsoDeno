/**
 * The mayor of the city: one character who lays the planned streets and places the quarters, on the orders of the player
 * or alone. The state holds only what he is doing; the plan is made again from the map (decide.ts) and never kept.
 */
import type { Mind } from "../mayor/know/knowledge.ts";
import type { PathKind, Point } from "../types/shared.ts";
import type { MayorSelf } from "./self.ts";
import type { Task } from "./task.ts";

/** The mayor of a game that names none. */
export const AIDE = "aide";

/**
 * off: the player is the mayor; advice: he says what he would do next, and does it only when asked; auto: he makes the
 * city grow alone. orders: the aide of the simulations, who only does what he is asked.
 */
export const MODES = ["off", "orders", "advice", "auto"] as const;
export type MayorMode = typeof MODES[number];

export type MayorOrder =
  /** The next streets of the plan (`left`: how many are still to lay). */
  | { do: "extend"; left?: number }
  /** What stands: the old paths two wide, a street to the buildings that have none. */
  | { do: "mend" }
  /** A new quarter of this build, where the plan has the best place. */
  | { do: "quarter"; build: string }
  /** More units in the quarter `id`. */
  | { do: "enlarge"; id: number };

/** A piece of work: the place round the totem, what makes an old path two wide, the way to a building, a street, a quarter. */
export type Work = "place" | "widen" | "spur" | "street" | "quarter";

/** One section of the plan, worth doing at once. */
export interface Section {
  what: Work;
  path: PathKind;
  /** The roads to order, one after another (roads/works.ts), two wide from their line or tile by tile (of a quarter: the lane to its door, often none). */
  roads: Point[][];
  width: 1 | 2;
  /** The quarter that comes at the end: its start tile, and the corners of the ground its start takes. */
  quarter?: Point & { build: string; corners: Point[] };
}

/** The section in hand. */
export interface Job extends Section {
  stakes: Point[];
  /** Stakes that stand. */
  planted: number;
  /** Roads ordered so far, and the one that is laid now (its number in the road works). */
  ordered: number;
  road?: number;
  /** The building of the quarter, once its site is there. */
  id?: number;
}

/**
 * idle: at the totem, nothing to do; think: waits for the plan; go: walks to the work; stake; road: the street is laid
 * (roads/works.ts); build: the quarter goes up; start: its first houses come; home: walks back.
 */
export const PHASES = ["idle", "think", "go", "stake", "road", "build", "start", "home"] as const;
export type Phase = typeof PHASES[number];

/** A section the rules refused: left aside. */
export interface Skipped extends Point {
  what: Work;
  build?: string;
  /** Why, in words. */
  why: string;
}

export interface MayorState {
  mode: MayorMode;
  /** Which mayor (`settings.mayors`); absent: the town aide. */
  config?: string;
  /** What he knows, kept with the game (mayor/know/knowledge.ts). */
  mind?: Mind;
  /** His own body and bag, once he was called in a player's game. */
  self?: MayorSelf;
  /** What he advises, or what he is at; the last ones done, the newest last; `doing`: the player asked him to do the advised one. */
  task?: Task;
  told?: Task[];
  /** Those he gave up before doing anything of them, alone; what he sees coming (rehearsed, not kept with the game). */
  dropped?: Task[];
  next?: Omit<Task, "was">[];
  doing?: true;
  seed: number;
  /** The big pylon: the city goes that way. */
  pull?: Point;
  /** Where he stands; absent: at the totem. */
  at?: Point;
  phase: Phase;
  /** Seconds in the phase, or since the last gesture. */
  timer: number;
  /** The points he walks through, the next one first. */
  route: Point[];
  /** What he was asked, the first one first. */
  orders: MayorOrder[];
  job?: Job;
  /** The other sections of the last answer, still to do: asked no second time. */
  ahead?: Section[];
  skipped: Skipped[];
  /** Why he has nothing to do: the city has its size, or no place was found. */
  rest?: "size" | "room";
  /** His last order could not be done, and why. */
  lost?: true;
  why?: string;
  /** The number of his last question, and whether he waits for its answer. Not read back from a save. */
  asks: number;
  asked?: true;
  /** What the city was when he last looked (`cityStamp`). */
  seen?: string;
}

export const newMayor = (seed: number): MayorState => ({ mode: "off", seed, phase: "idle", timer: 0, route: [], orders: [], skipped: [], asks: 0 });

export type MayorAction =
  /**
   * Chooses his mode, sets the big pylon (null: none), gives an order, takes back the order number `drop`; `doing`: does
   * the advised task himself, or leaves it. `task`, `mind`: what he thought in his thread.
   */
  | { type: "mayor"; config?: string; mode?: MayorMode; pull?: Point | null; order?: MayorOrder; drop?: number; mind?: Mind; doing?: boolean; task?: Omit<Task, "was"> | null; next?: Omit<Task, "was">[]; trip?: { to: string; seconds: number } }
  /** The answer to question `n` (`asked`): what he may do next, the best first; none: nothing. */
  | { type: "mayorPlan"; n: number; sections: Section[] };
