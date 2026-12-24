/** A small sound game of Iso game 2 for the tests of the saves. */
import { newGame } from "../../../engine/game/state.ts";
import type { GameState } from "../../../engine/game/types.ts";
import { rules } from "../../../engine/game/tests/helpers.ts";

export const land = { id: "bois-vallee-V-4K7M2", map: "bois-vallee", code: "V-4K7M2" };

export function game(time = 120, world = land.id): GameState {
  const state = newGame(rules, { world });
  state.time = time;
  return JSON.parse(JSON.stringify(state));
}

/** As a save content. */
export function saved(time?: number) {
  return game(time) as unknown as Record<string, unknown>;
}
