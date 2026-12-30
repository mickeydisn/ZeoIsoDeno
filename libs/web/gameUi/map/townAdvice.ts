/** A page that knows its land may advise against founding here: it says why and where to go instead. */
import { areaSize, homeOf, revealed } from "@iso-engine/game/land/fog.ts";
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";

export const townAdvice: { check?: (at: Point, kind: string, s: GameState, rules: Rules) => { why: string; at: Point } | null } = {};

/** Seen, and far enough from the camp and the other towns: what the rules ask of the place itself. */
export function openForTown(s: GameState, rules: Rules, p: Point): boolean {
  const gap = (rules.settings.townDistance ?? 2) * areaSize(rules);
  return revealed(s, rules, p.x, p.y) && [homeOf(s), ...(s.towns ?? [])].every((t) => Math.hypot(t.x - p.x, t.y - p.y) >= gap);
}
