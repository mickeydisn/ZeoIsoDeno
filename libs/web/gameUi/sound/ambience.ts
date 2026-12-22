/**
 * What the place looked at sounds like. Pure: from the place, the weather and the hour, how loud each layer is,
 * and which small sounds (a bird, a hammer, thunder) happen now.
 */
import type { Tone } from "./effects.ts";

export type Weather = "clear" | "rain" | "fog" | "snow";

/** What is around the point looked at, each 0 to 1. `height`: seen from high up (satellite). */
export interface Place {
  forest: number;
  water: number;
  village: number;
  height: number;
}

export const OPEN_PLACE: Place = { forest: 0, water: 0, village: 0, height: 0 };

export interface Mix {
  // continuous layers
  wind: number;
  river: number;
  rain: number;
  // chance of the small sounds
  birds: number;
  crickets: number;
  works: number;
  thunder: number;
}

export function ambienceMix(place: Place, weather: Weather, night: number): Mix {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const n = clamp(night), rain = weather === "rain" ? 1 : 0, low = 1 - clamp(place.height);
  const wind = 0.3 + 0.35 * (1 - clamp(place.forest)) + 0.35 * clamp(place.height) + (weather === "snow" ? 0.3 : 0) + 0.15 * rain - (weather === "fog" ? 0.15 : 0);
  const singing = { clear: 1, fog: 0.4, rain: 0.1, snow: 0.15 }[weather];
  return {
    wind: clamp(wind),
    river: clamp(place.water) * low,
    rain: rain * (0.6 + 0.4 * low),
    birds: clamp(place.forest) * (1 - n) * singing * low,
    crickets: n * (weather === "clear" ? 1 : 0.2) * low,
    works: clamp(place.village) * (1 - 0.8 * n) * low,
    thunder: rain,
  };
}

/** Chances per second of each small sound, when its layer is at 1. */
const RATES = { birds: 0.5, crickets: 0.8, works: 0.6, thunder: 0.03 } as const;

export type Small = keyof typeof RATES;

function smallTones(kind: Small, random: () => number): Tone[] {
  if (kind === "birds") {
    const f = 2200 + random() * 1600;
    return Array.from({ length: 2 + Math.floor(random() * 3) }, (_, i): Tone => ({ wave: "sine", from: f, to: f * (1.1 + random() * 0.3), dur: 0.07, peak: 0.07, at: i * 0.11 }));
  }
  if (kind === "crickets") return [0, 1, 2].map((i): Tone => ({ wave: "sine", from: 4300, to: 4300, dur: 0.03, peak: 0.03, at: i * 0.05 }));
  if (kind === "works") {
    const f = 250 + random() * 500;
    return [0, 1].map((i): Tone => ({ wave: "noise", from: f * 2, to: f, dur: 0.05, peak: 0.08, at: i * (0.25 + random() * 0.15) }));
  }
  return [{ wave: "noise", from: 300, to: 50, dur: 2.2, peak: 0.3 }, { wave: "sine", from: 60, to: 35, dur: 1.8, peak: 0.18, at: 0.1 }];
}

/** The small sounds starting during these `dt` seconds. */
export function smallSounds(mix: Mix, dt: number, random: () => number): { kind: Small; tones: Tone[] }[] {
  return (Object.keys(RATES) as Small[])
    .filter((k) => mix[k] > 0 && random() < RATES[k] * mix[k] * dt)
    .map((kind) => ({ kind, tones: smallTones(kind, random) }));
}
