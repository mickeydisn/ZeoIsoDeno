/**
 * The take-off of the rocket, as figures of the time `u` in seconds from the lift (negative: the countdown).
 * Pure: the same `u` gives the same picture, so a page back from hidden is at once where it must be.
 */

/** Seconds the rocket climbs before the end words. */
export const CLIMB = 9;
/** Seconds before the lift: the first smoke, then the flame. */
export const SMOKING = 8, IGNITION = 3;
/** Smoke puffs a second, and the seconds one lives. */
const RATE = 16, LIFE = 4.5;

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Height of the rocket over its stand, `reach` when it leaves: slow off the pad, then faster. */
export const heightAt = (u: number, reach: number): number => reach * clamp(u / CLIMB) ** 2.3;

/** 0..1: the flame, the dusk round it. */
export const flameAt = (u: number): number => clamp((u + IGNITION) / 2.5);
export const duskAt = (u: number): number => clamp((u + 6) / 5) * (1 - clamp((u - CLIMB + 2) / 2));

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

/** A puff: offset from the stand in px at zoom 1 (`y` up is negative), radius, opacity, warmth 0..1. */
export interface Puff {
  x: number;
  y: number;
  r: number;
  alpha: number;
  warm: number;
}

/** The smoke: on the ground while the rocket stands, then the trail it leaves; far puffs first. */
export function puffsAt(u: number, reach: number): Puff[] {
  const out: Puff[] = [];
  const first = Math.ceil(Math.max(-SMOKING, u - LIFE) * RATE), last = Math.floor(Math.min(u, CLIMB) * RATE);
  for (let i = first; i <= last; i++) {
    const born = i / RATE, age = u - born, h = heightAt(born, reach), ground = clamp(1 - h / 90);
    // weak at first, full at the ignition
    const force = born < -IGNITION ? 0.45 : 1;
    const a = i * 2.39996, lump = 0.6 + ((i * 0.618) % 1 + 1) % 1 * 0.7;
    const spread = (10 + age * (16 + 44 * ground) * force) * lump;
    out.push({
      x: Math.cos(a) * spread,
      y: -h + Math.sin(a) * spread * 0.5 * ground + (1 - ground) * 18 - age * (4 + 6 * lump),
      r: (5 + age * 8) * lump * (0.6 + 0.4 * force),
      // thick while young, thinning at the end of its life
      alpha: clamp(age * 6) * clamp((1 - age / LIFE) * 2) * (0.65 + 0.35 * force),
      warm: clamp(1 - age * 2.2) * flameAt(born),
    });
  }
  return out.sort((p, q) => p.y - q.y);
}
