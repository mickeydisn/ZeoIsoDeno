/** The world's clock in the worker: it advances with the game loop and says when a new day starts. */
import { emitNews } from "@iso-game/protocol/toScreen.ts";
import { clockOf, type ClockSettings } from "@iso-engine/game/clock.ts";
import type { TEmit } from "@iso-game/protocol/toScreen.ts";

/** The 2D world's calendar: a day of 24 minutes (as the game), one day per month, so a season in three days. */
export const DAY_SETTINGS: ClockSettings = {
  dayMinutes: 24,
  monthDays: 1,
  startMonth: 3, // March: the first day is a spring day
  startHour: 8,
  winterRegrow: 2,
  seasonNames: ["Spring", "Summer", "Autumn", "Winter"],
  monthNames: [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ],
};

/** A pause (tab hidden, slow frame) never counts for more than this. */
const MAX_STEP_SECONDS = 1;

export function dayEvent(time: number) {
  const k = clockOf(time, DAY_SETTINGS);
  const text = `Day ${k.day + 1}, ${DAY_SETTINGS.seasonNames[k.season]}`;
  return { day: k.day, hour: k.hour, time, text };
}

/** Adds `seconds` to the world's time; emits `newDay` when the day changes. */
export function advanceClock(state: { clockTime: number; clockHour: number }, seconds: number, emit: TEmit): void {
  const before = clockOf(state.clockTime, DAY_SETTINGS).day;
  state.clockTime += Math.min(MAX_STEP_SECONDS, Math.max(0, seconds));
  const now = clockOf(state.clockTime, DAY_SETTINGS);
  state.clockHour = now.hour;
  if (now.day !== before) emitNews(emit, "newDay", dayEvent(state.clockTime));
}
