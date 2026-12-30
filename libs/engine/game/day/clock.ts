/**
 * The clock of the world: the hour, the month, the season and the hours of the sun,
 * worked out from `state.time` (pure; `state.clockStart` is only set on old saves).
 * One day lasts `settings.dayMinutes` real minutes, one month `settings.monthDays` days.
 */
import type { Settings } from "../types.ts";

export type ClockSettings = Pick<Settings, "dayMinutes" | "monthDays" | "startMonth" | "startHour" | "winterRegrow" | "seasonNames" | "monthNames">;

export interface Clock {
  /** Days since the start (0 = the first day). */
  day: number;
  /** Hour of the day, 0 to 24 (16.5 = half past four). */
  hour: number;
  /** 0 January to 11 December. */
  month: number;
  /** 0 spring (March to May), 1 summer, 2 autumn, 3 winter. */
  season: number;
  /** Year (0 = the first, it turns in January). */
  year: number;
  /** Day inside the month, from 1. */
  dayInMonth: number;
  /** How far in the season, 0 to 1 (to blend one season into the next). */
  seasonT: number;
  /** Sunrise and sunset of this moment, in hours. */
  rise: number;
  set: number;
}

/** Sunrise and sunset in the middle of each month, January first (as in France). */
const RISE = [8.5, 7.9, 7, 6.75, 6.2, 6, 6.2, 6.75, 7.5, 8.1, 8, 8.5];
const SET = [17.25, 18.25, 19, 20.5, 21.4, 22, 21.8, 21, 20, 19, 17.5, 17.25];

/** `at`: months since the 1st of January, with its fraction. Runs on without a step from one day to the next. */
export function sunTimes(at: number): { rise: number; set: number } {
  const p = (((at - 0.5) % 12) + 12) % 12, i = Math.floor(p), f = p - i, j = (i + 1) % 12;
  return { rise: RISE[i] + (RISE[j] - RISE[i]) * f, set: SET[i] + (SET[j] - SET[i]) * f };
}

export function clockOf(time: number, c: ClockSettings, clockStart?: number): Clock {
  // the game starts at `startHour`, the 1st of `startMonth`
  const days = time / (c.dayMinutes * 60) + (clockStart ?? c.startHour / 24);
  const day = Math.floor(days);
  const hour = (days - day) * 24;
  const at = c.startMonth - 1 + days / c.monthDays; // months since the first January
  const month = Math.floor(at) % 12;
  const inSeasons = (at + 10) / 3; // March opens a season
  return {
    day,
    hour,
    month,
    season: Math.floor(inSeasons) % 4,
    year: Math.floor(at / 12),
    dayInMonth: (day % c.monthDays) + 1,
    seasonT: inSeasons - Math.floor(inSeasons),
    ...sunTimes(at),
  };
}

/** Lengths of dawn and dusk, in hours of the game. */
export const TWILIGHT = 0.75;

/**
 * The hour on the scale of the light's colours (night until 4.8, dawn 6.6, noon 13,
 * dusk 19.2, night again at 22), stretched so that dawn ends at sunrise and dusk starts at sunset.
 */
export function lightHour(hour: number, rise: number, set: number): number {
  const at = [0, rise - TWILIGHT, rise, rise + 1.5, (rise + set) / 2, set - 1.5, set, set + 0.4, set + TWILIGHT, 24];
  const to = [0, 4.8, 6.6, 9, 13, 16.5, 19.2, 20.5, 22, 24];
  let i = 0;
  while (i < at.length - 2 && hour >= at[i + 1]) i++;
  return to[i] + (to[i + 1] - to[i]) * Math.min(1, Math.max(0, (hour - at[i]) / (at[i + 1] - at[i])));
}

/** Plants take longer to grow back in winter. */
export function regrowFactor(time: number, c: ClockSettings, clockStart?: number): number {
  return clockOf(time, c, clockStart).season === 3 ? c.winterRegrow : 1;
}

/** "17 h 30": `step` rounds the minutes down. */
export function hourText(hour: number, step = 5): string {
  const all = Math.floor((hour * 60) / step + 1e-6) * step;
  return `${Math.floor(all / 60)} h ${String(all % 60).padStart(2, "0")}`;
}

/** "17 h 30 · Octobre, automne" */
export function clockText(k: Clock, c: ClockSettings): string {
  const month = c.monthDays > 1 ? `${k.dayInMonth} ${c.monthNames[k.month].toLowerCase()}` : c.monthNames[k.month];
  return `${hourText(k.hour, 10)} · ${month}, ${c.seasonNames[k.season].toLowerCase()}`;
}

/** "lever 7 h 10, coucher 19 h 05" */
export function sunText(k: Clock): string {
  return `lever ${hourText(k.rise)}, coucher ${hourText(k.set)}`;
}

export type Phase = "dawn" | "day" | "dusk" | "night";

/** The French names the player reads. */
export const PHASE_NAMES: Record<Phase, string> = { dawn: "Aube", day: "Jour", dusk: "Crépuscule", night: "Nuit" };

export function phaseOf(time: number, c: ClockSettings, clockStart?: number): Phase {
  const k = clockOf(time, c, clockStart);
  if (k.hour < k.rise - TWILIGHT || k.hour >= k.set + TWILIGHT) return "night";
  if (k.hour < k.rise) return "dawn";
  return k.hour < k.set ? "day" : "dusk";
}

/** The daylight, 0 (night) to 1 (day), rising through dawn and falling through dusk. */
export function lightAt(time: number, c: ClockSettings, clockStart?: number): number {
  const k = clockOf(time, c, clockStart);
  return Math.min(1, Math.max(0, Math.min((k.hour - k.rise + TWILIGHT) / TWILIGHT, (k.set + TWILIGHT - k.hour) / TWILIGHT)));
}
