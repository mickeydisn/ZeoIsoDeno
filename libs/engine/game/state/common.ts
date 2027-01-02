/** Helpers the sections of the state share: the gestures a plant needs, an ore a research keeps closed (moved from state.ts). */

import { gesture } from "../work/tools.ts";
import type { GameState, HarvestRule, Rules } from "../types.ts";

/** Gestures a plant needs now: fewer with the tool. */
export function hitsNeeded(rule: HarvestRule, s: GameState, rules: Rules): number {
  return Math.max(1, Math.ceil(rule.hits / gesture(rule, s, rules).speed));
}

/** An ore that a research still keeps closed. */
export function oreLocked(s: GameState, rules: Rules, item: string): boolean {
  return rules.unlocks.some((u) => u.effects.ores?.includes(item) && !s.unlocks.includes(u.id));
}
