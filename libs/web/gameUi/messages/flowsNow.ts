/**
 * `flows()` for what is only shown (lamps, sounds, alerts): it goes through every building, citizen and
 * path, so in a big town it is worked out once for all of them, and not at each look. The rules give a new state
 * at every tick: only a small town, where it is cheap, is read again for each of them.
 */
import { flows, type ItemFlow } from "@iso-engine/game/goods/flows.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

/** Milliseconds a result is kept. */
const KEPT = 750;
/** A reading under this (ms) is made again for each new state. */
const CHEAP = 4;

let last: { s: GameState; rules: Rules; n: number; at: number; out: ReturnType<typeof flows>; cost: number } | null = null;

/** `read`: `flows`, `clock`: milliseconds; both replaced in the tests. */
export function flowsNow(s: GameState, rules: Rules, read = flows, clock = () => performance.now()): ReturnType<typeof flows> {
  const at = clock();
  const now = last;
  if (
    !now || now.rules !== rules || now.n !== s.placed.length || now.s.seed !== s.seed || now.s.planet !== s.planet ||
    (now.s !== s && now.cost < CHEAP) || at - now.at > Math.max(KEPT, now.cost * 20)
  ) {
    const out = read(s, rules);
    // a big town costs hundreds of milliseconds: it is then kept longer (5 % of the time at most)
    last = { s, rules, n: s.placed.length, at, out, cost: clock() - at };
    return out;
  }
  return now.out;
}

/** The goods that move or that are owned, as `flows()` gives them. */
export const rowsOf = (s: GameState, rules: Rules): ItemFlow[] => flows(s, rules).items.filter((i) => i.producedPerMin > 0 || i.consumedPerMin > 0 || i.stock > 0 || i.blocker);
