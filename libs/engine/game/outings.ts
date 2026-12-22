/**
 * Outings: something to go and do near the village, one at a time (a smoking wreck, a game animal, a lost
 * citizen, a hidden seam, a storm to prepare, a falling star). Walking onto the spot on the ground does it;
 * the last spot gives the reward. Never required and nothing is lost when it is missed.
 * Drawn from the seed and the clock; only the progress of the current one is saved (`outing`).
 */
import { createRng } from "../core/rng.ts";
import { Refusal } from "./common.ts";
import type { Ctx } from "./ctx.ts";
import { homeOf } from "./fog.ts";
import { learn } from "./research.ts";
import { receive } from "./stock.ts";
import type { GameState, Point, Rules, Stack, UnlockDef, WorldView } from "./types.ts";

export const OUTING_FIRST = 60, OUTING_EVERY = 80;
/** How near the player must be to the spot, in tiles. */
export const OUTING_REACH = 2.5;

export type OutingKind = "wreck" | "hunt" | "lost" | "storm" | "seam" | "star";
const KINDS: OutingKind[] = ["wreck", "hunt", "seam", "lost", "storm", "star"];
/** Spots to walk onto: the animal runs off twice, the storm needs three stakes. */
const STEPS: Record<OutingKind, number> = { wreck: 1, hunt: 3, seam: 1, lost: 1, storm: 3, star: 1 };
/** Seconds it waits (the star is a race). */
const STAYS: Record<OutingKind, number> = { wreck: 80, hunt: 75, seam: 80, lost: 80, storm: 70, star: 45 };
/** What it gives first, when the game has it. */
const GIVES: Record<OutingKind, string[]> = { wreck: ["rope", "wood"], hunt: ["meat", "hide"], seam: ["stone"], lost: ["fiber"], storm: ["wood"], star: ["stone"] };

export interface Outing {
  n: number;
  kind: OutingKind;
  /** The spot to reach now. */
  at: Point;
  done: number;
  of: number;
  left: number;
  reward: Stack;
}

export function outingNow(s: GameState, rules: Rules, view?: WorldView): Outing | null {
  const n = Math.floor((s.time - OUTING_FIRST) / OUTING_EVERY);
  if (n < 0 || s.planet) return null;
  const kind = KINDS[n % KINDS.length];
  const left = STAYS[kind] - (s.time - OUTING_FIRST - n * OUTING_EVERY);
  const done = s.outing?.n === n ? s.outing.done : 0, of = STEPS[kind];
  if (left <= 0 || done >= of) return null;
  const rng = createRng(Math.imul(s.seed | 0, 17) + n + 1), home = homeOf(s);
  let at = home;
  for (let step = 0; step <= done; step++) {
    // a few tries, so the spot is not in the water
    for (let i = 0; i < 8; i++) {
      const angle = rng() * Math.PI * 2, far = step ? 4 + rng() * 3 : 9 + rng() * 9, from = step ? at : home;
      const p = { x: Math.round(from.x + Math.cos(angle) * far), y: Math.round(from.y + Math.sin(angle) * far) };
      if (i === 7 || !view?.water?.([p]).length) {
        at = p;
        break;
      }
    }
  }
  const item = GIVES[kind].find((id) => rules.items.some((i) => i.id === id)) ?? rules.items[0].id;
  return { n, kind, at, done, of, left, reward: { id: item, n: 8 + 4 * s.age } };
}

/** A find that opens something: the cheapest research that could be started now. */
function plan(s: GameState, rules: Rules): UnlockDef | undefined {
  const size = (u: UnlockDef) => u.cost.reduce((n, c) => n + c.n, 0);
  return rules.unlocks
    .filter((u) => !u.auto && !s.unlocks.includes(u.id) && s.research?.unlock !== u.id && (u.age ?? 1) <= s.age && (u.needs ?? []).every((x) => s.unlocks.includes(x)))
    .sort((a, b) => size(a) - size(b))[0];
}

/** The player is on the spot of the outing `n`. */
export function searchSpot(c: Ctx, n: number): void {
  const { s, rules } = c, o = outingNow(s, rules, c.view);
  if (!o || o.n !== n) throw new Refusal("visit_gone");
  if (!s.player || Math.hypot(s.player.x - o.at.x - 0.5, s.player.y - o.at.y - 0.5) > OUTING_REACH) throw new Refusal("too_far");
  s.outing = { n, done: o.done + 1 };
  if (o.done + 1 < o.of) return;
  if (!receive(c, [o.reward])) throw new Refusal("bag_full");
  // the first wreck of each age holds the plan of a research
  let found: UnlockDef | undefined;
  if (o.kind === "wreck" && (s.plansFound ?? 0) < s.age && (found = plan(s, rules))) {
    s.plansFound = s.age;
    learn(c, found);
  }
  c.events.push({ type: "outingDone", kind: o.kind, item: o.reward.id, n: o.reward.n, plan: found?.name });
}
