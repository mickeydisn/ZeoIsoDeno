/**
 * The take-off of the rocket, as figures of the time `u` in seconds from the lift (negative: the countdown).
 * Pure: the same `u` gives the same picture, so a page back from hidden is at once where it must be.
 */

/** Seconds the rocket climbs before the end words. */
export const CLIMB = 9;
/** Seconds before the lift: the first smoke, then the flame. */
export const SMOKING = 9, IGNITION = 3;
/** During the countdown: the eye is on the whole town until then, its picture is taken a moment before. */
export const TOWN_UNTIL = 7, SHOT_AT = 5.5;
/** Puffs a second on the ground and their life (s); px of height between two puffs of the column, and theirs. */
const RATE = 18, LIFE = 7, STEP = 9, COLUMN_LIFE = 6;
const SLOWNESS = 2.3;

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Height of the rocket over its stand, `reach` when it leaves: slow off the pad, then faster. */
export const heightAt = (u: number, reach: number): number => reach * clamp(u / CLIMB) ** SLOWNESS;

/** 0..1: the flame, the dusk round it. */
export const flameAt = (u: number): number => clamp((u + IGNITION) / 2.5);
export const duskAt = (u: number): number => clamp((u + 6) / 5) * (1 - clamp((u - CLIMB + 2) / 2));

/**
 * A round of the one cloud: offset from the stand in px at zoom 1 (`y` up is negative) and radius. `thin`: it has
 * come to the end of its life and lets the land through. `ahead`: it rolls before the rocket.
 */
export interface Puff {
  x: number;
  y: number;
  r: number;
  thin: boolean;
  ahead: boolean;
}

/** A number of 0..1 of a puff, always the same. */
const lot = (i: number, k: number) => ((i * k) % 1 + 1) % 1;

/** The smoke: rolling low over the ground while the rocket stands, then the column it leaves behind. */
export function puffsAt(u: number, reach: number): Puff[] {
  const out: Puff[] = [];
  const first = Math.ceil(Math.max(-SMOKING, u - LIFE) * RATE), last = Math.floor(Math.min(u, 3.5) * RATE);
  for (let i = first; i <= last; i++) {
    const born = i / RATE, age = u - born, lump = 0.65 + lot(i, 0.618) * 0.7;
    // weak at first, full at the ignition
    const force = born < -IGNITION ? 0.5 : 1;
    const a = i * 2.39996, spread = (8 + Math.sqrt(age) * 70 * force) * (0.5 + lot(i, 0.377));
    const r = clamp(age * 3) * (11 + age * 8) * lump * (0.55 + 0.45 * force);
    out.push({ x: Math.cos(a) * spread, y: Math.sin(a) * spread * 0.36 - r * 0.3, r, thin: age > LIFE * 0.62, ahead: Math.sin(a) > 0.35 && spread > 30 });
  }
  const top = heightAt(u, reach);
  for (let n = 1; n * STEP < top; n++) {
    const h = n * STEP, age = u - CLIMB * (h / reach) ** (1 / SLOWNESS);
    if (age > COLUMN_LIFE) continue;
    const lump = 0.75 + lot(n, 0.618) * 0.5;
    out.push({ x: (lot(n, 0.377) - 0.5) * (8 + age * 9), y: -h + 24, r: (11 + Math.min(age, 4) * 6) * lump, thin: age > COLUMN_LIFE * 0.62, ahead: false });
  }
  return out;
}

/** The film between two frames. `lifted`: when the rocket left, in ms. */
export interface FilmTime {
  u: number;
  lifted: number | null;
}

/**
 * Where the film is, or null: none, or over. `launch` and `ended` are the state's; `was`: the frame before;
 * `seconds`: the countdown of the rules. A game left in its countdown, or opened already ended, shows nothing.
 */
export function filmTime(launch: { t: number } | undefined, ended: boolean, was: FilmTime | null, seconds: number, now: number): FilmTime | null {
  if (launch) return { u: Math.min(0, launch.t - seconds), lifted: null };
  if (!was || !ended) return null;
  const lifted = was.lifted ?? now, u = (now - lifted) / 1000;
  return u < CLIMB ? { u, lifted } : null;
}
