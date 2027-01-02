/**
 * Who may hold a place by the age of the home (`settings.ageWork`, rules/ageBands.ts). Without the setting nothing is
 * refused and the ages of the trades are those of the buildings, as ever. Cheap: asked every second for everybody. Pure.
 */
import { placedOf } from "../kinds.ts";
import { ageWorkOf, isResearchPlace, mayWork, workAge } from "../rules/ageBands.ts";
import { tradeAge } from "../rules/lookup.ts";
import type { Citizen, GameState, Placed, Rules, Why } from "../types.ts";

export interface Trade {
  /** Null: anyone (carriers, trade, what has no trade age). */
  age: number | null;
  research: boolean;
}

const TRADES = new WeakMap<Rules, Map<string, Trade>>();

/** The trade of `p`, read once for each building, quarter and kind of block. */
export function tradeOf(s: GameState, rules: Rules, p: Placed): Trade {
  let all = TRADES.get(rules);
  if (!all) TRADES.set(rules, all = new Map());
  const key = `${p.build} ${p.part ? `${placedOf(s, p.part.of)?.build} ${p.part.kind}` : ""}`;
  let t = all.get(key);
  if (!t) all.set(key, t = { age: workAge(s, rules, p), research: isResearchPlace(s, rules, p) });
  return t;
}

/** The age of the trade of `p` for the speed of the home: by the block with the setting, else by the building. */
export const placeAge = (s: GameState, rules: Rules, p: Placed): number | null => ageWorkOf(rules) ? tradeOf(s, rules, p).age : tradeAge(rules, p.build);

/** May somebody living at an age `homeAge` hold the place `p`? (`undefined`: not lodged yet, nothing is refused.) */
export function ageAllows(s: GameState, rules: Rules, homeAge: number | undefined, p: Placed): boolean {
  if (homeAge === undefined || !ageWorkOf(rules)) return true;
  const t = tradeOf(s, rules, p);
  return t.age === null || mayWork(rules, homeAge, t.age, t.research);
}

/** Does the home of `z` keep it out of `p`? Robots have none. */
export const homeBars = (s: GameState, rules: Rules, z: Citizen, p: Placed): boolean => !z.robot && !ageAllows(s, rules, z.lives?.age, p);

/** "de l'âge 5", "des âges 4 et 5", "des âges 3 à 6". */
const agesWords = (from: number, to: number) => from === to ? `de l'âge ${from}` : `des âges ${from} ${to - from > 1 ? "à" : "et"} ${to}`;

/** Why `z` may not hold `p`, with the homes that may; null: it may. */
export function homeWhy(s: GameState, rules: Rules, z: Citizen, p: Placed): Why | null {
  if (!homeBars(s, rules, z, p)) return null;
  const set = ageWorkOf(rules)!, t = tradeOf(s, rules, p), age = t.age!;
  return { code: "home_age", vars: { ages: t.research ? agesWords(age, age) : agesWords(Math.max(1, age - set.above), age + set.below) } };
}
