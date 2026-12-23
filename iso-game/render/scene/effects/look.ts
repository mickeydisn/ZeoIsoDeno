/**
 * What the effects look like at an hour, under a sky, at a strength: plain numbers for the programs of shaders.ts.
 * Pure. The hour is the one of the light (clock.ts, `lightHour`): night until 4.8, dawn 6.6, noon 13, dusk 19.2, night at 22.
 */
import type { EffectsStrength } from "@iso-game/protocol/sceneMessages.ts";
import type { SceneMood } from "@iso-game/protocol/scene.ts";

export type Rgb = [number, number, number];

export interface Look {
  /** Multiplies the dark and the light parts of the picture. */
  dark: Rgb;
  light: Rgb;
  /** 1: the colours as drawn. */
  colour: number;
  /** 0: none. */
  contrast: number;
  vignette: number;
  /** Shade at the foot of steps and things, lit edges. */
  relief: number;
  /** Colour of the shades (multiplies). */
  shade: Rgb;
  water: number;
  /** The sky seen in the water. */
  sky: Rgb;
  /** Halo of the lamps, at night. */
  glow: number;
  clouds: number;
  rays: number;
  ray: Rgb;
  /** Gusts over the grass. */
  wind: number;
}

export const STRENGTH: Record<EffectsStrength, number> = { light: 0.55, normal: 1, strong: 1.5 };

type Tone = Pick<Look, "dark" | "light" | "colour" | "sky" | "ray"> & { gold: number };
const NIGHT: Tone = { dark: [0.84, 0.92, 1.14], light: [0.95, 0.99, 1.08], colour: 1.06, sky: [0.24, 0.34, 0.62], ray: [0, 0, 0], gold: 0 };
const DAWN: Tone = { dark: [0.98, 0.95, 1.08], light: [1.09, 1.01, 0.92], colour: 1.07, sky: [1, 0.76, 0.66], ray: [1, 0.82, 0.62], gold: 0.9 };
const DAY: Tone = { dark: [0.97, 0.99, 1.04], light: [1.02, 1.015, 0.985], colour: 1.08, sky: [0.66, 0.88, 1], ray: [1, 0.95, 0.8], gold: 0 };
const DUSK: Tone = { dark: [1, 0.93, 1.07], light: [1.12, 0.99, 0.86], colour: 1.08, sky: [1, 0.66, 0.46], ray: [1, 0.7, 0.42], gold: 1 };

/** The day, hour after hour: between two of them the tones melt. */
const DAYS: [number, Tone][] = [[0, NIGHT], [4.8, NIGHT], [6.6, DAWN], [8, DAWN], [10.5, DAY], [15.5, DAY], [18, DUSK], [19.6, DUSK], [22, NIGHT], [24, NIGHT]];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const mixed = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export function toneAt(hour: number): Tone {
  const h = ((hour % 24) + 24) % 24, i = DAYS.findIndex(([at], k) => h >= at && h < DAYS[k + 1][0]);
  const [h0, a] = DAYS[i], [h1, b] = DAYS[i + 1], t = (h - h0) / (h1 - h0);
  return {
    dark: mixed(a.dark, b.dark, t),
    light: mixed(a.light, b.light, t),
    sky: mixed(a.sky, b.sky, t),
    ray: mixed(a.ray, b.ray, t),
    colour: mix(a.colour, b.colour, t),
    gold: mix(a.gold, b.gold, t),
  };
}

/** `mood.hour` absent: from the night alone. */
export function lookAt(mood: SceneMood, strength: EffectsStrength): Look {
  const k = STRENGTH[strength], tone = toneAt(mood.hour ?? (mood.night > 0.5 ? 0 : 13)), { night } = mood;
  // under a covered sky the sun does nothing: no gold, no ray, no shadow of a cloud
  const covered = Math.min(1, (mood.rain ?? 0) + (mood.snow ?? 0) * 0.8 + (mood.fog ?? 0) * 0.8), sun = 1 - covered;
  const toward = (c: Rgb, to: number): Rgb => mixed([1, 1, 1], c, to);
  const warm = k * (1 - covered * 0.7);
  return {
    dark: toward(tone.dark, warm),
    light: toward(tone.light, warm),
    colour: 1 + (tone.colour - 1) * k * (1 - covered * 0.6),
    contrast: 0.2 * k * (1 - night * 0.3) * (1 - covered * 0.5),
    vignette: 0.15 * k,
    relief: k * (1 - night * 0.35) * (1 - covered * 0.35),
    shade: mixed([0.5, 0.56, 0.74], [0.5, 0.56, 0.78], night),
    water: k * (1 - covered * 0.4),
    sky: mixed(tone.sky, [0.7, 0.76, 0.82], covered * (1 - night)),
    glow: 0.85 * k * night,
    clouds: 0.16 * k * sun * (1 - night) * (1 - tone.gold * 0.4),
    rays: 0.1 * k * sun * tone.gold * (1 - night),
    ray: tone.ray,
    wind: 0.045 * k * (1 - night * 0.6),
  };
}
