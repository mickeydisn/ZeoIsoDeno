/**
 * Footsteps: a burst of filtered noise of 40 to 80 ms, different on each ground, pitch within 10 %.
 * Pure: which ground, which sound, and when a walker takes a step.
 */
import type { Tone } from "./effects.ts";

export type Ground = "grass" | "earth" | "wood" | "stone" | "water" | "snow";

export const STEP_RECIPES: Record<Ground, readonly Tone[]> = {
  grass: [{ wave: "noise", from: 2600, to: 1400, dur: 0.07, peak: 0.1 }],
  earth: [{ wave: "noise", from: 800, to: 350, dur: 0.06, peak: 0.16 }],
  wood: [{ wave: "noise", from: 1200, to: 600, dur: 0.04, peak: 0.1 }, { wave: "triangle", from: 180, to: 130, dur: 0.06, peak: 0.16 }],
  stone: [{ wave: "noise", from: 3600, to: 1800, dur: 0.045, peak: 0.13 }],
  water: [{ wave: "noise", from: 1800, to: 500, dur: 0.08, peak: 0.18 }],
  snow: [{ wave: "noise", from: 1500, to: 900, dur: 0.08, peak: 0.13 }],
};

/** At most this many footsteps at the same time. */
export const MAX_STEPS = 4;
export const PITCH_SPREAD = 0.1;
/** The step of one walker, its pitch moved by `random` (0..1): at most 10 % up or down. */
export function stepTones(ground: Ground, random: number): Tone[] {
  const k = 1 + (random * 2 - 1) * PITCH_SPREAD;
  return STEP_RECIPES[ground].map((t) => ({ ...t, from: t.from * k, to: t.to * k }));
}

/** What the player walks on. `color` is the ground's map colour (0-255). */
export function groundKind(at: { dry: boolean; path: boolean; snow: boolean; color: readonly [number, number, number] | null }): Ground {
  if (!at.dry) return at.path ? "wood" : "water"; // a path on water is a bridge of logs
  if (at.path) return "wood";
  if (at.snow) return "snow";
  if (!at.color) return "earth";
  const [r, g, b] = at.color;
  if (r > 200 && g > 200 && b > 200) return "snow";
  if (Math.max(r, g, b) - Math.min(r, g, b) < 28) return "stone";
  return g >= r && g > b ? "grass" : "earth";
}

/** Tiles walked between two steps. */
export const STRIDE = 0.8;

/** Counts the way each walker goes and says when it puts a foot down. */
export class StepMeter {
  private walkers = new Map<number, { x: number; y: number; way: number }>();

  moved(id: number, x: number, y: number): boolean {
    const w = this.walkers.get(id);
    if (!w) {
      this.walkers.set(id, { x, y, way: STRIDE / 2 });
      return false;
    }
    const d = Math.hypot(x - w.x, y - w.y);
    w.x = x;
    w.y = y;
    if (d > 3) return false; // moved to another place: not walked
    w.way += d;
    if (w.way < STRIDE) return false;
    w.way %= STRIDE;
    return true;
  }
}
