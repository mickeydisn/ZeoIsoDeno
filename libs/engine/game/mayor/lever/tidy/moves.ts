/** What a game keeps of the quarter being taken down or moved. */
import type { Point } from "../../../types.ts";
import type { Act } from "../../act/option.ts";
import type { Need } from "../../know/daily.ts";

/** A quarter on its way out; `at`: where the one that replaces it goes, `to`: its number once it is founded. */
export interface Move {
  id: number;
  since: number;
  share: number;
  at?: Point;
  to?: number;
}

/** Kept in the note of the mayor, so that a game taken up again finishes what was begun. */
export interface Moves {
  /** The first review looked at, and the last one counted. */
  from: number;
  seen: number;
  /** The review at which each quarter was first seen, and the reviews in a row it served nothing. */
  born: Record<number, number>;
  still: Record<number, number>;
  move: Move | null;
  /** The review of the last quarter taken down, and the quarters that are left alone until a review. */
  down: number;
  left: Record<number, number>;
  /** The tiles of street taken away: not to be laid again (cityPlan.ts). */
  closed: string[];
  /** What was done, in words. */
  log: string[];
}

export const noMoves = (): Moves => ({ from: -1, seen: -1, born: {}, still: {}, move: null, down: -1, left: {}, closed: [], log: [] });

export type Offer = { need: Need; act: Act };
