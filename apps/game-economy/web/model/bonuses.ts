/**
 * The research bonuses, one by one: the village as it runs with a research bought and without it (before/after).
 * Pure: the rules and the village input (village.ts). Only the researches that change the village are listed.
 */
import type { Rules } from "../../../../libs/engine/game/types.ts";
import { village, type VillageInput } from "./village.ts";

/** The effects the village model reads (carry, walk, posts, houses, fed). */
export const VILLAGE_BONUS_KEYS = ["carry", "walk", "posts", "houses", "fed"] as const;

export interface VillageKpis {
  beds: number;
  population: number;
  missingWorkers: number;
  carriers: number;
  carriedPerMin: number;
  stable: boolean;
}

export interface BonusRow {
  id: string;
  name: string;
  effects: string[];
  /** Bought in the village input already (so "without" is the before). */
  bought: boolean;
  without: VillageKpis;
  with: VillageKpis;
}

const kpis = (r: ReturnType<typeof village>): VillageKpis => ({
  beds: r.beds,
  population: r.population,
  missingWorkers: r.missingWorkers,
  carriers: r.carriers,
  carriedPerMin: r.carriedPerMin,
  stable: r.stable,
});

/** Every research of `rules` with a village effect: its KPIs with it, and without it, on the given village. */
export function bonusRows(rules: Rules, input: VillageInput): BonusRow[] {
  const bought = new Set(input.params?.unlocks ?? []);
  return rules.unlocks
    .filter((u) => VILLAGE_BONUS_KEYS.some((k) => u.effects[k] !== undefined))
    .map((u) => {
      const has = bought.has(u.id);
      const withList = has ? [...bought] : [...bought, u.id];
      const withoutList = withList.filter((x) => x !== u.id);
      const effects = VILLAGE_BONUS_KEYS.filter((k) => u.effects[k] !== undefined).map((k) => `${k} ${JSON.stringify(u.effects[k])}`);
      return {
        id: u.id,
        name: u.name,
        effects,
        bought: has,
        without: kpis(village(rules, { ...input, params: { ...input.params, unlocks: withoutList } })),
        with: kpis(village(rules, { ...input, params: { ...input.params, unlocks: withList } })),
      };
    });
}
