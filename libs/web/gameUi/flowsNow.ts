/**
 * `flows()` for what is only shown (lamps, sounds, alerts): it goes through every building, citizen and
 * path, so in a big town it is worked out once for all of them, and not at each look. The rules give a new state
 * at every tick: only a small town, where it is cheap, is read again for each of them.
 */
import { flows } from "@iso-engine/game/flows.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

/** Milliseconds a result is kept. */
const KEPT = 750;
/** A reading under this (ms) is made again for each new state. */
const CHEAP = 4;

let last: { s: GameState; rules: Rules; n: number; at: number; out: ReturnType<typeof flows>; cost: number } | null = null;

/** `read`: `flows`, replaced in the tests. */
export function flowsNow(s: GameState, rules: Rules, read = flows): ReturnType<typeof flows> {
  const at = performance.now();
  let now = last;
  const other = !now || now.rules !== rules || now.n !== s.placed.length || now.s.seed !== s.seed || now.s.planet !== s.planet;
  if (other || (now!.s !== s && now!.cost < CHEAP) || at - now!.at > Math.max(KEPT, now!.cost * 20)) {
    const out = read(s, rules);
    // a big town costs hundreds of milliseconds: it is then kept longer (5 % of the time at most)
    last = now = { s, rules, n: s.placed.length, at, out, cost: performance.now() - at };
  }
  return now.out;
}
