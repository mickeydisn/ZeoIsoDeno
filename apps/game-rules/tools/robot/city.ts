/**
 * What the robot does for the next rank of its place, like a player who reads the window "Ville":
 * the research that opens the homes asked for, then enough of these homes.
 */
import { RANKS } from "../../../../libs/engine/game/cityRules.ts";
import type { GameState, Rules } from "../../../../libs/engine/game/types.ts";

const HOME = { craftsman: "timberhouse", townsman: "townblock" } as const;

/** The homes the next rank asks for: the building and how many of it are needed. */
export function rankHomes(s: GameState, rules: Rules): { id: string; most: number }[] {
  const next = RANKS[(s.city?.rank ?? 0) + 1];
  return (next?.asks ?? []).flatMap((a) => {
    // bread is baked: an oven, and wheat for it
    if ("made" in a && a.made === "bread") return [{ id: "field", most: 3 }, { id: "grainpicker", most: 2 }, { id: "bakery", most: 1 }];
    if (!("people" in a) || !a.kind || a.kind === "villager") return [];
    const def = rules.builds.find((b) => b.id === HOME[a.kind as keyof typeof HOME]);
    return def && def.age <= s.age ? [{ id: def.id, most: Math.ceil(a.people / (def.houses ?? 1)) }] : [];
  });
}

/** The researches that open those homes. */
export function rankStudies(s: GameState, rules: Rules) {
  const builds = rankHomes(s, rules).map((h) => h.id);
  if (builds.includes("field")) builds.push("grainpicker");
  return rules.unlocks.filter((u) => !s.unlocks.includes(u.id) && u.effects.builds?.some((b) => builds.includes(b)));
}
