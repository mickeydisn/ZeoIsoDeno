/**
 * What the mayor could do, told in fields: the decisions read `sort`, `build`, `kind`… and never the words of `what`,
 * which only name the option in the journal and in the memory (know/memory.ts).
 */
import type { Stack, UnlockDef } from "../../types.ts";
import type { Steps } from "./steps.ts";

/**
 * - `piece`: one more block (`kind`) of the quarter `build`; `level`: its next level; `quarter`: a new one;
 * - `building`: one that stands alone; `hand`: a recipe made by hand (`recipe`); `look`: something to go and touch;
 * - `street`: a path laid or taken away; `clear`: a quarter that goes;
 * - `village`: what is paid at an outpost, its route or its next size.
 */
export type Sort = "piece" | "level" | "quarter" | "building" | "hand" | "look" | "street" | "clear" | "village";

/** An act with its price. */
export interface Pay {
  do: "pay";
  sort: Sort;
  what: string;
  cost: Stack[];
  build?: string;
  kind?: string;
  /** The quarter it is done in: what fails there is not barred in another. */
  at?: number;
  recipe?: string;
  /** What it is for (a new quarter of pickers). */
  item?: string;
  /** A line of the monorail: from a mine, or between quarters of the city. */
  line?: LineKind;
  /** Why this and not another way, in words, for the journal only. */
  because?: string;
  /** Only said: the carriers bring its price. */
  order?: true;
  /** Paid before what is kept for the goals. */
  first?: true;
  /** `flagged`: the flag of the quarter was put for this order, it is left there. */
  run: (flagged?: boolean) => Steps<boolean>;
}

/** `trade`: from a reserve to the outpost of a village. */
export type LineKind = "train" | "shuttle" | "trade";

/** Researches first. */
export interface Study {
  do: "study";
  gates: UnlockDef[];
}

/** Nothing but time. `level`: a quarter rises, which may take days: another answer may come before. */
export interface Wait {
  do: "wait";
  what: string;
  level?: true;
}

export type Act = Pay | Study | Wait;
