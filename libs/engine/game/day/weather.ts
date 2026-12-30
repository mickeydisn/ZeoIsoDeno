/**
 * The weather: a pure function of the seed and the time (nothing is stored). One weather lasts
 * `settings.weatherHours` game hours. It only counts from the age `settings.weatherFrom`.
 */
import { createRng } from "../../core/rng.ts";
import { clockOf } from "./clock.ts";
import type { WeatherKind } from "../types/life.ts";
import type { GameState, Rules } from "../types.ts";

export function weatherAt(seed: number, time: number, rules: Rules, clockStart?: number): { kind: WeatherKind; power: number } {
  const set = rules.settings;
  const slot = Math.floor(time / (set.dayMinutes * 60 / 24 * (set.weatherHours ?? 6)));
  const rng = createRng((Math.imul(seed | 0, 31) + Math.imul(slot, 104729)) >>> 0);
  const draw = rng(), power = 0.3 + 0.7 * rng();
  const winter = clockOf(time, set, clockStart).season === 3;
  let acc = 0;
  for (const kind of ["rain", "fog", "snow"] as const) {
    const effect = rules.weather?.[kind];
    if (!effect || (kind === "snow" && !winter)) continue;
    acc += effect.chance;
    if (draw < acc) return { kind: winter && kind === "rain" && rules.weather?.snow ? "snow" : kind, power };
  }
  return { kind: "clear", power: 0 };
}

/** The factor the weather puts now on walking or on the fields (1 = nothing). */
export function weatherFactor(s: GameState, rules: Rules, what: "walk" | "field"): number {
  if (!rules.weather || s.age < (rules.settings.weatherFrom ?? Infinity)) return 1;
  const w = weatherAt(s.seed, s.time, rules, s.clockStart);
  return w.kind === "clear" ? 1 : rules.weather[w.kind]?.[what] ?? 1;
}

/** The pace of a planter: the fields (`winterStop`) follow the weather and stop in winter. */
export function fieldPace(s: GameState, rules: Rules, winterStop: boolean | undefined): number {
  if (!winterStop) return 1;
  const stopped = s.age >= (rules.settings.needsFrom ?? Infinity) && clockOf(s.time, rules.settings, s.clockStart).season === 3;
  return stopped ? 0 : weatherFactor(s, rules, "field");
}
