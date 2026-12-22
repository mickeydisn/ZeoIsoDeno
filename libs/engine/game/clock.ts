/**
 * The clock of the world: the hour of the day and the season, worked out from
 * `state.time` alone (pure: nothing is stored, so old saves just work).
 * One day lasts `settings.dayMinutes` real minutes, one season `settings.seasonDays` days.
 */
import type { Settings } from "./types.ts";

export type ClockSettings = Pick<Settings, "dayMinutes" | "seasonDays" | "startHour" | "winterRegrow" | "seasonNames">;

export interface Clock {
  /** Days since the start (0 = the first day). */
  day: number;
  /** Hour of the day, 0 to 24 (16.5 = half past four). */
  hour: number;
  /** 0 spring, 1 summer, 2 autumn, 3 winter. */
  season: number;
  /** Year (0 = the first). */
  year: number;
  /** Day inside the season, from 1. */
  dayInSeason: number;
  /** How far in the season, 0 to 1 (to blend one season into the next). */
  seasonT: number;
}

export function clockOf(time: number, c: ClockSettings): Clock {
  const dayLen = c.dayMinutes * 60;
  // the game starts at `startHour`
  const days = time / dayLen + c.startHour / 24;
  const day = Math.floor(days);
  const hour = (days - day) * 24;
  const inYear = days / c.seasonDays; // seasons passed
  const season = Math.floor(inYear) % 4;
  return { day, hour, season, year: Math.floor(inYear / 4), dayInSeason: (Math.floor(days) % c.seasonDays) + 1, seasonT: inYear - Math.floor(inYear) };
}

/** Plants take longer to grow back in winter. */
export function regrowFactor(time: number, c: ClockSettings): number {
  return clockOf(time, c).season === 3 ? c.winterRegrow : 1;
}

/** "Jour 3, 17 h 30 : Automne" */
export function clockText(k: Clock, c: ClockSettings): string {
  const h = Math.floor(k.hour), m = Math.floor((k.hour - h) * 60 / 10) * 10;
  return `${c.seasonNames[k.season]}, jour ${k.dayInSeason} · ${h} h ${String(m).padStart(2, "0")}`;
}
