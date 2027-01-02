/** The speed of the game: a multiplier of the page's time, played as small steps. Not a rule. */
export const SPEEDS = [0, 1, 2, 4, 8, 16] as const;
export type Speed = (typeof SPEEDS)[number];
/** The longest step sent to the session (seconds). */
export const MAX_SUBSTEP = 0.1;

export function substeps(dt: number, speed: number): number[] {
  const total = dt * speed;
  if (!(total > 0)) return [];
  const n = Math.ceil(total / MAX_SUBSTEP - 1e-9);
  return Array.from({ length: n }, () => total / n);
}

/** Real time (ms) the steps of one frame may take before the rest waits for the next frame. */
export const FRAME_BUDGET = 20;
/** Real seconds of the clock that may wait; what is above is lost: the game goes slower, it does not jerk. */
export const MAX_LATE = 0.25;

/**
 * Plays the clock frame by frame. A late frame used to play all its steps at once, which made the next one later still:
 * now each frame plays what fits, one step at least, and what is left is played when there is time.
 */
export class Pacing {
  private late = 0;

  play(dt: number, speed: number, step: (dt: number) => void, now: () => number = () => performance.now()): void {
    if (!speed) return void (this.late = 0);
    const start = now(), steps = substeps(Math.min(this.late + dt, Math.max(dt, MAX_LATE)), speed);
    let done = 0;
    while (done < steps.length) {
      step(steps[done++]);
      if (now() - start >= FRAME_BUDGET) break;
    }
    this.late = (steps.length - done) * (steps[0] ?? 0) / speed;
  }
}
