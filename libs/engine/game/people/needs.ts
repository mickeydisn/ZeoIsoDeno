/**
 * The needs of the village (food, sleep, warmth, 0 to 1), counted once a game second from the age
 * `settings.needsFrom`. A lack slows the work; on a hard difficulty citizens also leave.
 *
 *   food    the food in the reserves for one meal (or 1 while the village is fed by its research)
 *   sleep   the share of citizens who live near their work (`settings.sleepReach` tiles by the paths, see `farFromWork`)
 *   warmth  in winter, the share of citizens whose home is near a fire or is a real house
 */
import { clockOf, phaseOf } from "../day/clock.ts";
import { builtOf, placedOf } from "../kinds.ts";
import type { Ctx } from "../ctx.ts";
import { difficultyOf } from "../day/difficulty.ts";
import { centerOf } from "../roads/graph.ts";
import type { Needs } from "../types/life.ts";
import { isLit } from "../day/light.ts";
import { amountOf } from "../goods/piles.ts";
import { fedEffect } from "../research/effects.ts";
import { foodFactor } from "../quarters/bonus.ts";
import { release } from "./leaving.ts";
import { spanBetween } from "../roads/links.ts";
import type { GameState, Rules } from "../types.ts";

/** Tiles from the home `home` to the work `job`, by the paths; as the crow flies when none links them. */
export function homeSpan(c: Ctx, home: number, job: number): number {
  if (home === job) return 0;
  const way = spanBetween(c, home, job);
  if (way !== null) return way;
  const h = placedOf(c.s, home), j = placedOf(c.s, job);
  if (!h || !j) return 0;
  const a = centerOf(h), b = centerOf(j);
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Is that too far to sleep well? */
export const farFromWork = (c: Ctx, home: number, job: number): boolean => homeSpan(c, home, job) > (c.rules.settings.sleepReach ?? 40);

/** Below this, on a hard difficulty, somebody leaves. */
const LEAVE_UNDER = 0.25;

const active = (s: GameState, rules: Rules) => s.age >= (rules.settings.needsFrom ?? Infinity);
/** Before that age, in a game with days (dailyLife.ts): only the food counts, and little: those who found nothing to eat. */
const early = (s: GameState, rules: Rules) => {
  const d = rules.settings.lively?.day;
  return !!d && !active(s, rules) && s.age >= d.hungryFrom;
};
const isWinter = (s: GameState, rules: Rules) => clockOf(s.time, rules.settings, s.clockStart).season === 3;

/** Pieces of food one meal takes: one per citizen, more when hungry or in a hard winter. */
export function mealSize(s: GameState, rules: Rules): number {
  const appetite = foodFactor(s, rules);
  if (!active(s, rules)) return Math.ceil(s.citizens.length * appetite - 1e-9);
  const d = difficultyOf(s, rules);
  const cold = isWinter(s, rules) ? Math.max(1, (rules.settings.winterFood ?? 1.5) * d.winter) : 1;
  return Math.ceil(s.citizens.length * d.hunger * cold * appetite - 1e-9);
}

export function countNeeds(c: Ctx): Pick<Needs, "food" | "sleep" | "warmth" | "far"> {
  const { s, rules } = c;
  const n = s.citizens.length;
  if (!n) return { food: 1, sleep: 1, warmth: 1 };
  const depots = builtOf(s, rules, "depot");
  const stock = depots.reduce((sum, p) => sum + (rules.settings.foods ?? []).reduce((k, id) => k + amountOf(p.store, id), 0), 0);
  const fed = fedEffect(s, rules) && (s.fedUntil ?? 0) > s.time;
  const food = fed || !rules.settings.foods?.length ? 1 : Math.min(1, stock / Math.max(1, mealSize(s, rules)));

  const d = difficultyOf(s, rules);
  const night = !!rules.planets?.find((p) => p.id === s.planet)?.coldNights && phaseOf(s.time, rules.settings, s.clockStart) === "night";
  const cold = (isWinter(s, rules) || night) && d.winter > 0;
  const warmHome = new Map<number, boolean>();
  const far: number[] = [];
  let rested = 0, warm = 0;
  for (const z of s.citizens) {
    const home = placedOf(s, z.home);
    const job = z.job === null ? undefined : placedOf(s, z.job);
    if (!home) continue;
    if (job && farFromWork(c, home.id, job.id)) far.push(z.id);
    else rested++;
    if (!cold) continue;
    let w = warmHome.get(home.id);
    if (w === undefined) warmHome.set(home.id, w = solid(rules, home.build) || isLit(s, rules, home));
    if (w) warm++;
  }
  return { food, far, sleep: rested / n, warmth: cold ? Math.max(0, 1 - (1 - warm / n) * d.winter) : 1 };
}

/** Keeps the cold out by itself: a house, or a reserve people live in; not the huts of the first age. */
const solid = (rules: Rules, build: string): boolean => {
  const def = rules.builds.find((b) => b.id === build);
  return def?.role === "house" || (def?.role === "depot" && !!def.houses);
};

/** 1, or down to 0.7 on normal (less on a harder difficulty) when a need is not met. */
export function needsFactor(s: GameState, rules: Rules): number {
  if (s.needs && early(s, rules)) return 1 - 0.3 * rules.settings.lively!.day!.hungry * (1 - s.needs.food);
  if (!s.needs || !active(s, rules)) return 1;
  const floor = Math.max(0.3, 1 - 0.3 * difficultyOf(s, rules).hunger);
  return floor + (1 - floor) * Math.min(s.needs.food, s.needs.sleep, s.needs.warmth);
}

/** The text codes of what is missing (empty: all is well). */
export function needsWhy(s: GameState): ("famine" | "need_food" | "need_sleep" | "need_warmth")[] {
  const out: ("famine" | "need_food" | "need_sleep" | "need_warmth")[] = s.famine ? ["famine"] : [];
  const n = s.needs;
  if (!n) return out;
  for (const [k, code] of [["food", "need_food"], ["sleep", "need_sleep"], ["warmth", "need_warmth"]] as const) if (n[k] < 1) out.push(code);
  return out;
}

export function stepNeeds(c: Ctx) {
  const { s, rules } = c;
  if (early(s, rules)) {
    if (!s.needs || s.time >= s.needs.at) s.needs = { food: eatenShare(s), sleep: 1, warmth: 1, at: s.time + 1 };
    return;
  }
  if (!active(s, rules) || (s.needs && s.time < s.needs.at)) return;
  const now = countNeeds(c);
  const next: Needs = { ...now, at: s.time + 1 };
  const worst = Math.min(now.food, now.sleep, now.warmth);
  if (difficultyOf(s, rules).leave && worst < LEAVE_UNDER && s.citizens.length > 1) {
    const every = rules.settings.leaveEvery ?? 120;
    const at = s.needs?.leaveAt ?? s.time + every;
    if (s.time >= at) leave(c, needsWhy({ ...s, needs: next })[0]);
    next.leaveAt = s.time >= at ? s.time + every : at;
  }
  s.needs = next;
}

/** The last one who came goes away. */
function leave(c: Ctx, why: string) {
  const z = c.s.citizens[c.s.citizens.length - 1];
  release(c, z);
  c.s.citizens = c.s.citizens.slice(0, -1);
  c.events.push({ type: "citizenLeft", id: z.id, why });
}

/** The share of the village that found something to eat (1 with no day). */
export function eatenShare(s: GameState): number {
  return s.citizens.length ? 1 - s.citizens.filter((z) => z.day?.hungry).length / s.citizens.length : 1;
}

/** The meals in the built stores, and how many days they last (`perDay` 0: nothing is eaten, so for ever). */
export function mealOutlook(s: GameState, rules: Rules) {
  const set = rules.settings, d = set.lively?.day;
  const held = (set.foods ?? []).map((id) => ({ id, n: s.placed.reduce((k, p) => k + (p.built ? p.store.find((x) => x.id === id)?.n ?? 0 : 0), 0) }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  const stock = held.reduce((k, x) => k + x.n, 0);
  const perDay = fedEffect(s, rules) ? mealSize(s, rules) * set.dayMinutes * 60 / set.mealSeconds : d ? s.citizens.length : 0;
  return { held, stock, perDay, days: perDay ? stock / perDay : Infinity };
}

/** What the lack of one need alone takes from the work of all, as a share: `is` at the level `now`, `most` when nothing is left of it. */
export function lackSlowdown(s: GameState, rules: Rules, need: "food" | "sleep" | "warmth", now: number): { is: number; most: number } {
  const lost = (share: number) => 1 - needsFactor({ ...s, needs: { food: 1, sleep: 1, warmth: 1, [need]: share, at: 0 } }, rules);
  return { most: lost(0), is: lost(now) };
}
