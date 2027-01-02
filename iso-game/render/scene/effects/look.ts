/**
 * What the effects look like at an hour, under a sky, at a strength: plain numbers for the programs of shaders/.
 * Pure. The hour is the one of the light (clock.ts, `lightHour`): night until 4.8, dawn 6.6, noon 13, dusk 19.2, night at 22.
 */
import type { EffectsStrength } from "@iso-game/protocol/sceneMessages.ts";
import type { SceneMood } from "@iso-game/protocol/scene.ts";
import { lerp } from "@iso-engine/core/num.ts";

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
  /** The shadows of the clouds. */
  clouds: number;
  /** The light of the moon, where no lamp shines. */
  moon: number;
  rays: number;
  ray: Rgb;
  /** The blades of the grass, and where they are crushed. */
  grass: number;
  /** The wind in the trees. */
  wind: number;
  /** The mist lying on the ground. */
  mist: number;
  /** The flowers of the meadows, 1: as many as in spring. */
  flowers: number;
  /** How far the night has come, 0..1: most meadow flowers go out with it. */
  nightfall: number;
  /** The shadows the sun throws, 0: none. */
  sun: number;
  /** Where the sun is, tiles; as long as the shadow of a thing one level high. */
  sunTo: [number, number];
}

const STRENGTH: Record<EffectsStrength, number> = { light: 0.55, normal: 1, strong: 1.5 };

type Tone = Pick<Look, "dark" | "light" | "colour" | "sky" | "ray"> & { gold: number };
const NIGHT: Tone = { dark: [0.95, 0.99, 1.08], light: [1, 1.02, 1.05], colour: 0.98, sky: [0.24, 0.34, 0.62], ray: [0, 0, 0], gold: 0 };
const DAWN: Tone = { dark: [0.98, 0.95, 1.08], light: [1.08, 1.01, 0.94], colour: 1.04, sky: [1, 0.76, 0.66], ray: [1, 0.82, 0.62], gold: 0.9 };
const DAY: Tone = { dark: [0.97, 0.99, 1.04], light: [1.04, 1.03, 1.015], colour: 1.03, sky: [0.66, 0.88, 1], ray: [1, 0.95, 0.8], gold: 0 };
const DUSK: Tone = { dark: [1, 0.93, 1.07], light: [1.12, 0.99, 0.88], colour: 1.05, sky: [1, 0.66, 0.46], ray: [1, 0.7, 0.42], gold: 1 };

/** The sun on the land: orange, the shades mauve. Stronger than it looks: the blue of the night has begun over it. */
const SUNSET: Tone = { dark: [1.12, 0.84, 0.96], light: [1.36, 0.98, 0.72], colour: 1.1, sky: [1, 0.5, 0.3], ray: [1, 0.56, 0.28], gold: 1 };
/** The last light, rose. */
const EMBER: Tone = { dark: [1.12, 0.86, 1.04], light: [1.32, 0.92, 0.84], colour: 1.05, sky: [0.86, 0.42, 0.46], ray: [1, 0.5, 0.36], gold: 0.6 };

/** The day, hour after hour: between two of them the tones melt. */
const DAYS: [number, Tone][] = [
  [0, NIGHT], [4.8, NIGHT], [6.6, DAWN], [8, DAWN], [10.5, DAY], [15.5, DAY], [18, DUSK], [19.1, SUNSET], [19.6, SUNSET], [20.6, EMBER], [22, NIGHT], [24, NIGHT],
];

const step = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** The sun of an hour: how strong its shadows are, and `sunTo`. It rises in front, is on the front right at noon, and sets on the right. */
function sunAt(hour: number): { strength: number; to: [number, number] } {
  const h = ((hour % 24) + 24) % 24, side = Math.min(1, Math.max(-1, (h - 13) / 6)), long = 0.17 + 0.5 * Math.abs(side) ** 1.6;
  const turn = side * 0.62;
  return { strength: step(6, 7.6, h) * (1 - step(18.9, 20.2, h)), to: [Math.sin(turn) * long, -Math.cos(turn) * long] };
}
/** 0: the sky is clear, 1: no sun comes through. */
const coveredBy = (mood: SceneMood): number => Math.min(1, (mood.rain ?? 0) + (mood.snow ?? 0) * 0.8 + (mood.fog ?? 0) * 0.8);
/** Does the sun throw shadows in this picture? */
export const sunny = (mood: SceneMood): boolean => mood.hour !== undefined && sunAt(mood.hour).strength * (1 - coveredBy(mood)) > 0.02;

/** The mist of an hour: it rises before dawn and the sun drinks it. */
export const mistAt = (hour: number): number => step(4.4, 6, hour) * (1 - step(7.6, 9.6, hour));

const mixed = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function toneAt(hour: number): Tone {
  const h = ((hour % 24) + 24) % 24, i = DAYS.findIndex(([at], k) => h >= at && h < DAYS[k + 1][0]);
  const [h0, a] = DAYS[i], [h1, b] = DAYS[i + 1], t = (h - h0) / (h1 - h0);
  return {
    dark: mixed(a.dark, b.dark, t),
    light: mixed(a.light, b.light, t),
    sky: mixed(a.sky, b.sky, t),
    ray: mixed(a.ray, b.ray, t),
    colour: lerp(a.colour, b.colour, t),
    gold: lerp(a.gold, b.gold, t),
  };
}

/** `mood.hour` absent: from the night alone. */
export function lookAt(mood: SceneMood, strength: EffectsStrength): Look {
  const k = STRENGTH[strength], tone = toneAt(mood.hour ?? (mood.night > 0.5 ? 0 : 13)), { night } = mood;
  // under a covered sky the sun does nothing: no gold, no ray, no shadow of a cloud
  const covered = coveredBy(mood), sun = 1 - covered, { strength: shines, to: sunTo } = sunAt(mood.hour ?? 0);
  const toward = (c: Rgb, to: number): Rgb => mixed([1, 1, 1], c, to);
  const warm = k * (1 - covered * 0.7);
  return {
    dark: toward(tone.dark, warm),
    light: toward(tone.light, warm),
    colour: 1 + (tone.colour - 1) * k * (1 - covered * 0.6),
    contrast: 0.15 * k * (1 - night * 0.6) * (1 - covered * 0.5),
    vignette: 0.15 * k,
    relief: k * (1 - night * 0.35) * (1 - covered * 0.35),
    shade: mixed([0.5, 0.56, 0.74], [0.5, 0.56, 0.78], night),
    water: k * (1 - covered * 0.4),
    sky: mixed(tone.sky, [0.7, 0.76, 0.82], covered * (1 - night)),
    glow: 0.72 * k * night,
    moon: Math.min(1, k) * night * (1 - covered * 0.8),
    clouds: 0.25 * Math.min(1.2, k) * sun * (1 - night) * (1 - tone.gold * 0.4),
    rays: 0.1 * k * sun * tone.gold * (1 - night),
    ray: tone.ray,
    grass: Math.min(1.2, 0.35 + 0.65 * k) * (1 - night * 0.4),
    wind: Math.min(1.3, 0.4 + 0.6 * k) * (1 + 0.5 * (mood.rain ?? 0)),
    mist: Math.min(1, (0.45 + 0.4 * k) * Math.max(mistAt(mood.hour ?? 13) * (1 - Math.max(mood.rain ?? 0, mood.snow ?? 0) * 0.8), (mood.fog ?? 0) * 0.8)),
    flowers: [1, 0.75, 0.2, 0][mood.season ?? 1] * (1 - Math.min(1, mood.snow ?? 0)),
    nightfall: Math.min(1, Math.max(0, night)),
    sun: Math.min(0.8, 0.62 * k) * sun * shines,
    sunTo,
  };
}

/** Part of the tint of the hour that pixel art takes. */
const PIXEL_TINT = 0.65;

/**
 * Pixel art: the night is a pass of its own (nightPass.ts), so the effects get a scene not darkened and their soft things
 * fade out as the night comes; at full night only the relief and the water stay, as at noon.
 */
export function pixelNightLook(mood: SceneMood, strength: EffectsStrength): Look {
  const n = Math.min(1, Math.max(0, mood.night)), day = lookAt({ ...mood, night: 0 }, strength);
  // few colours: a tint makes whole roads change at once, so a softer one is enough
  day.dark = mixed([1, 1, 1], day.dark, PIXEL_TINT), day.light = mixed([1, 1, 1], day.light, PIXEL_TINT);
  // what is soft and wide becomes hard patches in so few colours; the clouds are drawn with an edge of their own
  day.rays = day.vignette = 0;
  if (!n) return day;
  // the orange of the sunset stays while the first steps of the night come
  const late = n ** 1.6;
  const noon = lookAt({ ...mood, night: 0, hour: 13 }, strength);
  const dark: Look = { ...noon, dark: [1, 1, 1], light: [1, 1, 1], colour: 1, contrast: 0, vignette: 0, glow: 0, clouds: 0, rays: 0, sun: 0, sunTo: day.sunTo };
  day.moon = dark.moon = n;
  day.nightfall = dark.nightfall = n;
  return Object.fromEntries((Object.keys(day) as (keyof Look)[]).map((k) => {
    const a = day[k], b = dark[k];
    if (k === "sunTo") return [k, a];
    return [k, typeof a === "number" ? lerp(a, b as number, late) : mixed(a as Rgb, b as Rgb, late)];
  })) as unknown as Look;
}
