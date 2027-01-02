/** The stages of a monument, whether it stands alone or as a block of its quarter: how many are done. Pure. */
import { buildOf } from "../rules/lookup.ts";
import type { GameState, Rules } from "../types.ts";

/** The stages of `build` done so far: all of them once it stands, 0 when it is not placed. */
export function stagesDone(s: GameState, rules: Rules, build: string): number {
  const n = buildOf(rules, build)?.stages?.length ?? 0, p = s.placed.find((q) => q.build === build);
  return !p ? 0 : p.built ? n : Math.floor(p.progress * n + 1e-9);
}
