/** The speed of the game: a multiplier of the page's time, played as small steps. Not a rule. */
export const SPEEDS = [0, 1, 2, 4, 8] as const;
export type Speed = (typeof SPEEDS)[number];
/** The longest step sent to the session (seconds). */
export const MAX_SUBSTEP = 0.1;

export function substeps(dt: number, speed: number): number[] {
  const total = dt * speed;
  if (!(total > 0)) return [];
  const n = Math.ceil(total / MAX_SUBSTEP - 1e-9);
  return Array.from({ length: n }, () => total / n);
}
