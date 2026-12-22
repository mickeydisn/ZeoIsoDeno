/**
 * How often the view is drawn, so the machine stays cool. The game's time comes from the clock
 * (scene.ts), not from the number of frames: a lower rate does not slow the game down.
 */

/** Images a second the player can ask for; 0: as many as the screen shows. */
export type FpsLimit = 0 | 30 | 60;
export const FPS_LIMITS: readonly FpsLimit[] = [30, 60, 0];

/** Images a second when nobody plays: window without focus, title screen, pause. */
export const IDLE_FPS = 12;

/**
 * Whether the frame at `now` (ms) is drawn, for `fps` images a second (0: all of them):
 * null to skip it, else the time the next one is due. `due` is what the last call gave.
 */
export function nextFrame(now: number, due: number, fps: number): number | null {
  if (!fps) return now;
  // the screen's frames do not fall exactly on time: a little early is on time
  if (now < due - 4) return null;
  const step = 1000 / fps;
  // the mean rate is kept, but a late frame is not made up for by a burst
  return Math.max(due + step, now + step / 2);
}
