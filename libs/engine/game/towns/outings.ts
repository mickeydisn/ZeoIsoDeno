/**
 * Outings: something to go and do near the village, one at a time (a smoking wreck, a game animal, a
 * glittering seam, a lost citizen, a storm, a falling star). Each is a small play of a few steps: go to
 * the spot, stay there if the step takes work (`hold` seconds, counted by the page), and the last step
 * gives the reward. Never required and nothing is lost when it is missed.
 * Drawn from the seed and the clock; only the progress of the current one is saved (`outing`).
 */
import { createRng } from "../../core/rng.ts";
import { Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { homeOf } from "../land/fog.ts";
import { learn } from "../research/research.ts";
import { receive } from "../goods/stock.ts";
import type { GameState, Point, Rules, Stack, UnlockDef, WorldView } from "../types.ts";

export const OUTING_FIRST = 60, OUTING_EVERY = 80;
/** How near the player must be to the spot, in tiles. */
export const OUTING_REACH = 2.5;
/** Wider when the step is to come back to the village: its middle may be built over. */
export const OUTING_HOME_REACH = 3.5;

export type OutingKind = "wreck" | "hunt" | "lost" | "storm" | "seam" | "star";
const KINDS: OutingKind[] = ["wreck", "hunt", "seam", "lost", "storm", "star"];
/** What is done on the spot of a step. */
export type OutingVerb = "dig" | "bring" | "tracks" | "catch" | "test" | "find" | "cover";

/** `hold`: seconds to stay on the spot. `home`: the spot is the village. */
interface Step {
  verb: OutingVerb;
  hold: number;
  home?: boolean;
}

const step = (verb: OutingVerb, hold = 0, home = false): Step => ({ verb, hold, home });
const STEPS: Record<OutingKind, Step[]> = {
  wreck: [step("dig", 6), step("bring", 0, true)],
  hunt: [step("tracks", 1), step("tracks", 1), step("catch", 3)],
  seam: [step("test", 4), step("test", 4), step("test", 5)],
  lost: [step("find", 2), step("bring", 0, true)],
  storm: [step("cover", 3), step("cover", 3), step("cover", 3)],
  star: [step("dig", 5), step("bring", 0, true)],
};
/** Seconds it waits (the star is a race). */
const STAYS: Record<OutingKind, number> = { wreck: 80, hunt: 75, seam: 80, lost: 80, storm: 70, star: 60 };
/** What it gives: the first the village has already made (a part that helps to build), else the last. */
const GIVES: Record<OutingKind, string[]> = {
  wreck: ["gear", "hinge", "nail", "rope", "wood"],
  hunt: ["hide", "meat"],
  seam: ["iron_ore", "stone"],
  lost: ["rope", "fiber"],
  storm: ["plank", "wood"],
  star: ["machine_part", "gear", "nail", "stone"],
};

export interface Outing {
  n: number;
  kind: OutingKind;
  /** The spot to reach now, and where the step before was (the village for the first one). */
  at: Point;
  from: Point;
  verb: OutingVerb;
  hold: number;
  reach: number;
  done: number;
  of: number;
  left: number;
  reward: Stack;
}

export function outingNow(s: GameState, rules: Rules, view?: WorldView): Outing | null {
  const n = Math.floor((s.time - OUTING_FIRST) / OUTING_EVERY);
  if (n < 0 || s.planet) return null;
  const kind = KINDS[n % KINDS.length], steps = STEPS[kind];
  const left = STAYS[kind] - (s.time - OUTING_FIRST - n * OUTING_EVERY);
  const done = s.outing?.n === n ? s.outing.done : 0, of = steps.length;
  if (left <= 0 || done >= of) return null;
  const rng = createRng(Math.imul(s.seed | 0, 17) + n + 1), home = homeOf(s);
  let at = home, from = home;
  for (let i = 0; i <= done; i++) {
    from = at;
    if (steps[i].home) {
      at = home;
      continue;
    }
    // a few tries, so the spot is not in the water
    for (let k = 0; k < 8; k++) {
      const angle = rng() * Math.PI * 2, far = i ? 4 + rng() * 3 : 9 + rng() * 9;
      const p = { x: Math.round(from.x + Math.cos(angle) * far), y: Math.round(from.y + Math.sin(angle) * far) };
      if (k === 7 || !view?.water?.([p]).length) {
        at = p;
        break;
      }
    }
  }
  const made = (id: string) => (s.stats.produced[id] ?? 0) > 0 && rules.items.some((i) => i.id === id);
  const item = GIVES[kind].find(made) ?? GIVES[kind].at(-1)!;
  const reach = steps[done].home ? OUTING_HOME_REACH : OUTING_REACH;
  return { n, kind, at, from, verb: steps[done].verb, hold: steps[done].hold, reach, done, of, left, reward: { id: item, n: 8 + 4 * s.age } };
}

/** A tool the village can already make and does not have: the seam gives one. */
function newTool(s: GameState, rules: Rules): string | undefined {
  return rules.recipes.find((r) =>
    rules.items.find((i) => i.id === r.out.id)?.use && !s.tools.includes(r.out.id) && (!r.needs || s.unlocks.includes(r.needs)) &&
    r.in.every((x) => (s.stats.produced[x.id] ?? 0) > 0)
  )?.out.id;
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
  if (!s.player || Math.hypot(s.player.x - o.at.x - 0.5, s.player.y - o.at.y - 0.5) > o.reach) throw new Refusal("too_far");
  s.outing = { n, done: o.done + 1 };
  if (o.done + 1 < o.of) return;
  const tool = o.kind === "seam" ? newTool(s, rules) : undefined;
  const reward = tool ? { id: tool, n: 1 } : o.reward;
  if (!receive(c, [reward])) throw new Refusal("bag_full");
  // the first wreck or star of each age holds the plan of a research
  let found: UnlockDef | undefined;
  if ((o.kind === "wreck" || o.kind === "star") && (s.plansFound ?? 0) < s.age && (found = plan(s, rules))) {
    s.plansFound = s.age;
    learn(c, found);
  }
  c.events.push({ type: "outingDone", kind: o.kind, item: reward.id, n: reward.n, plan: found?.name });
}
