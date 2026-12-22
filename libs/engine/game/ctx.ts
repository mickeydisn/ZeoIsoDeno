/**
 * What every step of the reducer shares: the state being built (a private copy,
 * the caller's state is never touched), the rules, the events so far, the world view.
 * Also the seeded randomness.
 */
import { createRng } from "../core/rng.ts";
import type { GraphIndex } from "./graph.ts";
import type { GameEvent, GameState, Point, Rules, WorldView } from "./types.ts";

export interface Ctx {
  s: GameState;
  rules: Rules;
  events: GameEvent[];
  view?: WorldView;
  /** Routes between buildings, kept while time passes (see `routeBetween`). */
  routes?: Map<string, Point[] | null>;
  /** What the searches of those routes share (see graph.ts). */
  graph?: GraphIndex;
}

/**
 * A number in [0, 1) from the seed kept in the state. Each call counts one draw, so the
 * same state and the same actions always give the same game (and a save keeps its luck).
 */
export function random(s: GameState): number {
  return createRng(s.seed + s.draws++)();
}
