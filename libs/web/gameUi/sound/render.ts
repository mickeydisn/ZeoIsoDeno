/**
 * One sound file (iso-config/game-sounds/<name>.json) -> its samples. Pure: used by the render worker, the tests and
 * the listening page. Each sound is brought to the loudness of its family, so a pasted recipe sits right at once.
 */
import { type Recipe, recipeProblems, renderRecipe } from "./atelier/atelier.ts";
import { drawOf } from "./draws.ts";

/** Loudness of each family (dB, mean of the sounding parts) and the highest peak allowed. */
export const TARGET_DB = { menu: -28, step: -28, gesture: -22, machine: -25, ambient: -29, loud: -17, music: -23 } as const;
export type Level = keyof typeof TARGET_DB;
/** Raise it when the same file must give other samples: the page keeps what it rendered (clipCache.ts). */
export const RENDER_VERSION = 2;
export const PEAK = 0.85;
export const DEFAULT_RATE = 22050;
export const MAX_VARIANTS = 5;

export interface SoundFile {
  level: Level;
  /** Draws of the same recipe (repeated sounds: steps, axe, pick). */
  variants?: number;
  /** Trim in dB on top of the family's loudness. */
  gain?: number;
  rate?: number;
  /** Rendered on two channels (wide loops, instruments). */
  stereo?: boolean;
  /** An instrument of the music: the MIDI note of the recipe as written (tones.ts). */
  note?: number;
  /** Each draw moves pitch, levels and debris a little (draws.ts). */
  vary?: boolean;
  /** Trim of the recipe kept in `before`. */
  beforeGain?: number;
  recipe: Recipe;
  /** The recipe used before the second sound round (the listening page plays both). */
  before?: Recipe;
}

export interface Clip {
  rate: number;
  loop: boolean;
  data: Float32Array[];
  /** The right channel of each draw, for a stereo sound. */
  right?: Float32Array[];
  /** A loop in time: the second where its figure begins. */
  offset?: number;
}

/** The file as the game reads it; a bare recipe pasted from the Atelier is taken as a gesture. */
export function readSoundFile(value: unknown): SoundFile {
  const o = value as Partial<SoundFile> & Partial<Recipe>;
  return o && Array.isArray(o.couches) ? { level: "gesture", recipe: o as Recipe } : o as SoundFile;
}

/** Why the file cannot be used (empty: it is fine). */
export function soundProblems(value: unknown): string[] {
  const f = readSoundFile(value);
  if (!f?.recipe) return ["no recipe"];
  const out = recipeProblems(f.recipe);
  if (!(f.level in TARGET_DB)) out.push(`level: one of ${Object.keys(TARGET_DB).join(", ")}`);
  const n = f.variants ?? 1, rate = f.rate ?? DEFAULT_RATE;
  if (!Number.isInteger(n) || n < 1 || n > MAX_VARIANTS) out.push(`variants: 1 to ${MAX_VARIANTS}`);
  if (![16000, 22050, 32000].includes(rate)) out.push("rate: 16000, 22050 or 32000");
  if (f.gain !== undefined && !(Math.abs(f.gain) <= 12)) out.push("gain: -12 to 12 dB");
  return out;
}

/** Loudness of the parts that sound: 50 ms windows within 20 dB of the loudest one, as a linear RMS. */
export function loudness(x: Float32Array, rate: number): number {
  const win = Math.max(1, Math.round(rate * 0.05)), power: number[] = [];
  for (let at = 0; at < x.length; at += win) {
    let s = 0;
    const end = Math.min(x.length, at + win);
    for (let i = at; i < end; i++) s += x[i] * x[i];
    power.push(s / win);
  }
  const floor = Math.max(...power) * 0.01, heard = power.filter((p) => p >= floor);
  return Math.sqrt(heard.reduce((a, b) => a + b, 0) / (heard.length || 1));
}

/** Removes the mean, then sets the loudness of the channels together, without ever passing `PEAK`. */
export function levelled(channels: readonly Float32Array[], rate: number, db: number): void {
  let peak = 0, power = 0;
  for (const x of channels) {
    let mean = 0;
    for (let i = 0; i < x.length; i++) mean += x[i];
    mean /= x.length;
    for (let i = 0; i < x.length; i++) {
      x[i] -= mean;
      peak = Math.max(peak, Math.abs(x[i]));
    }
    power += loudness(x, rate) ** 2 / channels.length;
  }
  if (power <= 0 || peak <= 0) return;
  const k = Math.min(10 ** (db / 20) / Math.sqrt(power), PEAK / peak);
  for (const x of channels) for (let i = 0; i < x.length; i++) x[i] *= k;
}

export function renderSound(value: unknown): Clip {
  const f = readSoundFile(value), rate = f.rate ?? DEFAULT_RATE, db = TARGET_DB[f.level] + (f.gain ?? 0);
  const seed = f.recipe.graine ?? 1;
  let loop = false;
  const right: Float32Array[] = [];
  const data = Array.from({ length: f.recipe.boucle ? 1 : f.variants ?? 1 }, (_, i) => {
    const r = renderRecipe(f.vary ? drawOf(f.recipe, i) : f.recipe, rate, seed + i, f.stereo);
    loop = r.loop;
    levelled(r.right ? [r.samples, r.right] : [r.samples], rate, db);
    if (r.right) right.push(r.right);
    return r.samples;
  });
  return { rate, loop, data, ...(right.length ? { right } : {}) };
}

/** The version of a sound kept to compare, as it was heard. */
export function renderBefore(value: unknown): Clip | null {
  const f = readSoundFile(value);
  return f.before ? renderSound({ level: f.level, variants: f.variants, gain: f.beforeGain, recipe: f.before }) : null;
}
