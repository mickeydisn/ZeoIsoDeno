/**
 * The one shape of a lever: asked for something (`Want`), it yields what can be done, the best first. A new idea is a
 * lever in a file of this folder and its name in a row of a table: ways.ts (by cause), forNeed.ts (by need).
 */
import type { BuildDef } from "../../types.ts";
import type { Act } from "../act/option.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Food } from "./food.ts";
import type { Shortcuts } from "./shortcuts.ts";

/** An act; a text: why nothing can be done; null: it is in hand already. */
export type Answer = Act | string | null;

export interface Want {
  item?: string;
  /** What holds it back: a thing or a trade (know/forecast.ts). */
  by?: string;
  trade?: string;
  quarter?: number;
  /** The building that makes the item. */
  def?: BuildDef;
  gap?: number;
  /** Lets go an act that did not help the need in hand. */
  fresh?: (act: Act | null) => Act | null;
  /** An act that brings more of another thing first, up the chain. */
  up?: (item: string) => Act | null;
  /** The same, with why nothing can be done. */
  bring?: (item: string) => Answer;
  /** Those that keep a state of their own. */
  food?: Food;
  cuts?: Shortcuts;
}

export type Lever<A = Answer> = (k: Knowledge, want: Want) => Generator<A>;

/** The answers of these levers, in their order, each asked only once the one before has been looked at. */
export function* answers<A>(k: Knowledge, levers: readonly Lever<A>[], want: Want): Generator<A> {
  for (const lever of levers) yield* lever(k, want);
}
