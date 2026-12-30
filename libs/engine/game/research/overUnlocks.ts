import type { GameState, Rules } from "../types.ts";

interface Known {
  n: number;
  age: number;
  rules: Rules;
  values: Map<string, unknown>;
}
const known = new WeakMap<string[], Known>();

/**
 * What the researches of the village give, worked out once per step under the name `key`: the load of a carrier, the
 * beds... are asked for each inhabitant, and a late village has more than a hundred researches. `find` reads only the
 * researches, the age and the rules.
 */
export function overUnlocks<T>(s: GameState, rules: Rules, key: string, find: () => T): T {
  let k = known.get(s.unlocks);
  if (!k || k.n !== s.unlocks.length || k.age !== s.age || k.rules !== rules) known.set(s.unlocks, k = { n: s.unlocks.length, age: s.age, rules, values: new Map() });
  if (!k.values.has(key)) k.values.set(key, find());
  return k.values.get(key) as T;
}
