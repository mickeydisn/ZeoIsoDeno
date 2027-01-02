/**
 * What the day of the inhabitants (dailyLife.ts) says to the rest of the game: its numbers, the hour it is, who is on a
 * break and how fast a rested person works.
 */
import { clockOf, TWILIGHT } from "./clock.ts";
import type { Citizen, GameState, Placed, Rules } from "../types.ts";

/** The numbers of the day, `settings.lively.day`. */
export interface DayRules {
  /** The first hour of the meals, the hours they spread over, the last hour one looks for food. */
  noon: number;
  spread: number;
  late: number;
  /** Seconds to eat, to sit. */
  eat: number;
  sit: number;
  /** Tiles to a seat, from the food, the home or the work; tiles crossed without a path. */
  reach: number;
  /** Hours of sleep, before dawn. */
  sleep: number;
  /** What a good night adds to the pace; each other food eaten lately (3 at most), a meal at a decoration. */
  rested: number;
  variety: number;
  cosy: number;
  /** One in this many stays up at a lit post. */
  watch: number;
  /** From this age somebody who found nothing to eat slows the village: the share of a full lack before `needsFrom`. */
  hungryFrom: number;
  hungry: number;
  /** The load factor of one hungry or badly slept, and of one well slept and fed; the rest under and over which. */
  vigourLow: number;
  vigourHigh: number;
  badRest: number;
  goodRest: number;
  /** What a hungry one loses of its pace. */
  hungryPace: number;
}
export const DAY: DayRules = { noon: 11, spread: 2.5, late: 20, eat: 12, sit: 16, reach: 14, sleep: 4.5, rested: 0.4, variety: 0.01, cosy: 0.02, watch: 4, hungryFrom: 2, hungry: 0.25, vigourLow: 0.8, vigourHigh: 1.2, badRest: 0.5, goodRest: 0.9, hungryPace: 0.1 };

const BREAKS: readonly string[] = ["toFood", "take", "toSeat", "seat", "toBed", "sleep"];
/** Is it eating, resting or sleeping (its work waits)? */
export const onBreak = (z: Citizen): boolean => BREAKS.includes(z.phase);

export interface Now {
  day: number;
  hour: number;
  /** Game seconds of an hour, and until the next dawn. */
  hourLength: number;
  dawnIn: number;
  /** The night: the number of its morning. */
  night: number;
  dusk: number;
}
export function nowOf(s: GameState, rules: Rules): Now {
  const set = rules.settings, k = clockOf(s.time, set, s.clockStart), hourLength = set.dayMinutes * 60 / 24, dawn = k.rise - TWILIGHT;
  const left = (dawn - k.hour + 24) % 24;
  return { day: k.day, hour: k.hour, hourLength, dawnIn: left * hourLength, night: k.day + (dawn > k.hour ? 0 : 1), dusk: k.set };
}

/** How fast one works and walks (1: as without a day). */
export function paceOf(rules: Rules, z: Citizen): number {
  const d = rules.settings.lively?.day;
  if (!d || z.robot) return 1;
  const t = z.day;
  const pace = 1 + d.rested * (t?.rest ?? 1) + d.variety * Math.max(0, new Set(t?.last ?? []).size - 1) + (t?.cosy ? d.cosy : 0);
  return t?.hungry ? pace * (1 - d.hungryPace) : pace;
}

/** The load factor of the food and the sleep (1: as without a day). */
export function vigourOf(rules: Rules, z: Citizen): number {
  const d = rules.settings.lively?.day, t = z.day;
  if (!d || z.robot || !t) return 1;
  if (t.hungry || (t.rest !== undefined && t.rest < d.badRest)) return d.vigourLow;
  return (t.rest ?? 0) >= d.goodRest && t.last?.length ? d.vigourHigh : 1;
}
/** The mean pace of those at work at `p` (1 with nobody). `among`: where to look for them. */
export function crewPace(s: GameState, rules: Rules, p: Placed, among: readonly Citizen[] = s.citizens): number {
  if (!rules.settings.lively?.day) return 1;
  let sum = 0, n = 0;
  for (const z of among) if (z.job === p.id && z.phase === "work") sum += paceOf(rules, z), n++;
  return n ? sum / n : 1;
}
