/**
 * The city put in order once for each state of the game, instead of being gone through at every question: a building by
 * its number, the pieces of a quarter, the people of a post. A state never changes once it is given (state.ts), so what
 * was put in order holds until the next one.
 */
import type { Citizen, GameState, Placed } from "../../types.ts";

export interface Index {
  placed: ReadonlyMap<number, Placed>;
  /** The pieces of each quarter, in the order they stand in the state. */
  parts: ReadonlyMap<number, readonly Placed[]>;
  /** The people of each post. */
  crews: ReadonlyMap<number, readonly Citizen[]>;
}

const kept = new WeakMap<GameState, Index>();

function groups<T>(list: readonly T[], key: (x: T) => number | null | undefined): Map<number, T[]> {
  const out = new Map<number, T[]>();
  for (const x of list) {
    const k = key(x), had = k == null ? undefined : out.get(k);
    if (had) had.push(x);
    else if (k != null) out.set(k, [x]);
  }
  return out;
}

export function indexOf(s: GameState): Index {
  let out = kept.get(s);
  if (!out) kept.set(s, out = { placed: new Map(s.placed.map((q) => [q.id, q])), parts: groups(s.placed, (q) => q.part?.of), crews: groups(s.citizens, (z) => z.job) });
  return out;
}
