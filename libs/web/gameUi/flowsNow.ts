/**
 * `flows()` for what is only shown (lamps, sounds, alerts): it goes through every building, citizen and
 * path, so in a big town it is worked out once for all of them, and not at each look.
 */
import { flows } from "@iso-engine/game/flows.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

/** Milliseconds a result is kept. */
const KEPT = 750;

let last: { s: GameState; rules: Rules; n: number; at: number; out: ReturnType<typeof flows>; cost: number } | null = null;

export function flowsNow(s: GameState, rules: Rules): ReturnType<typeof flows> {
  const at = performance.now();
  let now = last;
  if (!now || now.s !== s || now.rules !== rules || now.n !== s.placed.length || at - now.at > Math.max(KEPT, now.cost * 20)) {
    const out = flows(s, rules);
    // a big town costs hundreds of milliseconds: it is then kept longer (5 % of the time at most)
    last = now = { s, rules, n: s.placed.length, at, out, cost: performance.now() - at };
  }
  return now.out;
}
