/**
 * What a good is worth: minutes of one person for one piece, all it is made of counted, at an age. A by-product is worth
 * what it costs to pick up. Used by the exchanges (trades.ts) and the comparisons before / after.
 * Imported by ranks.ts, trades.ts, tradeGains.ts and propose/villages.ts; prints nothing.
 */
import { idealOf, sources } from "../../../../libs/engine/game/mayor/know/ideal.ts";
import { loadHabits } from "../../../../libs/engine/game/mayor/know/habits.ts";
import { habitudes } from "./towns.ts";
import type { Rules } from "../../../../libs/engine/game/types.ts";

loadHabits(habitudes());

/** By good, at `age`: the cheapest way the rules have then. */
export function valeursDe(rules: Rules, age: number): (id: string) => number {
  const source = sources(rules, age), out = new Map<string, number>();
  return (id) => {
    let n = out.get(id);
    if (n === undefined) out.set(id, n = idealOf([{ id, n: 100 }], { people: 1, minutes: 1, source }).work / 100);
    return n;
  };
}
