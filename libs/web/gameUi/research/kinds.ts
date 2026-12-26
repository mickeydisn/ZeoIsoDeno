/** What a research brings, told by its `effects` in the rules: the same four words on a tile, the legend and the panel. */
import type { Rules, UnlockDef } from "@iso-engine/game/types.ts";

export type Brings = "one" | "several" | "better" | "other";

export const BRINGS: readonly [Brings, string][] = [["one", "Un bâtiment"], ["several", "Plusieurs bâtiments"], ["better", "Amélioration"], ["other", "Autre"]];
export const bringsName = (k: Brings): string => BRINGS.find(([id]) => id === k)![1];

/** The effects that make better what exists. */
const BETTER = ["posts", "carry", "bag", "walk", "houses", "fed", "brush", "builders", "bridgeMax"] as const;

/** Buildings win over the rest; a composed building (one that grows) counts as several. */
export function kindOf(rules: Rules, u: UnlockDef): Brings {
  const builds = u.effects.builds ?? [];
  if (builds.length) return builds.length > 1 || rules.builds.find((b) => b.id === builds[0])?.grows ? "several" : "one";
  return BETTER.some((e) => u.effects[e] !== undefined) ? "better" : "other";
}
