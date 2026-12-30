/**
 * The plants cut and the hits given (`harvested`, `hits`): thousands in an old village, so a step shares them with the
 * state it starts from (clone.ts) and copies them only when it changes one.
 */
import type { GameState } from "../types.ts";

/** The records already copied: the state each copy was made for. */
const owners = new WeakMap<object, GameState>();
const dues = new WeakMap<GameState["harvested"], number>();

/** The cut plants (or the hits given) of the state being built, to change them: a copy, made at the first change of the step. */
export function mine<K extends "harvested" | "hits">(s: GameState, key: K): GameState[K] {
  if (owners.get(s[key]) !== s) owners.set(s[key] = { ...s[key] }, s);
  if (key === "harvested") dues.delete(s.harvested);
  return s[key];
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
