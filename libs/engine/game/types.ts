/**
 * The types of the game rules: what a rules file says (Rules), what a game
 * is at one moment (GameState), what the player asks (Action) and what the
 * rules answer (GameEvent).
 *
 * Pure and browser-safe: no DOM, no Deno, nothing but data. Every type here
 * is plain JSON, so a state can be saved and an action sent to a worker.
 *
 * Positions use the tile coordinates of the map (x, y). A citizen's position
 * is continuous (a tile and a fraction): the page only draws it.
 * Text shown to the player lives in the rules file (`texts`, item names),
 * in French; the code only knows codes like "bag_full".
 */

// Where the types live:
//   types/shared.ts     Point, Stack, PathTile, PathKind
//   types/rules.ts      items, recipes, harvests, builds (Rules file, part 1)
//   types/rulesGoals.ts conditions, objectives, unlocks, orders, Settings, Rules
//   types/state.ts      GameState, Citizen, Placed..., and the world view
//   types/actions.ts    Action and GameEvent
// This file only re-exports them, so importers do not change.

export * from "./types/shared.ts";
export * from "./types/rules.ts";
export * from "./types/rulesGoals.ts";
export * from "./types/state.ts";
export * from "./types/actions.ts";
