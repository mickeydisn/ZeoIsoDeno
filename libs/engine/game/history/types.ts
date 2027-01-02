/** The history of a game, kept in its state: samples of the goods and of the town, the actions accepted, the events. */

/** Seconds: between two samples, how long they stay apart, and the span older ones are grouped into. `step` 0: none. */
export interface HistorySettings {
  step: number;
  fine: number;
  group: number;
}

/** Game second, who (0 the player, 1 a mayor), what was done, on what, how many. */
export type Deed = [t: number, who: 0 | 1, type: string, what: string, n: number];
/** Game second, what happened, to what, how many. */
export type Happening = [t: number, kind: string, what: string, n: number];

/** Numbers of each sample in `res`: made and used since the one before, stored, on the move. */
export const RES = 4;
/** Numbers of each sample in `town`. */
export const TOWN = ["people", "idle", "freeBeds", "homeless", "standing", "stopped"] as const;

/** Never changed in place: whoever writes gives a new object (the states share it, saves/clone.ts). */
export interface History {
  from: number;
  /** The end of each sample. */
  t: number[];
  /** By item, `RES` numbers a sample, aligned on the last one (an item seen late has a shorter list). */
  res: Record<string, number[]>;
  town: number[];
  /** The totals of the statistics at the last sample. */
  made: Record<string, number>;
  used: Record<string, number>;
  log: Deed[];
  events: Happening[];
}
