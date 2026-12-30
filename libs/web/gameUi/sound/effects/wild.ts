/**
 * The living ambience over the weather's (ambience.ts): leaves near trees, insects by day, the village by its
 * people, boats on the water, and the calls heard now and then. Pure: from the place, the hour and the clock.
 */
import type { Mix } from "./ambience.ts";
import type { ClipName, LoopName } from "../catalog.ts";

/** The boats heard: the hull always, then what moves it. */
export interface Boats {
  hull: number;
  sail: number;
  paddle: number;
  engine: number;
}

export interface Life {
  /** 0 to 1: how many people are around, and whether there are beasts. */
  people: number;
  cattle: number;
  forest: number;
  water: number;
  height: number;
  boats: Boats;
  /** 0 spring to 3 winter: who sings, and when it is silent. */
  season?: number;
}

/** How much is heard of the birds and of the insects in each season. */
export const SONG = [1, 0.7, 0.4, 0.15] as const, HUM = [0.5, 1, 0.6, 0] as const;

export const NO_LIFE: Life = { people: 0, cattle: 0, forest: 0, water: 0, height: 0, boats: { hull: 0, sail: 0, paddle: 0, engine: 0 } };

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/**
 * A slow rise and fall, 0 to 1: two waves whose periods never line up. `rest` is the share cut at the bottom, so
 * there are real silences.
 */
export function swell(time: number, period: number, rest = 0): number {
  const v = 0.5 + 0.3 * Math.sin((2 * Math.PI * time) / period) + 0.2 * Math.sin((2 * Math.PI * time) / (period * 0.37) + 1.7);
  return clamp((v - rest) / (1 - rest));
}

/** The loudness of each loop of life; the wind of `mix` rises and falls here too. */
export function wildLevels(mix: Mix, life: Life, night: number, time: number): Partial<Record<LoopName, number>> {
  const day = 1 - clamp(night), dry = mix.rain > 0 ? 0 : 1, low = 1 - clamp(life.height);
  const gust = swell(time, 41), hum = HUM[life.season ?? 1];
  return {
    wind: mix.wind * (0.25 + 0.75 * gust),
    leaves: clamp(life.forest) * (0.2 + 0.8 * gust) * low,
    insects: day * dry * swell(time + 11, 67, 0.3) * (1 - 0.6 * clamp(life.people)) * low * 0.8 * hum,
    crickets: mix.crickets * (0.3 + 0.7 * swell(time + 5, 53, 0.2)) * hum,
    village: clamp(life.people) * (0.15 + 0.85 * day) * swell(time + 23, 37, 0.25) * low,
    hull: life.boats.hull,
    sail: life.boats.sail,
    paddle: life.boats.paddle,
    boatEngine: life.boats.engine,
  };
}

/** Calls heard now and then, with their chances per second at full. */
export function wildCalls(life: Life, night: number, dt: number, random: () => number): { name: ClipName; gain: number }[] {
  const day = 1 - clamp(night), low = 1 - clamp(life.height), season = life.season ?? 1, far = () => 0.25 + 0.55 * random();
  const chances: [ClipName, number][] = [
    ["owl", 0.04 * clamp(night) * Math.max(0.3, life.forest)],
    ["crow", 0.03 * day * (1 - life.forest) * (1 - life.water)],
    ["gull", 0.08 * day * life.water],
    ["blackbird", 0.07 * day * SONG[season] * Math.max(0.35, life.forest)],
    ["warbler", 0.06 * day * SONG[season] * life.forest],
    ["frog", 0.12 * clamp(night) * life.water * HUM[season]],
    // the village is its people: words and small works, more of them when more are around
    ["talk", 0.16 * life.people * (0.1 + 0.9 * day)],
    ["knock", 0.09 * life.people * day],
    ["animal", 0.05 * life.cattle * (0.2 + 0.8 * day)],
  ];
  return chances.filter(([, rate]) => random() < rate * low * dt).map(([name]) => ({ name, gain: far() }));
}

/** How much the ambience is muffled (0: clear) when looked at from high up. */
export const muffleHz = (height: number): number => 12000 - 10500 * clamp(height);
