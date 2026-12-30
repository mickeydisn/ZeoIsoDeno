/**
 * The height of a view that follows somebody. Taken as it is, each bump under the feet would slow the land down on the
 * screen, then speed it up, though the player walks at one pace. So a little up or down does not move the view; further
 * it goes softly, without a jolt at the start nor a rebound at the end. Pure.
 */
const SPEED = 3;
const STILL = 0.002, STOPPED = 0.02;

export class SoftRise {
  /** Heights a second. */
  private speed = 0;

  /** `slack`: how far from the goal the view may stay. */
  constructor(private slack: number) {}

  /** The view was put somewhere at once. */
  reset(): void {
    this.speed = 0;
  }

  /** The height `dt` seconds later. */
  step(z: number, goal: number, dt: number): number {
    const aim = Math.max(goal - this.slack, Math.min(goal + this.slack, z)), off = z - aim;
    if (Math.abs(off) < STILL && Math.abs(this.speed) < STOPPED) return this.speed = 0, aim;
    const push = (this.speed + SPEED * off) * dt, left = Math.exp(-SPEED * dt);
    this.speed = (this.speed - SPEED * push) * left;
    return aim + (off + push) * left;
  }
}
