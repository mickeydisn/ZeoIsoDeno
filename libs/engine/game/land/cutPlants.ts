/**
 * The plants cut and the hits given (`harvested`, `hits`): thousands in an old village, so a step shares them with the
 * state it starts from (clone.ts) and copies them only when it changes one.
 */
import { byKey } from "../saves/clone.ts";
import type { GameState } from "../types.ts";

/** The records already copied: the state each copy was made for. */
const owners = new WeakMap<object, GameState>();
const dues = new WeakMap<GameState["harvested"], number>();

/** The cut plants (or the hits given) of the state being built, to change them: a copy, made at the first change of the step. Cut plants are changed by `setCut` only. */
export function mine<K extends "harvested" | "hits">(s: GameState, key: K): GameState[K] {
  if (owners.get(s[key]) !== s) {
    const from = s[key], to = byKey(from);
    owners.set(s[key] = to, s);
    const due = key === "harvested" ? dues.get(from as GameState["harvested"]) : undefined;
    if (due !== undefined) dues.set(to as GameState["harvested"], due);
  }
  return s[key];
}

/** A plant is cut until `until` (null: for good), or back (undefined): the next one due is kept, not looked for again. */
export function setCut(s: GameState, key: string, until: number | null | undefined) {
  const harvested = mine(s, "harvested"), due = dues.get(harvested), was = harvested[key];
  if (until === undefined) delete harvested[key];
  else harvested[key] = until;
  if (due === undefined) return;
  // the one that was due first went away: the next is not known any more
  if (was === due && until !== was) dues.delete(harvested);
  else if (until !== undefined && until !== null && until < due) dues.set(harvested, until);
}

/** When the next cut plant is back (Infinity: none comes back). Worked out again only after a change. */
export function nextDue(harvested: GameState["harvested"]): number {
  let due = dues.get(harvested);
  if (due === undefined) {
    due = Infinity;
    for (const k in harvested) due = Math.min(due, harvested[k] ?? Infinity);
    dues.set(harvested, due);
  }
  return due;
}
