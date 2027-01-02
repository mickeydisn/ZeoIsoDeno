/** The difficulty of the game: it changes the costs, the hunger and the winter. No difficulty = "normal" = the plain game. */
import type { DifficultyDef } from "../types/life.ts";
import type { GameState, Rules, Stack } from "../types.ts";

const NORMAL: DifficultyDef = { id: "normal", name: "Normal", text: "", cost: 1, hunger: 1, winter: 1, leave: false };

export function difficultyOf(s: GameState, rules: Rules): DifficultyDef {
  return rules.difficulties?.find((d) => d.id === (s.difficulty ?? "normal")) ?? NORMAL;
}

/** A cost multiplied by `factor` (never less than one piece of what was asked). */
export function scaleCost(cost: readonly Stack[], factor = 1): Stack[] {
  return cost.map((st) => ({ id: st.id, n: st.n > 0 ? Math.max(1, Math.round(st.n * factor)) : 0 }));
}
