/**
 * What the robot does for the next rank of its place, like a player who reads the window "Ville":
 * the research that opens the homes asked for, then enough of these homes.
 */
import { RANKS } from "../../../../libs/engine/game/towns/cityRules.ts";
import type { GameState, Rules, Stack } from "../../../../libs/engine/game/types.ts";

const HOME = { craftsman: "timberhouse", townsman: "townblock" } as const;

/** The homes the next rank asks for: the building and how many of it are needed. */
export function rankHomes(s: GameState, rules: Rules): { id: string; most: number }[] {
  const next = RANKS[(s.city?.rank ?? 0) + 1];
  // a rank of a later age waits: its researches would be refused, and no other would be chosen
  if (!next || next.age > s.age) return [];
  return next.asks.flatMap((a) => {
    // bread is baked: an oven, and wheat for it
    if ("made" in a && a.made === "bread") return [{ id: "field", most: 3 }, { id: "grainpicker", most: 2 }, { id: "bakery", most: 1 }];
    // a building the rank names (a school, a station)
    if ("builds" in a) return rules.builds.some((b) => b.id === a.builds[0] && b.age <= s.age) && a.builds.includes("station") ? [{ id: "station", most: 1 }] : [];
    if (!("people" in a) || !a.kind || a.kind === "villager") return [];
    const def = rules.builds.find((b) => b.id === HOME[a.kind as keyof typeof HOME]);
    return def && def.age <= s.age ? [{ id: def.id, most: Math.ceil(a.people / (def.houses ?? 1)) }] : [];
  });
}

/** What must be made for the next rank: the goods of its lines and what its missing buildings cost. */
export function rankGoods(s: GameState, rules: Rules): Stack[] {
  const out: Stack[] = [], next = RANKS[(s.city?.rank ?? 0) + 1];
  if (!next || next.age > s.age) return out;
  for (const a of next.asks) {
    if ("made" in a) out.push({ id: a.made, n: Math.max(0, a.n - (s.stats.produced[a.made] ?? 0)) });
    if ("item" in a) out.push({ id: a.item, n: a.n });
  }
  for (const h of rankHomes(s, rules)) {
    const missing = h.most - s.placed.filter((q) => q.build === h.id).length;
    if (missing > 0) out.push(...rules.builds.find((b) => b.id === h.id)!.cost.map((c) => ({ id: c.id, n: c.n * missing })));
  }
  return out;
}

/** The researches that open those homes. */
export function rankStudies(s: GameState, rules: Rules) {
  const builds = rankHomes(s, rules).map((h) => h.id);
  if (builds.includes("field")) builds.push("grainpicker");
  return rules.unlocks.filter((u) => !s.unlocks.includes(u.id) && u.effects.builds?.some((b) => builds.includes(b)));
}
