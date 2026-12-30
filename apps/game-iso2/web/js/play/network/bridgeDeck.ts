/**
 * What a path tile is, and the decks of the bridges: their level and how much they raise who walks on them. A leaf of
 * paths.ts and climb.ts, which both read it. Pure.
 */
import { DECK_MOST } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import type { GameState, PathTile } from "../../../../../../libs/engine/game/types.ts";
import { lowDeck } from "../../../../../../libs/engine/game/water/deck.ts";
import { type Ground, key, levelAt, round3 } from "./geo.ts";

export type Family = "road" | "rail" | "belt";
export const kindOf = (tile: PathTile): string => tile === true ? "planks" : tile;
export const familyOf = (tile: PathTile): Family => tile === "rail" ? "rail" : tile === "belt" || tile === "strap" ? "belt" : "road";

/** The level of a bridge over (x, y): its own when it is high, else the one flat deck of the whole bridge (deck.ts). */
export function deckLevel(s: Pick<GameState, "bridges" | "paths" | "decks">, land: Ground, x: number, y: number): number {
  return s.decks?.[key(x, y)] ?? lowDeck(s, (i, j) => land.level(i, j), x, y).level;
}

/** The levels of a deck over (x, y) past what its pictures stand on (DECK_MOST): its piece is raised by them. */
export function deckBeyond(s: Pick<GameState, "bridges" | "paths" | "decks">, land: Ground, x: number, y: number): number {
  return key(x, y) in s.bridges ? Math.max(0, deckLevel(s, land, x, y) - land.level(x, y) - DECK_MOST) : 0;
}

/** The ground with each bridge tile at the level of its deck. */
export const deckGround = (s: Pick<GameState, "bridges" | "paths" | "decks">, land: Ground): Ground => ({
  level: (x, y) => key(x, y) in s.bridges ? deckLevel(s, land, x, y) : land.level(x, y),
});

/** The top of a road bridge's planks above the level of its banks, in levels (a rail bridge is flush). */
const DECK_TOP = 0.4;

/**
 * The levels to add to whoever stands at (x, y) - a person, a cart, a robot - so that he walks on the
 * deck of a bridge instead of the water or the hollow under it; 0 away from the bridges, rising over
 * the half tile before one. `land`: the map's own levels (same base as `state.earth`, applied here).
 */
export function deckLift(s: Pick<GameState, "bridges" | "paths" | "decks" | "earth" | "canals">, land: Ground, x: number, y: number): number {
  const dug: Ground = { level: (i, j) => s.canals?.[key(i, j)] ?? s.earth?.[key(i, j)] ?? land.level(i, j) }, decks = deckGround(s, dug);
  const top: Ground = {
    level: (i, j) => {
      const k = key(i, j), rail = s.paths[k] !== undefined && familyOf(s.paths[k]) === "rail";
      return decks.level(i, j) + (k in s.bridges && !rail ? DECK_TOP : 0);
    },
  };
  return round3(levelAt(top, x, y) - levelAt(dug, x, y));
}
