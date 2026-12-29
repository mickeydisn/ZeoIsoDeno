/** What the mayor foresees (forecast.ts) and decides (means.ts), in the shape the journal of a game reads too. */

/**
 * Why a thing does not come fast enough:
 * - `nobody_makes`: nothing makes it yet; `research`: what would make it waits for a research;
 * - `site`: what makes it is ordered or under work; `input`: its workshops wait for `by`; `power`: they stand without steam or current;
 * - `carriers`: they are full, or wait for what the reserves hold; `spent`: nothing is left to take about the posts;
 * - `enough`: they stopped, the reserves hold what they may keep of it: nothing to do but use it;
 * - `hands`: their places are empty; `places`: all is at work, there is too little of it; `room`: the reserves have no place for it.
 */
export type Cause = "nobody_makes" | "research" | "site" | "input" | "power" | "carriers" | "spent" | "hands" | "places" | "room" | "enough";

/** One thing still to make, and when the city will have it. */
export interface Link {
  item: string;
  /** Pieces still to make, and those the city holds. */
  need: number;
  have: number;
  /** Pieces in a minute, as things stand. */
  rate: number;
  /** Minutes before the city has all of it, what it is made of included (at most `NEVER`). */
  minutes: number;
  cause: Cause;
  /** What it waits for: another thing, a research, a trade. */
  by?: string;
  /** The first goal that asks for it, and how many goals come before that one. */
  goal: string;
  rank: number;
}

export interface Outlook {
  /** Seconds of the game when it was worked out. */
  at: number;
  /** The goals of the age still to reach, in order. */
  goals: string[];
  /** Minutes the age would take with all the people at work and no trade slower than the others. */
  best: number;
  /** Minutes it will take as things stand. */
  minutes: number;
  /** All that is still to make, what holds the age back the most first. */
  links: Link[];
  /** The slowest link, then what it waits for, down to the first cause. */
  path: string[];
}

/** Longer than any age: it will not come. */
export const NEVER = 600;

/** What the mayor just did, or could not do, and why. */
export interface Choice {
  at: number;
  /** The wish, what was done for it, and what it was worth. */
  why: string;
  what: string;
  worth: number;
  done: boolean;
  /** When nothing was done: what lacked, or "no place". */
  lack?: string;
}
