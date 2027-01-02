/** What the day strip says: weather, season and needs, with the reason of each. Pure. */
import { clockOf, clockText, type Phase, PHASE_NAMES, phaseOf, TWILIGHT } from "@iso-engine/game/day/clock.ts";
import { weatherAt } from "@iso-engine/game/day/weather.ts";
import { mealSize } from "@iso-engine/game/people/needs.ts";
import type { WeatherKind } from "@iso-engine/game/types/life.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

export const WEATHER_TEXT: Record<WeatherKind, { sign: string; name: string }> = {
  clear: { sign: "☀", name: "Beau temps" },
  rain: { sign: "☂", name: "Pluie" },
  fog: { sign: "≋", name: "Brouillard" },
  snow: { sign: "❄", name: "Neige" },
};

export interface Gauge {
  id: "food" | "sleep" | "warmth";
  sign: string;
  name: string;
  /** 0 to 1. */
  value: number;
  /** Shape and colour both say it: "●" fine, "▲" low, "■" bad. */
  level: "ok" | "low" | "bad";
  why: string;
}

export interface DayInfo {
  /** In hours, 0 to 24. `rhythm`: when the people go to bed and eat; absent: they keep no hours. */
  clock: { day: number; hour: number; rise: number; set: number; rhythm?: { bed: number; meal: [number, number] } };
  /** "Mars, 8 h 00": the hour and month. */
  hour: string;
  phase: { id: Phase; name: string };
  /** Null before the weather counts. */
  weather: { kind: WeatherKind; power: number; sign: string; name: string; why: string } | null;
  season: string;
  /** Empty before the needs count. */
  needs: Gauge[];
}

export const levelOf = (v: number): Gauge["level"] => v >= 0.999 ? "ok" : v >= 0.6 ? "low" : "bad";

function gauge(id: Gauge["id"], sign: string, name: string, value: number, ok: string, bad: string): Gauge {
  return { id, sign, name, value, level: levelOf(value), why: value >= 0.999 ? ok : `${bad} Le village travaille moins vite.` };
}

export function dayInfo(s: GameState, rules: Rules): DayInfo {
  const set = rules.settings;
  const k = clockOf(s.time, set, s.clockStart);
  const season = set.seasonNames?.[k.season] ?? ["Printemps", "Été", "Automne", "Hiver"][k.season];
  let weather: DayInfo["weather"] = null;
  if (rules.weather && s.age >= (set.weatherFrom ?? Infinity)) {
    const w = weatherAt(s.seed, s.time, rules, s.clockStart);
    const e = w.kind === "clear" ? null : rules.weather[w.kind];
    const parts = e ? [e.walk < 1 ? `la marche est à ${Math.round(e.walk * 100)} %` : "", e.field !== 1 ? `les champs à ${Math.round(e.field * 100)} %` : ""].filter(Boolean) : [];
    weather = { kind: w.kind, power: w.power, ...WEATHER_TEXT[w.kind], why: parts.length ? parts.join(", ") : "Aucun effet sur le travail." };
  }
  const n = s.needs;
  const needs = n && s.age >= (set.needsFrom ?? Infinity)
    ? [
      gauge("food", "🍖", "Nourriture", n.food, "Le village mange à sa faim.", `Pas assez de nourriture en réserve (un repas : ${mealSize(s, rules)}).`),
      gauge("sleep", "🛏", "Sommeil", n.sleep, "Chacun dort près de son travail.", "Des habitants logent trop loin de leur travail."),
      gauge("warmth", "🔥", "Chaleur", n.warmth, "Personne n'a froid.", "Des logements sont froids : ajoute une maison ou de la lumière."),
    ]
    : [];
  const id = phaseOf(s.time, set, s.clockStart), hours = set.lively?.day;
  const clock = { day: k.day, hour: k.hour, rise: k.rise, set: k.set, ...(hours ? { rhythm: { bed: k.rise - TWILIGHT - hours.sleep, meal: [hours.noon, hours.noon + hours.spread] as [number, number] } } : {}) };
  return { clock, hour: clockText(k, set), phase: { id, name: PHASE_NAMES[id] }, weather, season, needs };
}
