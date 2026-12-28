/**
 * What every step of the reducer shares: the state being built (a private copy,
 * the caller's state is never touched), the rules, the events so far, the world view.
 * Also the seeded randomness.
 */
import { createRng } from "../core/rng.ts";
import type { GraphIndex } from "./graph.ts";
import type { Citizen, GameEvent, GameState, Placed, Point, Rules, Stack, WorldView } from "./types.ts";

/** What the carriers other than `self` bring: to the workshops by building and item, into the reserves by building. */
export interface Others {
  self: Citizen;
  works: Map<number, Map<string, number>>;
  stores: Map<number, Stack[]>;
}

/** The buildings with a free place, and all those that have somebody. */
export interface OpenPlaces {
  places: Placed[];
  staffed: ReadonlySet<number>;
}

export interface Ctx {
  s: GameState;
  rules: Rules;
  events: GameEvent[];
  view?: WorldView;
  /** Routes between buildings, kept while time passes (see `routeBetween`). */
  routes?: Map<string, Point[] | null>;
  /** What the searches of those routes share (see graph.ts). */
  graph?: GraphIndex;
  /** While the citizens are stepped one after the other: the places free now (jobs.ts), null when they must be counted again. */
  open?: OpenPlaces | null;
  /** The same for the places beside people at work (lively.ts). */
  spare?: Placed[] | null;
  /** While the citizens are stepped: the buildings that wait for hands or for pieces (some may be done since). */
  sites?: Placed[];
  /** While the citizens are stepped: what the stables give each relay (herds.ts). */
  hauls?: Map<number, { load: number; speed: number }>;
  /** While the citizens are stepped: `place>relay` where a carrier found nothing to carry since goods last moved (tripChoice.ts). */
  nothing?: Set<string>;
  /** During the step of one carrier: what all the others bring (carried.ts), null when not counted yet. */
  others?: Others | null;
}

/**
 * A number in [0, 1) from the seed kept in the state. Each call counts one draw, so the
 * same state and the same actions always give the same game (and a save keeps its luck).
 */
export function random(s: GameState): number {
  return createRng(s.seed + s.draws++)();
}
